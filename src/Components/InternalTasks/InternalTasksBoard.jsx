import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Plus,
  ArrowLeft,
  ArrowRight,
  ShieldAlert,
  X,
  Link2,
  ExternalLink,
  Info,
  MessageSquare,
  CheckCircle,
} from 'lucide-react';
import ConfirmationDialog from '../ConfirmationDialog/ConfirmationDialog';
import KanbanBoard from './components/KanbanBoard';
import CreateTaskModal from './components/CreateTaskModal';
import LoadingSpinner from '../LoadingSpinner/LoadingSpinner';
import {
  WORKFLOW_STAGES,
  getTeamAuthorization,
  fetchTeamTasks,
  fetchTeamDetails,
  moveTaskToStage,
  createInternalTask,
  updateInternalTask,
  deleteInternalTask,
  updateTaskSubmissionLink,
  sameId,
  getUserId,
  isUserTaskAssignee,
  loadTasksFromStorage,
} from '../../services/internalTasksService';
import { isStudent, isBoard } from '../../utils/roleUtils';
import { showSuccess, showError } from '../../utils/toast';
import '../AdminTasksPage/AdminTasksPage.css';
import './InternalTasks.css';

const InternalTasksBoard = ({
  user,
  teamId,
  initialTeam = null,
  onBackToDirectory,
  onNavigateToTeam,
  setCurrentPage,
  setSelectedTask,
  setSelectedPhase,
  embedded = false,
}) => {
  const [refreshTick, setRefreshTick] = useState(0);
  const [teamTasks, setTeamTasks] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [teamData, setTeamData] = useState(initialTeam);
  const [isTeamLoading, setIsTeamLoading] = useState(
    !initialTeam && Boolean(teamId && String(teamId) !== 'null')
  );

  // Filter State (Member filter only - Related Task removed)
  const [assigneeFilter, setAssigneeFilter] = useState('all');

  // Create / Edit Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);

  // Delete Confirmation State
  const [deletingTaskId, setDeletingTaskId] = useState(null);

  // Moving to Ready for Supervisor: Leader can edit link & add note/comment
  const [supervisorModal, setSupervisorModal] = useState(null);

  // Missing Deliverable Link Modal (Friendly non-error dialog with Submit button)
  const [missingLinkModalTask, setMissingLinkModalTask] = useState(null);

  // Fetch full team roster and details if not passed via props
  useEffect(() => {
    let isMounted = true;
    if (initialTeam && sameId(initialTeam.id, teamId)) {
      setTeamData(initialTeam);
      setIsTeamLoading(false);
      return;
    }

    if (!teamId || String(teamId) === 'null') {
      setIsTeamLoading(false);
      return;
    }

    const loadTeam = async () => {
      setIsTeamLoading(true);
      try {
        const loaded = await fetchTeamDetails(teamId, user);
        if (isMounted && loaded) {
          setTeamData(loaded);
        }
      } catch (err) {
        console.warn('Failed to load team details for board:', err);
      } finally {
        if (isMounted) setIsTeamLoading(false);
      }
    };

    loadTeam();
    return () => {
      isMounted = false;
    };
  }, [teamId, initialTeam, user]);

  const authContext = useMemo(() => {
    void refreshTick;
    return getTeamAuthorization(user, teamId, teamData);
  }, [user, teamId, teamData, refreshTick]);

  useEffect(() => {
    let isMounted = true;
    const load = async () => {
      if (!authContext.allowed) return;
      setIsLoading(true);
      try {
        const data = await fetchTeamTasks(teamId);
        if (isMounted) {
          setTeamTasks(data || []);
        }
      } catch (err) {
        console.warn('Failed to load team tasks:', err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };
    load();
    return () => {
      isMounted = false;
    };
  }, [authContext.allowed, teamId, refreshTick]);

  const filteredTasks = useMemo(() => {
    return teamTasks.filter((task) => {
      if (assigneeFilter !== 'all') {
        if (String(task.assignedToUserId) !== String(assigneeFilter)) {
          return false;
        }
      }
      return true;
    });
  }, [teamTasks, assigneeFilter]);

  const executeStageMove = useCallback(
    async (taskId, targetStage, submissionLink = '', leaderComment = '') => {
      // Optimistic state update
      setTeamTasks((prev) =>
        prev.map((t) => {
          if (!sameId(t.id, taskId)) return t;
          return {
            ...t,
            stage: targetStage,
            ...(submissionLink ? { submissionLink } : {}),
            ...(leaderComment ? { leaderComment, feedback: leaderComment } : {}),
          };
        })
      );

      const result = await moveTaskToStage({
        taskId,
        targetStage,
        authContext,
        user,
        submissionLink,
        leaderComment,
      });

      if (!result.success) {
        showError(result.message || 'Stage transition not permitted.');
        setRefreshTick((t) => t + 1);
        return false;
      }

      setRefreshTick((t) => t + 1);
      showSuccess('Task moved successfully.');
      return true;
    },
    [authContext, user]
  );

  const handleMoveTaskStage = useCallback(
    (taskId, targetStage, taskParam) => {
      const task = taskParam || teamTasks.find((t) => sameId(t.id, taskId));
      if (!task) return;
      if (task.stage === targetStage) return;

      const currentUserId = getUserId(user);
      const isStudentMember = authContext.isStudentMember && !authContext.isTeamLeader;

      // Rule: Team members can only move tasks assigned to them
      if (isStudentMember && !isUserTaskAssignee(task.assignedToUserId, currentUserId, user)) {
        showError('You can only move tasks assigned to you.');
        return;
      }

      // Rule 1: Moving to Internal Review requires a deliverable link submitted via the Details page
      if (targetStage === WORKFLOW_STAGES.INTERNAL_REVIEW) {
        if (!task.submissionLink || !task.submissionLink.trim()) {
          setMissingLinkModalTask(task);
          return;
        }
        executeStageMove(taskId, targetStage, task.submissionLink);
        return;
      }

      // Rule 2: Moving to Ready for submission can only be done by Team Leader / Supervisor,
      // and allows editing the link and providing a comment on changes made.
      // Pre-fill the deliverable link box with the currently submitted link from the previous stage.
      if (targetStage === WORKFLOW_STAGES.READY_FOR_SUPERVISOR) {
        if (!authContext.isTeamLeader && !authContext.isSupervisor) {
          showError('Only the Team Leader or Supervisor can approve tasks to Ready for submission.');
          return;
        }

        const storedTasks = typeof loadTasksFromStorage === 'function' ? loadTasksFromStorage() : [];
        const storedTask = storedTasks.find((t) => sameId(t.id, task.id));
        const previousStageLink = task.submissionLink || storedTask?.submissionLink || '';

        setSupervisorModal({
          task,
          targetStage,
          link: previousStageLink,
          comment: task.leaderComment || task.feedback || storedTask?.leaderComment || '',
          error: '',
        });
        return;
      }

      // Default: Backlog <-> In Progress
      executeStageMove(taskId, targetStage);
    },
    [teamTasks, authContext, user, executeStageMove]
  );

  const handleMoveToNextStage = useCallback(
    (task) => {
      if (!task) return;
      const currentUserId = getUserId(user);
      const isStudentMember = authContext.isStudentMember && !authContext.isTeamLeader;

      if (isStudentMember && !isUserTaskAssignee(task.assignedToUserId, currentUserId, user)) {
        showError('You can only move tasks assigned to you.');
        return;
      }

      if (task.stage === WORKFLOW_STAGES.BACKLOG) {
        handleMoveTaskStage(task.id, WORKFLOW_STAGES.IN_PROGRESS, task);
      } else if (task.stage === WORKFLOW_STAGES.IN_PROGRESS) {
        if (!task.submissionLink || !task.submissionLink.trim()) {
          setMissingLinkModalTask(task);
          return;
        }
        handleMoveTaskStage(task.id, WORKFLOW_STAGES.INTERNAL_REVIEW, task);
      } else if (task.stage === WORKFLOW_STAGES.INTERNAL_REVIEW) {
        if (!authContext.isTeamLeader && !authContext.isSupervisor) {
          showError('Only the Team Leader or Supervisor can approve tasks to Ready for submission.');
          return;
        }
        handleMoveTaskStage(task.id, WORKFLOW_STAGES.READY_FOR_SUPERVISOR, task);
      }
    },
    [authContext, user, handleMoveTaskStage]
  );

  const handleViewDetails = useCallback(
    (task) => {
      if (!task) return;
      const taskData = {
        id: task.id,
        taskId: task.id,
        title: task.title,
        taskName: task.title,
        description: task.description,
        taskDescription: task.description,
        status:
          task.stage === WORKFLOW_STAGES.BACKLOG
            ? 'To Do'
            : task.stage === WORKFLOW_STAGES.IN_PROGRESS
            ? 'In Progress'
            : task.stage === WORKFLOW_STAGES.INTERNAL_REVIEW
            ? 'Internal Review'
            : 'Ready for submission',
        stage: task.stage,
        statusId:
          task.statusId ||
          (task.stage === WORKFLOW_STAGES.BACKLOG
            ? 1
            : task.stage === WORKFLOW_STAGES.IN_PROGRESS
            ? 2
            : task.stage === WORKFLOW_STAGES.INTERNAL_REVIEW
            ? 10
            : 12),
        isInternal: true,
        internalDeadline: task.internalDeadline,
        taskDeadline: task.internalDeadline,
        deadline: task.internalDeadline,
        assignedToUserId: task.assignedToUserId,
        assignedToName: task.assignedToName || 'Unassigned',
        teamName: authContext?.team?.name || (task.teamId ? `Team #${task.teamId}` : null),
        teamId: task.teamId,
        submission: task.submissionLink
          ? {
              id: `sub-${task.id}`,
              taskId: task.id,
              teamId: task.teamId,
              glink: task.submissionLink,
              note: task.progressNotes || task.note || '',
              feedback: task.leaderComment || task.feedback || '',
              statusId: task.statusId || 1,
              createdAt: task.updatedAt || task.createdAt,
            }
          : null,
        submissionLink: task.submissionLink || null,
        note: task.progressNotes || task.note || null,
        feedback: task.leaderComment || task.feedback || null,
      };

      if (setSelectedTask) setSelectedTask(taskData);
      if (setSelectedPhase) setSelectedPhase(taskData);
      if (setCurrentPage) setCurrentPage('task-details');
    },
    [authContext, setCurrentPage, setSelectedTask, setSelectedPhase]
  );

  const handleRedirectToDetailsForSubmission = useCallback(() => {
    if (!missingLinkModalTask) return;
    const task = missingLinkModalTask;
    setMissingLinkModalTask(null);
    handleViewDetails(task);
  }, [missingLinkModalTask, handleViewDetails]);

  const handleConfirmSupervisorTransition = async (e) => {
    e.preventDefault();
    if (!supervisorModal) return;

    const trimmedLink = (supervisorModal.link || '').trim();
    if (trimmedLink) {
      try {
        new URL(trimmedLink);
      } catch {
        setSupervisorModal((m) => ({
          ...m,
          error: 'Please enter a valid URL starting with http:// or https://',
        }));
        return;
      }
    }

    const trimmedComment = (supervisorModal.comment || '').trim();
    const ok = await executeStageMove(
      supervisorModal.task.id,
      supervisorModal.targetStage,
      trimmedLink,
      trimmedComment
    );
    if (ok) {
      setSupervisorModal(null);
    }
  };

  const handleCreateTask = async (payload) => {
    const result = await createInternalTask({
      team: authContext.team,
      payload,
      user,
    });
    if (result.success) {
      setRefreshTick((t) => t + 1);
      showSuccess('Internal task created successfully.');
    } else {
      showError(result.message || 'Failed to create task.');
    }
  };

  const handleUpdateTask = async (taskId, updates) => {
    const result = await updateInternalTask({
      taskId,
      team: authContext.team,
      updates,
    });
    if (result.success) {
      setRefreshTick((t) => t + 1);
      showSuccess('Internal task updated.');
    } else {
      showError(result.message || 'Failed to update task.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingTaskId) return;
    await deleteInternalTask(deletingTaskId);
    setDeletingTaskId(null);
    setRefreshTick((t) => t + 1);
    showSuccess('Internal task deleted.');
  };

  if (isTeamLoading) {
    return (
      <div
        className="internal-tasks-loading-container"
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '60vh',
        }}
      >
        <LoadingSpinner />
        <p style={{ marginTop: '1.25rem', color: '#64748b', fontWeight: 500 }}>
          Loading team workspace...
        </p>
      </div>
    );
  }

  if (!authContext.allowed) {
    return (
      <div className="admin-tasks-page">
        <div className="it-unauthorized-card">
          <div className="it-unauthorized-icon">
            <ShieldAlert size={36} />
          </div>
          <h2>Unauthorized Team Access</h2>
          <p>{authContext.reason}</p>
          <div className="it-unauthorized-actions">
            {isStudent(user) ? (
              <button
                type="button"
                className="admin-tasks-add-task-button"
                onClick={() => {
                  if (authContext.redirectTeamId && onNavigateToTeam) {
                    onNavigateToTeam(authContext.redirectTeamId);
                  } else if (setCurrentPage) {
                    setCurrentPage('dashboard');
                  } else if (onBackToDirectory) {
                    onBackToDirectory();
                  }
                }}
              >
                <span>
                  {authContext.redirectTeamId
                    ? 'Go to My Assigned Team Board'
                    : 'Return to Dashboard'}
                </span>
              </button>
            ) : (
              onBackToDirectory && (
                <button
                  type="button"
                  className="admin-tasks-add-task-button"
                  onClick={onBackToDirectory}
                >
                  <ArrowLeft size={16} />
                  <span>Back to Teams</span>
                </button>
              )
            )}
          </div>
        </div>
      </div>
    );
  }

  const team = authContext.team || teamData || {};
  const studentUser = isStudent(user);
  const readOnly = isBoard(user);
  const canManageTasks =
    !readOnly && (authContext.isTeamLeader || authContext.isSupervisor);

  return (
    <div className={embedded ? "it-embedded-board" : "admin-tasks-page"}>
      {/* Top Header */}
      <div className={embedded ? "it-embedded-toolbar" : "admin-tasks-header"}>
        {!embedded && (
          <div className="admin-tasks-header-content">
            <h1 className="admin-tasks-title">Internal Tasks</h1>
            <p className="admin-tasks-subtitle">
              Create and manage internal tasks for {team.name} ({team.className} -{' '}
              {team.gradeName})
            </p>
          </div>
        )}

        <div className="admin-tasks-header-buttons">
          {!studentUser && onBackToDirectory && (
            <button
              type="button"
              className="admin-tasks-test-timezone-button"
              onClick={onBackToDirectory}
            >
              <ArrowLeft size={16} />
              <span>All Teams</span>
            </button>
          )}

          {/* Filter by Member */}
          <div className="admin-tasks-grade-filter">
            <label className="admin-tasks-filter-label">Filter by Member:</label>
            <select
              className="admin-tasks-filter-select"
              value={assigneeFilter}
              onChange={(e) => setAssigneeFilter(e.target.value)}
            >
              <option value="all">All Members</option>
              {(team.members || []).map((member) => (
                <option key={member.id} value={String(member.id)}>
                  {member.fullName}
                </option>
              ))}
            </select>
          </div>

          {canManageTasks && (
            <button
              type="button"
              className="admin-tasks-add-task-button"
              onClick={() => {
                setEditingTask(null);
                setIsModalOpen(true);
              }}
            >
              <Plus size={20} />
              Add New Task
            </button>
          )}
        </div>
      </div>

      {/* Kanban Board Container */}
      <div className="admin-tasks-calendar-content">
        <div className="admin-tasks-calendar mobile-week-calendar">
          <div className="admin-tasks-calendar-header">
            <h2>Internal Tasks - Kanban View ({team.name})</h2>
            <div className="admin-tasks-current-week">
              {isLoading && <span className="text-sm font-normal text-gray-200">Loading tasks...</span>}
            </div>
          </div>

          <KanbanBoard
            tasks={filteredTasks}
            onMoveTaskStage={handleMoveTaskStage}
            onEditTask={
              canManageTasks
                ? (task) => {
                    setEditingTask(task);
                    setIsModalOpen(true);
                  }
                : undefined
            }
            onDeleteTask={canManageTasks ? (id) => setDeletingTaskId(id) : undefined}
            onMoveToNextStage={readOnly ? undefined : handleMoveToNextStage}
            onViewDetails={handleViewDetails}
            authContext={authContext}
            user={user}
          />
        </div>
      </div>

      {/* Create / Edit Internal Task Modal */}
      <CreateTaskModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingTask(null);
        }}
        team={team}
        editingTask={editingTask}
        onCreateTask={handleCreateTask}
        onUpdateTask={handleUpdateTask}
        onMoveStage={handleMoveTaskStage}
      />

      {/* Stage Transition Modal: Move to Ready for Supervisor (Leader Edit Link & Comment) */}
      {supervisorModal && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
          onClick={() => setSupervisorModal(null)}
        >
          <div
            className="bg-white rounded-xl w-full max-w-lg shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-700 font-bold">
                  <CheckCircle size={18} />
                </div>
                <h2 className="text-lg font-semibold text-gray-800">
                  Ready for submission
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSupervisorModal(null)}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleConfirmSupervisorTransition} className="p-6 space-y-4">
              <div>
                <p className="text-sm font-semibold text-gray-900 mb-1">
                  {supervisorModal.task.title}
                </p>
                <p className="text-xs text-gray-500 mb-3">
                  As Team Leader, you can verify or edit the deliverable link and add an optional note describing any changes made before submitting to the supervisor.
                </p>

                {/* Editable Deliverable Link */}
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Deliverable Link
                </label>
                <input
                  type="url"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 mb-3"
                  placeholder="https://github.com/... or https://drive.google.com/..."
                  value={supervisorModal.link}
                  onChange={(e) =>
                    setSupervisorModal((m) => ({ ...m, link: e.target.value, error: '' }))
                  }
                />
                {supervisorModal.error && (
                  <p className="text-xs text-red-500 -mt-2 mb-2">{supervisorModal.error}</p>
                )}

                {/* Optional Leader Note / Changes Made */}
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Leader Note / What was changed <span className="text-xs font-normal text-gray-400">(Optional)</span>
                </label>
                <textarea
                  rows={3}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  placeholder="e.g., Verified code standards, updated GitHub PR with final tests, approved."
                  value={supervisorModal.comment}
                  onChange={(e) =>
                    setSupervisorModal((m) => ({ ...m, comment: e.target.value }))
                  }
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => setSupervisorModal(null)}
                  className="px-5 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 font-medium transition-colors"
                >
                  Approve & Submit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Missing Deliverable Link Modal (Friendly non-error dialog with Submit button) */}
      {missingLinkModalTask && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={() => setMissingLinkModalTask(null)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-md shadow-2xl border border-slate-100 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100/80 shadow-sm">
                  <Link2 size={20} className="stroke-[2.2]" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-800 leading-tight">
                    Deliverable Link Required
                  </h2>
                  <p className="text-xs text-slate-500 font-medium mt-0.5">
                    Internal Review Submission
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMissingLinkModalTask(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                title="Close"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 space-y-4">
              {/* Task Preview Card */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80">
                <span className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase block mb-1">
                  Task
                </span>
                <p className="text-sm font-semibold text-slate-800 break-words leading-snug">
                  {missingLinkModalTask.title}
                </p>
              </div>

              {/* Friendly Explanation */}
              <p className="text-sm text-slate-600 leading-relaxed">
                The current task does not have a deliverable link submitted yet. You must submit a deliverable link so that it can be reviewed by the team.
              </p>

              {/* Helpful Hint Card */}
              <div className="p-3.5 bg-blue-50/70 rounded-xl border border-blue-100/80 text-xs text-blue-900 leading-relaxed flex items-start gap-2.5">
                <ExternalLink size={16} className="text-blue-600 flex-shrink-0 mt-0.5" />
                <span>
                  Click <strong>Submit</strong> below to open the task details page where you can see all task details and submit your work link.
                </span>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end gap-3 px-6 py-4 bg-slate-50/70 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setMissingLinkModalTask(null)}
                className="px-4 py-2 border border-slate-300 text-slate-700 text-sm font-medium rounded-xl hover:bg-slate-100 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRedirectToDetailsForSubmission}
                className="px-5 py-2 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-sm font-semibold rounded-xl shadow-sm hover:shadow transition-all flex items-center gap-2"
              >
                <span>Submit</span>
                <ArrowRight size={15} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <ConfirmationDialog
        isOpen={Boolean(deletingTaskId)}
        title="Delete Internal Task"
        message="Are you sure you want to delete this internal task?"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingTaskId(null)}
        confirmText="Delete"
        cancelText="Cancel"
        type="danger"
      />
    </div>
  );
};

export default InternalTasksBoard;
