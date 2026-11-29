import React, { useState, useEffect } from "react";
import { useNotification } from "../../contexts/NotificationContext";
import { parseISO } from "date-fns";
import { AlertTriangle, Clock, CheckCircle, Upload, X } from "lucide-react";
import { STATUS_CONSTANTS, StatusHelpers } from "../../utils/statusConstants";
import { getEffectiveTaskStatusId } from "../../utils/taskStatus";
import { axiosInstance } from "../../utils/authService";
import { formatCairoDateTime, parseApiDate } from "../../utils/dateTime";
import {
  fetchTeamTasks,
  sameId,
  WORKFLOW_STAGES,
  resolveStudentTeamId,
  isUserTaskAssignee,
  getEnrichedTeams,
} from "../../services/internalTasksService";
import "./PhasesSection.css";

const PhasesSection = ({
  setCurrentPage,
  setSelectedPhase,
  setSelectedTask,
  currentStudentId,
  user = null,
}) => {
  const [phases, setPhases] = useState([]);
  const [currentWeek, setCurrentWeek] = useState(1);
  const [currentWeekObj, setCurrentWeekObj] = useState(null);
  const [loading, setLoading] = useState(true);
  const [hasTeam, setHasTeam] = useState(true);
  const [userTeamName, setUserTeamName] = useState("");
  const { showError } = useNotification();

  // Function to format UTC dates to Cairo timezone
  const formatCairoDate = (dateString) => {
    if (!dateString) return "No deadline"

    try {
      // Parse the UTC date string
      return formatCairoDateTime(dateString)
    } catch (error) {
      console.error("Error formatting date:", error)
      return "Invalid date"
    }
  }

  // SECURITY: Deadline checking is now handled by the server
  // Client-side deadline checking can be manipulated by users
  // Always rely on server-side validation for security

  // Function to get time remaining until deadline
  const getTimeRemaining = (deadlineString) => {
    if (!deadlineString) return null

    try {
      const utcDate = parseApiDate(deadlineString)
      if (!utcDate) return null
      const now = new Date()
      const diff = utcDate - now

      if (diff <= 0) return null // Deadline has passed

      const days = Math.floor(diff / (1000 * 60 * 60 * 24))
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))

      if (days > 0) return `${days} day${days > 1 ? 's' : ''} remaining`
      if (hours > 0) return `${hours} hour${hours > 1 ? 's' : ''} remaining`
      if (minutes > 0) return `${minutes} minute${minutes > 1 ? 's' : ''} remaining`
      return "Less than 1 minute remaining"
    } catch (error) {
      console.error("Error calculating time remaining:", error)
      return null
    }
  }

  useEffect(() => {
    const fetchTasks = async () => {
      try {
        console.log(`Fetching tasks for student ${currentStudentId}...`);

        // Fetch weeks first to determine current week
        const weeksResponse = await axiosInstance.get(`/Weeks?businessEntityName=CapstoneProject`);
        const weeksArray = weeksResponse.data?.$values || weeksResponse.data || [];
        console.log("PhasesSection - Weeks:", weeksArray);

        // Find current week based on dates
        const now = new Date();
        let currentWeekFromDB = null;
        let currentWeekNum = 1;

        for (const week of weeksArray) {
          const start = parseISO(week.startDate);
          const end = parseISO(week.endDate);
          if (now >= start && now <= end) {
            currentWeekFromDB = week;
            currentWeekNum = week.weekNumber || week.WeekNumber || 1;
            break;
          }
        }

        // Also check weekNumber from tasks to see if any task exists
        console.log("PhasesSection - Current week from DB:", currentWeekNum, currentWeekFromDB);

        setCurrentWeek(currentWeekNum);
        setCurrentWeekObj(currentWeekFromDB);

        // Fetch tasks
        const tasksResponse = await axiosInstance.get(`/AccountTask/StudentTasks/${currentStudentId}`);
        console.log("Tasks response:", tasksResponse.data);

        const tasksArray = tasksResponse.data.$values || tasksResponse.data || [];
        console.log("PhasesSection - Raw tasks array:", tasksArray);
        console.log("PhasesSection - Sample task gradeId:", tasksArray[0]?.gradeId);

        // Fetch task submissions to determine status
        const submissionsResponse = await axiosInstance.get(`/TaskSubmissions`);
        const submissionsArray = submissionsResponse.data.$values || submissionsResponse.data || [];
        console.log("Task submissions:", submissionsArray);

        // Get user's team information - improved logic to check both leader and member
        let userTeamId = null;
        let resolvedTeamName = "";
        let userHasTeam = false;

        // 1. Check if user is a team leader
        try {
          const leaderTeamRes = await axiosInstance.get(`/Teams/ByLeader/${currentStudentId}`);
          if (leaderTeamRes.data && leaderTeamRes.data.id) {
            userTeamId = leaderTeamRes.data.id;
            resolvedTeamName = leaderTeamRes.data.teamName || leaderTeamRes.data.name || "";
            userHasTeam = true;
            console.log("PhasesSection - User is team leader, team ID:", userTeamId);
          }
        } catch (e) {
          console.log("PhasesSection - User not a team leader");
        }

        // 2. If not a leader, check team membership
        if (!userHasTeam) {
          try {
            const teamMembersResponse = await axiosInstance.get(`/TeamMembers`);
            const teamMembersArray = teamMembersResponse.data?.$values || teamMembersResponse.data || [];
            const memberFound = teamMembersArray.find(tm => tm.teamMemberAccountId === currentStudentId || String(tm.teamMemberAccountId) === String(currentStudentId));

            if (memberFound) {
              userTeamId = memberFound.teamId;
              resolvedTeamName = memberFound.teamName || memberFound.team?.teamName || "";
              userHasTeam = true;
              console.log("PhasesSection - User is team member, team ID:", userTeamId);
            }
          } catch (e) {
            console.warn("PhasesSection - Could not check team members:", e);
          }
        }

        if (userTeamId && !resolvedTeamName) {
          try {
            const teamRes = await axiosInstance.get(`/Teams/${userTeamId}`);
            resolvedTeamName = teamRes.data?.teamName || teamRes.data?.name || "";
          } catch {
            // ignore
          }
        }

        setUserTeamName(resolvedTeamName);
        setHasTeam(userHasTeam);

        const formatted = tasksArray.map(task => {
          // Find submission for this task by user's team
          const submission = userTeamId ?
            submissionsArray.find(s => s.taskId === task.id && s.teamId === userTeamId) :
            null;

          // Determine status based on submission and deadline using StatusHelpers
          let status = "Pending"; // Default status
          let statusId = task.statusId ?? STATUS_CONSTANTS.TASK_PENDING;
          let isPendingTask = false;

          if (submission) {
            statusId = getEffectiveTaskStatusId(task, submission);
            const effectiveIsLate = task.isLate || false;
            status = StatusHelpers.getStatusText(statusId, task.taskDeadline, false, effectiveIsLate, submission.createdAt || submission.submittedDate);
          } else {
            // No submission exists - use server-provided isLate or client-side check
            isPendingTask = true;
            statusId = STATUS_CONSTANTS.TASK_PENDING;
            const clientLate = getTimeRemaining(task.taskDeadline) === null;
            const effectiveIsLate = task.isLate || clientLate;
            status = StatusHelpers.getStatusText(STATUS_CONSTANTS.TASK_PENDING, task.taskDeadline, true, effectiveIsLate);
          }

          return {
            id: task.id,
            title: task.taskName || "Untitled Task",
            description: task.taskDescription || "No description available",
            status: status,
            statusId: statusId,
            isPendingTask: isPendingTask,
            isLate: task.isLate || false,
            deadline: task.taskDeadline,
            deadlineFormatted: task.taskDeadline ? formatCairoDate(task.taskDeadline) : "No deadline",
            gradeId: task.gradeId,
            adminAccountId: task.adminAccountId,
            weekNumber: task.weekNumber || task.WeekNumber || 1,
            weekId: task.weekId || task.WeekId || null,
            weekTitle: task.weekTitle || task.WeekTitle || null,
            submission: submission,
            resubmissionStatusId: submission?.resubmissionStatusId ?? task.resubmissionStatusId,
            isResubmitted: Boolean(submission?.isResubmitted ?? task.isResubmitted) || [99, 100].includes(Number(submission?.resubmissionStatusId ?? task.resubmissionStatusId)),
            isResubmittedLate: Boolean(submission?.isResubmittedLate ?? task.isResubmittedLate) || Number(submission?.resubmissionStatusId ?? task.resubmissionStatusId) === 100
          };
        });

        // Fetch internal tasks assigned to this student in their team
        let internalTasksList = [];
        const fallbackTeamId = resolveStudentTeamId(user);
        const candidateTeamIds = [userTeamId, fallbackTeamId].filter(Boolean);
        const uniqueTeamIds = [...new Set(candidateTeamIds)];

        let allInternalRaw = [];
        for (const tId of uniqueTeamIds) {
          try {
            const raw = await fetchTeamTasks(tId);
            if (Array.isArray(raw) && raw.length > 0) {
              allInternalRaw = raw;
              break;
            }
          } catch (e) {
            console.warn("Could not load internal tasks for team", tId, e);
          }
        }

        if (allInternalRaw.length > 0) {
          const myInternal = allInternalRaw.filter((it) =>
            isUserTaskAssignee(it.assignedToUserId, currentStudentId, user)
          );

          internalTasksList = myInternal.map((task) => {
            let status = "To Do";
            let statusId = task.statusId || 1;
            let isPendingTask = false;
            const isOverdue = task.internalDeadline
              ? getTimeRemaining(task.internalDeadline) === null
              : false;

            if (task.statusId === 6 || task.status === "Rejected") {
              status = "Rejected";
              statusId = 6;
            } else if (task.stage === WORKFLOW_STAGES.READY_FOR_SUPERVISOR) {
              status = "Ready for submission";
              statusId = 12;
            } else if (task.stage === WORKFLOW_STAGES.INTERNAL_REVIEW) {
              status = "Submitted";
              statusId = 10;
            } else if (isOverdue) {
              status = "Deadline Passed";
              isPendingTask = true;
            } else if (task.stage === WORKFLOW_STAGES.IN_PROGRESS) {
              status = "In Progress";
              statusId = 2;
              isPendingTask = true;
            } else {
              status = "To Do";
              statusId = 1;
              isPendingTask = true;
            }

            return {
              id: `internal-${task.id}`,
              rawId: task.id,
              isInternal: true,
              title: task.title || "Untitled Internal Task",
              description: task.description || "No description available",
              status: status,
              statusId: statusId,
              stage: task.stage,
              isPendingTask: isPendingTask,
              isLate: isOverdue,
              deadline: task.internalDeadline,
              deadlineFormatted: task.internalDeadline
                ? formatCairoDate(task.internalDeadline)
                : "No deadline",
              assignedToName: task.assignedToName,
              assignedToUserId: task.assignedToUserId,
              submissionLink: task.submissionLink,
              leaderComment: task.leaderComment || task.feedback,
              feedback: task.leaderComment || task.feedback,
              note: task.progressNotes || task.note,
              teamId: task.teamId || userTeamId || fallbackTeamId,
              teamName: resolvedTeamName,
            };
          });
        }

        const allTasks = [...formatted, ...internalTasksList];
        console.log("PhasesSection - Formatted tasks:", allTasks);

        setPhases(allTasks);
        setLoading(false);
      } catch (err) {
        console.error("Error fetching tasks:", err);
        showError("Failed to load tasks");
        setLoading(false);
      }
    };

    fetchTasks();
  }, [currentStudentId]);

  const getStatusColor = (status) => {
    switch (status) {
      case "Completed":
        return "#38a169";
      case "Completed Late":
        return "#d69e2e";
      case "Completed Very Late":
        return "#b7791f";
      case "Submitted":
      case "Submitted On Time":
        return "#3182ce";
      case "Submitted Late":
        return "#e53e3e";
      case "Submitted Very Late":
        return "#c53030";
      case "Ready for submission":
        return "#059669";
      case "Internal Review":
        return "#0d9488";
      case "In Progress":
        return "#2563eb";
      case "To Do":
        return "#64748b";
      case "Rejected":
        return "#e53e3e";
      case "Pending":
        return "#d69e2e";
      case "Late":
      case "Deadline Passed":
        return "#e53e3e";
      default:
        return "#718096";
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case "Completed":
      case "Completed Late":
      case "Completed Very Late":
      case "Ready for submission":
        return <CheckCircle size={16} />;
      case "Submitted":
      case "Submitted On Time":
      case "Submitted Late":
      case "Submitted Very Late":
      case "Internal Review":
        return <Upload size={16} />;
      case "Rejected":
        return <X size={16} />;
      case "In Progress":
      case "Pending":
      case "To Do":
        return <Clock size={16} />;
      case "Late":
      case "Deadline Passed":
        return <AlertTriangle size={16} />;
      default:
        return <Clock size={16} />;
    }
  };

  const truncateDescription = (description, maxLength = 80) => {
    if (!description) return "";
    if (description.length <= maxLength) return description;
    return description.substring(0, maxLength) + "...";
  };

  const handleTaskClick = (task) => {
    console.log("Task clicked:", task);
    if (task.isInternal) {
      const taskData = {
        id: task.rawId || task.id,
        taskId: task.rawId || task.id,
        title: task.title,
        taskName: task.title,
        description: task.description,
        taskDescription: task.description,
        status: task.status,
        stage: task.stage,
        statusId: task.statusId || 1,
        isInternal: true,
        internalDeadline: task.deadline,
        taskDeadline: task.deadline,
        deadline: task.deadline,
        assignedToUserId: task.assignedToUserId,
        assignedToName: task.assignedToName || "Unassigned",
        teamName: userTeamName || (task.teamId ? `Team #${task.teamId}` : null),
        teamId: task.teamId,
        submission: task.submissionLink
          ? {
              id: `sub-${task.rawId || task.id}`,
              taskId: task.rawId || task.id,
              teamId: task.teamId,
              glink: task.submissionLink,
              note: task.note || "",
              feedback: task.leaderComment || task.feedback || "",
              statusId: task.statusId || 1,
            }
          : null,
        submissionLink: task.submissionLink || null,
        note: task.note || null,
        feedback: task.leaderComment || task.feedback || null,
      };

      if (setSelectedTask) setSelectedTask(taskData);
      if (setSelectedPhase) setSelectedPhase(taskData);
      setCurrentPage("task-details");
      return;
    }

    // Ensure we have the correct data structure for normal tasks
    const taskData = {
      id: task.id,
      title: task.title,
      description: task.description,
      status: task.status,
      deadline: task.deadline,
      gradeId: task.gradeId,
      adminAccountId: task.adminAccountId,
      taskName: task.title,
      taskDescription: task.description,
      statusId:
        task.status === "Pending"
          ? STATUS_CONSTANTS.TASK_PENDING
          : task.status === "Submitted"
          ? STATUS_CONSTANTS.TASK_IN_PROGRESS
          : STATUS_CONSTANTS.TASK_SUBMITTED_ON_TIME,
      taskDeadline: task.deadline,
      submission: task.submission
        ? {
            id: task.submission.id,
            taskId: task.submission.taskId,
            teamId: task.submission.teamId,
            teamLeaderId: task.submission.teamLeaderId,
            glink: task.submission.glink,
            note: task.submission.note,
            feedback: task.submission.feedback,
            statusId: task.submission.statusId,
            submittedDate: task.submission.submittedDate,
            createdAt: task.submission.createdAt,
            updatedAt: task.submission.updatedAt,
          }
        : null,
    };
    console.log("Formatted task data:", taskData);
    if (setSelectedTask) setSelectedTask(taskData);
    if (setSelectedPhase) setSelectedPhase(taskData);
    setCurrentPage("task-details");
  };

  const shouldShowOnDashboard = (task) => {
    if (!task) return false;

    // 1. Rejected tasks must always show
    if (
      task.status === "Rejected" ||
      task.statusId === STATUS_CONSTANTS.TASK_REJECTED ||
      task.statusId === 6
    ) {
      return true;
    }

    // 2. If complete or submitted, do NOT show
    const statusLower = (task.status || "").toLowerCase();
    if (
      statusLower.includes("completed") ||
      statusLower.includes("submitted") ||
      statusLower.includes("ready for submission") ||
      statusLower.includes("internal review")
    ) {
      return false;
    }

    // 3. Otherwise show tasks that have not been submitted yet or deadline passed
    return true;
  };

  const isRelevantForDashboard = (task) => {
    // Internal tasks assigned to this student are always relevant
    if (task.isInternal) return true;

    // If no week object, show all tasks requiring action
    if (!currentWeekObj) return true;

    // Normal tasks: include if current week OR if overdue/rejected
    const isCurrentWeek = Number(task.weekId) === Number(currentWeekObj.id);
    const isOverdueOrRejected =
      task.isLate ||
      task.status === "Deadline Passed" ||
      task.status === "Late" ||
      task.status === "Rejected" ||
      task.statusId === 6;

    return isCurrentWeek || isOverdueOrRejected;
  };

  if (loading) {
    return (
      <div className="phases-section">
        <div className="phases-header">
          <h2>Current Week Tasks</h2>
        </div>
        <div className="loading">Loading tasks...</div>
      </div>
    );
  }

  const dashboardTasks = phases
    .filter(isRelevantForDashboard)
    .filter(shouldShowOnDashboard);

  return (
    <div className="phases-section">
      <div className="phases-header">
        <h2>{currentWeekObj ? `Current Week: ${currentWeekObj.weekTitle || currentWeekObj.weekNumber || currentWeek}` : 'Tasks Requiring Action'}</h2>
      </div>

      {/* Check if there are no tasks */}
      {dashboardTasks.length === 0 ? (
        <div className="no-tasks-message">
          <Clock size={48} style={{ color: '#6b7280', marginBottom: '16px' }} />
          <h3 style={{ color: '#374151', marginBottom: '8px' }}>No Pending Tasks</h3>
          <p style={{ color: '#6b7280', marginBottom: '12px' }}>
            All caught up! You have no pending or overdue tasks requiring action.
          </p>
        </div>
      ) : (
        /* Dashboard tasks */
        <div className="phases-grid">
          {dashboardTasks.map((phase) => {
            const timeRemaining = getTimeRemaining(phase.deadline);
            const isClientLate = timeRemaining === null;
            const isLate = phase.isLate || isClientLate;
            const showRedBorder = phase.isPendingTask && isLate;

            return (
              <div
                key={phase.id}
                className={`phase-card ${phase.isInternal ? 'phase-card-internal deadline-passed' : (showRedBorder ? 'deadline-passed' : '')}`}
              >
                {phase.isInternal && (
                  <div className="phase-card-badge-row">
                    <span className="phase-card-type-badge internal">Internal Task</span>
                  </div>
                )}
                <div className="phase-header">
                  <h3 className="phase-title" title={phase.title}>{phase.title}</h3>
                  <span
                    className="phase-status"
                    style={{
                      color: getStatusColor(phase.status),
                      backgroundColor: getStatusColor(phase.status) + '20'
                    }}
                  >
                    {getStatusIcon(phase.status)} {phase.status}
                  </span>
                </div>

                <p className="phase-description">{truncateDescription(phase.description, 80)}</p>
                <div className="phase-footer">
                  <span className="phase-deadline">Deadline: {phase.deadlineFormatted}</span>
                  <button
                    className="phase-details-btn"
                    onClick={() => handleTaskClick(phase)}
                  >
                    {phase.isInternal ? "Submit" : (phase.isPendingTask ? "Submit" : "Details")}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default PhasesSection

// Note: This component now receives dynamic user data from the Dashboard
// No more hardcoded default values, uses currentStudentId prop instead;
