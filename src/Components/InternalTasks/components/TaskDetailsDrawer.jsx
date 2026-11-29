import React, { useState, useEffect } from 'react';
import {
  X,
  Calendar,
  Flag,
  Lock,
  User,
  Clock,
  CheckCircle2,
  RotateCcw,
  Send,
  Paperclip,
  ExternalLink,
  Plus,
  Trash2,
  MessageSquare,
  ShieldCheck,
  Edit3,
  Save,
  GitBranch,
  FileText,
  Link2,
  Play,
} from 'lucide-react';
import {
  WORKFLOW_STAGES,
  WORKFLOW_STAGE_LIST,
  TASK_PRIORITIES,
  SUPERVISOR_SUB_STATES,
  OFFICIAL_MILESTONES,
  formatShortDeadline,
  evaluateDeadlineState,
} from '../../../services/internalTasksService';

const toDateInputVal = (isoString) => {
  if (!isoString) return '';
  try {
    return new Date(isoString).toISOString().slice(0, 10);
  } catch {
    return '';
  }
};

const formatDateTime = (isoString) => {
  if (!isoString) return 'N/A';
  try {
    return new Date(isoString).toLocaleString('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return isoString;
  }
};

const TaskDetailsDrawer = ({
  isOpen,
  task,
  team,
  authContext,
  onClose,
  onUpdateTask,
  onMoveStage,
  onUpdateSupervisorSubState,
  onAddDeliverable,
  onRemoveDeliverable,
  onSubmitReviewDecision,
}) => {
  const [isEditingMeta, setIsEditingMeta] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editAssigneeId, setEditAssigneeId] = useState('');
  const [editInternalDeadline, setEditInternalDeadline] = useState('');
  const [editPriority, setEditPriority] = useState(TASK_PRIORITIES.MEDIUM);
  const [editMilestoneId, setEditMilestoneId] = useState('');
  const [progressNotes, setProgressNotes] = useState('');

  // Deliverable form state
  const [showAddDeliverable, setShowAddDeliverable] = useState(false);
  const [delivName, setDelivName] = useState('');
  const [delivType, setDelivType] = useState('GitHub');
  const [delivUrl, setDelivUrl] = useState('');

  // Review / Feedback state
  const [reviewFeedback, setReviewFeedback] = useState('');

  useEffect(() => {
    if (task) {
      setEditTitle(task.title || '');
      setEditDescription(task.description || '');
      setEditAssigneeId(String(task.assignedToUserId || ''));
      setEditInternalDeadline(toDateInputVal(task.internalDeadline));
      setEditPriority(task.priority || TASK_PRIORITIES.MEDIUM);
      setEditMilestoneId(String(task.milestoneId || ''));
      setProgressNotes(task.progressNotes || '');
      setIsEditingMeta(false);
      setShowAddDeliverable(false);
      setReviewFeedback('');
    }
  }, [task]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen || !task) return null;

  const canManageTaskMeta =
    !authContext?.isReadOnly &&
    (authContext?.isTeamLeader || authContext?.isSupervisor);

  const canStudentUpdateProgress =
    !authContext?.isReadOnly &&
    (authContext?.isStudentMember ||
      authContext?.isTeamLeader ||
      authContext?.isSupervisor);

  const isCompleted =
    task.stage === WORKFLOW_STAGES.APPROVED ||
    task.stage === WORKFLOW_STAGES.READY_FOR_SUPERVISOR;

  const internalDl = evaluateDeadlineState(task.internalDeadline, isCompleted);
  const milestoneDl = evaluateDeadlineState(
    task.milestoneDeadline,
    task.stage === WORKFLOW_STAGES.APPROVED
  );

  const currentStageObj =
    WORKFLOW_STAGE_LIST.find((s) => s.id === task.stage) ||
    WORKFLOW_STAGE_LIST[0];

  const handleSaveMeta = (e) => {
    e.preventDefault();
    if (!editTitle.trim()) return;
    onUpdateTask(task.id, {
      title: editTitle,
      description: editDescription,
      assignedToUserId: Number(editAssigneeId) || editAssigneeId,
      internalDeadline: editInternalDeadline
        ? new Date(`${editInternalDeadline}T18:00:00Z`).toISOString()
        : task.internalDeadline,
      priority: editPriority,
      milestoneId: Number(editMilestoneId) || task.milestoneId,
    });
    setIsEditingMeta(false);
  };

  const handleSaveProgressNotes = () => {
    onUpdateTask(task.id, { progressNotes });
  };

  const handleAddDeliverableSubmit = (e) => {
    e.preventDefault();
    if (!delivName.trim()) return;

    const isFileOnly = delivType === 'File' && !delivUrl.trim();
    onAddDeliverable(task.id, {
      name: delivName.trim(),
      type: delivType,
      url: isFileOnly ? null : delivUrl.trim() || 'https://github.com/elsewedy-capstone',
      storagePath: isFileOnly
        ? `/uploads/teams/${task.teamId}/${delivName.trim().replace(/\s+/g, '_')}`
        : null,
    });

    setDelivName('');
    setDelivUrl('');
    setShowAddDeliverable(false);
  };

  return (
    <div className="it-drawer-overlay" onClick={onClose}>
      <div
        className="it-drawer"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="it-drawer-title"
      >
        {/* Drawer Header */}
        <div className="it-drawer__header">
          <div className="it-drawer__header-meta">
            <span className="it-drawer__task-id">{task.id}</span>
            <span
              className="it-drawer__stage-pill"
              style={{
                borderColor: currentStageObj.dotColor,
                color: currentStageObj.accentColor,
              }}
            >
              <span
                className="it-drawer__stage-dot"
                style={{ backgroundColor: currentStageObj.dotColor }}
              />
              {currentStageObj.title}
            </span>
            <span className="it-drawer__priority-badge">{task.priority}</span>
          </div>

          <div className="it-drawer__header-actions">
            {canManageTaskMeta && !isEditingMeta && (
              <button
                type="button"
                className="it-btn-ghost"
                onClick={() => setIsEditingMeta(true)}
              >
                <Edit3 size={14} />
                <span>Edit Task</span>
              </button>
            )}
            <button
              type="button"
              className="it-drawer__close"
              onClick={onClose}
              aria-label="Close task details"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Drawer Body */}
        <div className="it-drawer__body">
          {/* Editable or Static Title & Metadata */}
          {isEditingMeta ? (
            <form onSubmit={handleSaveMeta} className="it-drawer__edit-box">
              <div className="it-form-group">
                <label className="it-form-label">Task Title</label>
                <input
                  type="text"
                  className="it-form-input"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  required
                />
              </div>

              <div className="it-form-group">
                <label className="it-form-label">Description</label>
                <textarea
                  rows={3}
                  className="it-form-textarea"
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                />
              </div>

              <div className="it-form-row">
                <div className="it-form-group">
                  <label className="it-form-label">Assigned Member</label>
                  <select
                    className="it-form-select"
                    value={editAssigneeId}
                    onChange={(e) => setEditAssigneeId(e.target.value)}
                  >
                    {(team?.members || []).map((m) => (
                      <option key={m.id} value={String(m.id)}>
                        {m.fullName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="it-form-group">
                  <label className="it-form-label">Priority</label>
                  <select
                    className="it-form-select"
                    value={editPriority}
                    onChange={(e) => setEditPriority(e.target.value)}
                  >
                    <option value={TASK_PRIORITIES.LOW}>Low</option>
                    <option value={TASK_PRIORITIES.MEDIUM}>Medium</option>
                    <option value={TASK_PRIORITIES.HIGH}>High</option>
                    <option value={TASK_PRIORITIES.CRITICAL}>Critical</option>
                  </select>
                </div>
              </div>

              <div className="it-form-row">
                <div className="it-form-group">
                  <label className="it-form-label">
                    Internal Deadline (Editable)
                  </label>
                  <input
                    type="date"
                    className="it-form-input"
                    value={editInternalDeadline}
                    onChange={(e) => setEditInternalDeadline(e.target.value)}
                  />
                </div>

                <div className="it-form-group">
                  <label className="it-form-label">Related Milestone</label>
                  <select
                    className="it-form-select"
                    value={editMilestoneId}
                    onChange={(e) => setEditMilestoneId(e.target.value)}
                  >
                    {OFFICIAL_MILESTONES.map((ms) => (
                      <option key={ms.id} value={String(ms.id)}>
                        {ms.title} (Due {formatShortDeadline(ms.officialDeadline)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="it-drawer__edit-actions">
                <button
                  type="button"
                  className="it-btn-secondary"
                  onClick={() => setIsEditingMeta(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="it-btn-primary">
                  <Save size={14} />
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="it-drawer__title-block">
              <h2 id="it-drawer-title" className="it-drawer__title">
                {task.title}
              </h2>
              <p className="it-drawer__desc">
                {task.description || 'No description provided.'}
              </p>
            </div>
          )}

          {/* Dual-Deadline Comparison Banner */}
          <div className="it-drawer__deadline-grid">
            <div className={`it-drawer__dl-card it-dl--${internalDl.state}`}>
              <div className="it-drawer__dl-head">
                <Calendar size={14} />
                <span>Internal Deadline</span>
              </div>
              <div className="it-drawer__dl-value">{internalDl.label}</div>
              <div className="it-drawer__dl-sub">
                {internalDl.state === 'overdue'
                  ? `Overdue by ${Math.abs(internalDl.daysDiff)} day(s)`
                  : internalDl.state === 'approaching'
                    ? `Due in ${internalDl.daysDiff} day(s) · Team Leader checkpoint`
                    : 'Team Leader internal review target'}
              </div>
            </div>

            <div className="it-drawer__dl-card it-drawer__dl-card--milestone">
              <div className="it-drawer__dl-head">
                <Flag size={14} />
                <span>Milestone Deadline</span>
                <span className="it-lock-badge" title="Official deadline cannot be modified by Team Leader">
                  <Lock size={10} />
                  Official
                </span>
              </div>
              <div className="it-drawer__dl-value">{milestoneDl.label}</div>
              <div className="it-drawer__dl-sub" title={task.milestoneTitle}>
                {task.milestoneTitle || 'Official Capstone Milestone'}
              </div>
            </div>
          </div>

          {/* Workflow Stage & Quick Actions Panel */}
          {!authContext?.isReadOnly && (
            <div className="it-drawer__workflow-panel">
              <div className="it-drawer__section-header">
                <h3>Workflow & Quality Control Actions</h3>
                <span className="it-drawer__role-tag">
                  Acting as: {authContext?.roleLabel}
                </span>
              </div>

              <div className="it-drawer__workflow-buttons">
                {/* 1. Backlog -> In Progress */}
                {task.stage === WORKFLOW_STAGES.BACKLOG && (
                  <button
                    type="button"
                    className="it-btn-primary"
                    onClick={() =>
                      onMoveStage(task.id, WORKFLOW_STAGES.IN_PROGRESS)
                    }
                  >
                    <Play size={14} />
                    <span>Start Work (Move to In Progress)</span>
                  </button>
                )}

                {/* 2. In Progress -> Submit for Internal Review */}
                {task.stage === WORKFLOW_STAGES.IN_PROGRESS && (
                  <button
                    type="button"
                    className="it-btn-primary"
                    onClick={() =>
                      onMoveStage(task.id, WORKFLOW_STAGES.INTERNAL_REVIEW)
                    }
                  >
                    <Send size={14} />
                    <span>Submit for Internal Leader Review</span>
                  </button>
                )}

                {/* 3. Internal Review Actions for Team Leader / Supervisor */}
                {task.stage === WORKFLOW_STAGES.INTERNAL_REVIEW &&
                  (authContext?.isTeamLeader || authContext?.isSupervisor) && (
                    <>
                      <button
                        type="button"
                        className="it-btn-success"
                        onClick={() =>
                          onSubmitReviewDecision(
                            task.id,
                            'APPROVED',
                            reviewFeedback ||
                              'Approved in internal review. Ready for supervisor submission.'
                          )
                        }
                      >
                        <CheckCircle2 size={14} />
                        <span>Approve Internal Review</span>
                      </button>

                      <button
                        type="button"
                        className="it-btn-warning"
                        onClick={() =>
                          onSubmitReviewDecision(
                            task.id,
                            'REVISION_REQUESTED',
                            reviewFeedback ||
                              'Revisions requested during internal review. Returned to In Progress.'
                          )
                        }
                      >
                        <RotateCcw size={14} />
                        <span>Request Revisions (Return to In Progress)</span>
                      </button>
                    </>
                  )}

                {/* Notice for regular Student when task is in Internal Review */}
                {task.stage === WORKFLOW_STAGES.INTERNAL_REVIEW &&
                  authContext?.isStudentMember &&
                  !authContext?.isTeamLeader && (
                    <div className="it-drawer__info-note">
                      <span>
                        Awaiting Team Leader quality-control signoff. You can
                        still attach deliverables or withdraw back to In Progress.
                      </span>
                      <button
                        type="button"
                        className="it-btn-secondary"
                        onClick={() =>
                          onMoveStage(task.id, WORKFLOW_STAGES.IN_PROGRESS)
                        }
                      >
                        <RotateCcw size={13} />
                        <span>Return to In Progress</span>
                      </button>
                    </div>
                  )}

                {/* 4. Column 4: Ready for Supervisor / Submitted */}
                {task.stage === WORKFLOW_STAGES.READY_FOR_SUPERVISOR && (
                  <div className="it-drawer__col4-controls">
                    {(authContext?.isTeamLeader ||
                      authContext?.isSupervisor) && (
                      <div className="it-drawer__substate-toggle">
                        <span className="it-drawer__substate-label">
                          Supervisor Handoff Status:
                        </span>
                        <button
                          type="button"
                          className={`it-substate-btn ${
                            task.supervisorSubState !==
                            SUPERVISOR_SUB_STATES.SUBMITTED
                              ? 'it-substate-btn--active'
                              : ''
                          }`}
                          onClick={() =>
                            onUpdateSupervisorSubState(
                              task.id,
                              SUPERVISOR_SUB_STATES.READY
                            )
                          }
                        >
                          Ready for Supervisor
                        </button>
                        <button
                          type="button"
                          className={`it-substate-btn ${
                            task.supervisorSubState ===
                            SUPERVISOR_SUB_STATES.SUBMITTED
                              ? 'it-substate-btn--active-submitted'
                              : ''
                          }`}
                          onClick={() =>
                            onUpdateSupervisorSubState(
                              task.id,
                              SUPERVISOR_SUB_STATES.SUBMITTED
                            )
                          }
                        >
                          Submitted to Supervisor
                        </button>
                      </div>
                    )}

                    {/* Official Supervisor Approval Action (Restricted to Supervisor/Engineer/Lead) */}
                    {authContext?.isSupervisor ? (
                      <div className="it-drawer__supervisor-actions">
                        <button
                          type="button"
                          className="it-btn-success"
                          onClick={() =>
                            onSubmitReviewDecision(
                              task.id,
                              'APPROVED',
                              reviewFeedback ||
                                'Officially verified and approved by Supervising Engineer.'
                            )
                          }
                        >
                          <ShieldCheck size={15} />
                          <span>Official Supervisor Approval (Move to Approved / Closed)</span>
                        </button>
                        <button
                          type="button"
                          className="it-btn-warning"
                          onClick={() =>
                            onSubmitReviewDecision(
                              task.id,
                              'REVISION_REQUESTED',
                              reviewFeedback ||
                                'Supervisor requested revisions before final signoff.'
                            )
                          }
                        >
                          <RotateCcw size={14} />
                          <span>Request Revisions</span>
                        </button>
                      </div>
                    ) : (
                      <div className="it-drawer__restriction-banner">
                        <Lock size={14} />
                        <span>
                          Final transition to <strong>Approved / Closed</strong>{' '}
                          is restricted to the Supervising Engineer (
                          {team?.supervisorName || 'Assigned Engineer'}).
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {/* 5. Column 5: Approved / Closed */}
                {task.stage === WORKFLOW_STAGES.APPROVED && (
                  <div className="it-drawer__approved-banner">
                    <ShieldCheck size={16} />
                    <span>
                      Officially approved and closed by Supervising Engineer.
                    </span>
                    {authContext?.isSupervisor && (
                      <button
                        type="button"
                        className="it-btn-secondary"
                        onClick={() =>
                          onMoveStage(
                            task.id,
                            WORKFLOW_STAGES.READY_FOR_SUPERVISOR
                          )
                        }
                      >
                        Reopen Task
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Overview Details Grid */}
          <div className="it-drawer__meta-table">
            <div className="it-drawer__meta-row">
              <span className="it-drawer__meta-key">
                <User size={13} /> Assigned Member
              </span>
              <span className="it-drawer__meta-val">
                <span className="it-drawer__mini-avatar">
                  {task.assignedToInitials || 'ST'}
                </span>
                {task.assignedToName}
              </span>
            </div>

            <div className="it-drawer__meta-row">
              <span className="it-drawer__meta-key">
                <User size={13} /> Created By
              </span>
              <span className="it-drawer__meta-val">
                {task.createdByName || team?.teamLeaderName || 'Team Leader'}
              </span>
            </div>

            <div className="it-drawer__meta-row">
              <span className="it-drawer__meta-key">
                <ShieldCheck size={13} /> Review Status
              </span>
              <span className="it-drawer__meta-val">
                <strong>{task.reviewStatus}</strong>
              </span>
            </div>

            <div className="it-drawer__meta-row">
              <span className="it-drawer__meta-key">
                <Clock size={13} /> Timestamps
              </span>
              <span className="it-drawer__meta-val it-drawer__meta-val--muted">
                Created {formatDateTime(task.createdAt)} · Updated{' '}
                {formatDateTime(task.updatedAt)}
              </span>
            </div>
          </div>

          {/* Progress Notes Section */}
          <div className="it-drawer__section">
            <div className="it-drawer__section-header">
              <h3>Member Progress Notes</h3>
              {canStudentUpdateProgress &&
                progressNotes !== (task.progressNotes || '') && (
                  <button
                    type="button"
                    className="it-btn-primary it-btn-sm"
                    onClick={handleSaveProgressNotes}
                  >
                    <Save size={12} />
                    <span>Save Note</span>
                  </button>
                )}
            </div>
            {canStudentUpdateProgress ? (
              <textarea
                rows={2}
                className="it-form-textarea"
                placeholder="Log implementation progress, blockers, or testing notes..."
                value={progressNotes}
                onChange={(e) => setProgressNotes(e.target.value)}
              />
            ) : (
              <p className="it-drawer__notes-readonly">
                {task.progressNotes || 'No progress notes recorded yet.'}
              </p>
            )}
          </div>

          {/* Deliverables Section */}
          <div className="it-drawer__section">
            <div className="it-drawer__section-header">
              <h3>
                Attached Deliverables ({(task.deliverables || []).length})
              </h3>
              {canStudentUpdateProgress && !showAddDeliverable && (
                <button
                  type="button"
                  className="it-btn-ghost it-btn-sm"
                  onClick={() => setShowAddDeliverable(true)}
                >
                  <Plus size={13} />
                  <span>Attach Deliverable</span>
                </button>
              )}
            </div>

            {showAddDeliverable && (
              <form
                onSubmit={handleAddDeliverableSubmit}
                className="it-drawer__add-deliv-form"
              >
                <div className="it-form-row">
                  <div className="it-form-group" style={{ marginBottom: 8 }}>
                    <label className="it-form-label">Deliverable Name</label>
                    <input
                      type="text"
                      className="it-form-input"
                      placeholder="e.g., Firmware PR #14 or Schematic PDF"
                      value={delivName}
                      onChange={(e) => setDelivName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="it-form-group" style={{ marginBottom: 8 }}>
                    <label className="it-form-label">Type</label>
                    <select
                      className="it-form-select"
                      value={delivType}
                      onChange={(e) => setDelivType(e.target.value)}
                    >
                      <option value="GitHub">GitHub Repository / PR</option>
                      <option value="Figma">Figma Design</option>
                      <option value="Document">Google Doc / Sheet</option>
                      <option value="URL">External Link</option>
                      <option value="File">Uploaded File Reference</option>
                    </select>
                  </div>
                </div>

                {delivType !== 'File' && (
                  <div className="it-form-group" style={{ marginBottom: 8 }}>
                    <label className="it-form-label">Resource URL</label>
                    <input
                      type="url"
                      className="it-form-input"
                      placeholder="https://..."
                      value={delivUrl}
                      onChange={(e) => setDelivUrl(e.target.value)}
                      required
                    />
                  </div>
                )}

                <div className="it-drawer__edit-actions">
                  <button
                    type="button"
                    className="it-btn-secondary it-btn-sm"
                    onClick={() => setShowAddDeliverable(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="it-btn-primary it-btn-sm">
                    <span>Register Deliverable</span>
                  </button>
                </div>
              </form>
            )}

            <div className="it-drawer__deliverables-list">
              {(task.deliverables || []).length > 0 ? (
                task.deliverables.map((deliv) => (
                  <div key={deliv.id} className="it-drawer__deliv-item">
                    <div className="it-drawer__deliv-icon">
                      {deliv.type === 'GitHub' ? (
                        <GitBranch size={15} />
                      ) : deliv.type === 'File' ? (
                        <FileText size={15} />
                      ) : (
                        <Link2 size={15} />
                      )}
                    </div>
                    <div className="it-drawer__deliv-info">
                      <div className="it-drawer__deliv-name">{deliv.name}</div>
                      <div className="it-drawer__deliv-meta">
                        <span className="it-drawer__deliv-type-tag">
                          {deliv.type}
                        </span>
                        <span>by {deliv.uploadedByName}</span>
                        {deliv.storagePath && (
                          <span className="it-drawer__deliv-path">
                            {deliv.storagePath}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="it-drawer__deliv-actions">
                      {deliv.url && (
                        <a
                          href={deliv.url}
                          target="_blank"
                          rel="noreferrer"
                          className="it-drawer__deliv-open"
                          title="Open external link"
                        >
                          <ExternalLink size={14} />
                        </a>
                      )}
                      {canStudentUpdateProgress && (
                        <button
                          type="button"
                          className="it-drawer__deliv-delete"
                          onClick={() => onRemoveDeliverable(task.id, deliv.id)}
                          title="Remove deliverable"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <div className="it-drawer__empty-box">
                  <Paperclip size={16} />
                  <span>No deliverables attached yet.</span>
                </div>
              )}
            </div>
          </div>

          {/* Review History & Feedback Section */}
          <div className="it-drawer__section">
            <div className="it-drawer__section-header">
              <h3>
                Internal & Supervisor Review History (
                {(task.reviews || []).length})
              </h3>
            </div>

            {!authContext?.isReadOnly && (
              <div className="it-drawer__feedback-box">
                <textarea
                  rows={2}
                  className="it-form-textarea"
                  placeholder={
                    authContext?.isSupervisor
                      ? 'Add supervisor review feedback or notes...'
                      : authContext?.isTeamLeader
                        ? 'Add internal review feedback or revision instructions...'
                        : 'Add a comment or question for your Team Leader...'
                  }
                  value={reviewFeedback}
                  onChange={(e) => setReviewFeedback(e.target.value)}
                />
                <div className="it-drawer__feedback-actions">
                  <button
                    type="button"
                    className="it-btn-secondary it-btn-sm"
                    disabled={!reviewFeedback.trim()}
                    onClick={() => {
                      if (!reviewFeedback.trim()) return;
                      onSubmitReviewDecision(
                        task.id,
                        'COMMENT',
                        reviewFeedback
                      );
                      setReviewFeedback('');
                    }}
                  >
                    <MessageSquare size={13} />
                    <span>Post Feedback Comment</span>
                  </button>
                </div>
              </div>
            )}

            <div className="it-drawer__reviews-timeline">
              {(task.reviews || []).length > 0 ? (
                task.reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className={`it-drawer__review-card it-drawer__review-card--${rev.decision?.toLowerCase()}`}
                  >
                    <div className="it-drawer__review-head">
                      <div className="it-drawer__reviewer">
                        <strong>{rev.reviewerName}</strong>
                        <span className="it-drawer__reviewer-role">
                          {rev.reviewerRole ||
                            (rev.reviewType === 'SUPERVISOR'
                              ? 'Supervising Engineer'
                              : 'Team Leader')}
                        </span>
                      </div>
                      <span
                        className={`it-drawer__decision-badge it-decision--${rev.decision?.toLowerCase()}`}
                      >
                        {rev.decision === 'APPROVED'
                          ? rev.reviewType === 'SUPERVISOR'
                            ? 'Supervisor Approved'
                            : 'Leader Approved'
                          : rev.decision === 'REVISION_REQUESTED'
                            ? 'Revision Requested'
                            : 'Comment'}
                      </span>
                    </div>
                    <p className="it-drawer__review-body">{rev.feedback}</p>
                    <span className="it-drawer__review-date">
                      {formatDateTime(rev.reviewedAt)}
                    </span>
                  </div>
                ))
              ) : (
                <div className="it-drawer__empty-box">
                  <MessageSquare size={16} />
                  <span>No review records or feedback comments yet.</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TaskDetailsDrawer;

