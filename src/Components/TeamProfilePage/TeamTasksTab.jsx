import React, { useEffect, useState } from "react"
import {
  CheckCircle,
  Clock,
  StickyNote,
  Upload,
  X,
  Loader2,
  AlertTriangle,
  AlertCircle,
  Calendar,
  ExternalLink,
  MessageSquare,
  Users,
} from "lucide-react"
import { STATUS_CONSTANTS, StatusHelpers, getResubmissionStatusText } from "../../utils/statusConstants"
import { formatCairoDateTime, parseApiDate } from "../../utils/dateTime"
import { isBoard } from "../../utils/roleUtils"
import "./TeamTasksTab.css"

const getStatusIcon = (status) => {
  switch (status) {
    case "Completed":
    case "Completed Late":
    case "Completed Very Late":
      return <CheckCircle size={16} />
    case "Submitted":
    case "Submitted On Time":
    case "Submitted Late":
    case "Submitted Very Late":
      return <Upload size={16} />
    case "Rejected":
      return <X size={16} />
    case "Pending":
      return <Clock size={16} />
    case "Late":
    case "Deadline Passed":
      return <AlertTriangle size={16} />
    default:
      return <AlertCircle size={16} />
  }
}

const isSubmittedForReview = (task) => {
  if (task.isPendingTask) return false
  const statusNum = Number(task.statusId)
  return (
    statusNum === STATUS_CONSTANTS.TASK_SUBMITTED_ON_TIME ||
    statusNum === STATUS_CONSTANTS.TASK_SUBMITTED_LATE ||
    statusNum === STATUS_CONSTANTS.TASK_RESUBMITTED ||
    statusNum === STATUS_CONSTANTS.TASK_RESUBMITTED_LATE
  )
}

const getTaskOrderPriority = (task) => {
  if (isSubmittedForReview(task)) return 0
  const statusNum = Number(task.statusId)
  if (!task.isPendingTask && statusNum === STATUS_CONSTANTS.TASK_REJECTED) return 1
  if (task.isPendingTask || statusNum === STATUS_CONSTANTS.TASK_PENDING) return 2
  if (
    statusNum === STATUS_CONSTANTS.TASK_COMPLETED ||
    statusNum === STATUS_CONSTANTS.TASK_COMPLETED_LATE
  ) {
    return 3
  }
  return 2
}

const TeamTasksTab = ({
  team,
  tasks = [],
  loading = false,
  statusFilter = "all",
  onStatusFilterChange,
  onMarkCompleted,
  onRejectTask,
  user = null,
}) => {
  const [reviewModal, setReviewModal] = useState(null)
  const [feedback, setFeedback] = useState("")
  const [submittingReview, setSubmittingReview] = useState(false)
  const [localStatusFilter, setLocalStatusFilter] = useState("all")

  const activeStatusFilter = onStatusFilterChange ? statusFilter : localStatusFilter
  const handleFilterChange = onStatusFilterChange || setLocalStatusFilter

  useEffect(() => {
    if (!reviewModal) return undefined
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !submittingReview) {
        setReviewModal(null)
        setFeedback("")
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [reviewModal, submittingReview])

  const formatCairoDate = (dateString) => {
    return dateString ? formatCairoDateTime(dateString) : "No date"
  }

  const filteredTasks = tasks.filter((task) => {
    if (!activeStatusFilter || activeStatusFilter === "all") return true
    if (activeStatusFilter === "pending") {
      return Number(task.statusId) === STATUS_CONSTANTS.TASK_PENDING || task.isPendingTask
    }
    if (task.isPendingTask) {
      return false
    }
    if (activeStatusFilter === "submitted") {
      return isSubmittedForReview(task)
    }
    if (activeStatusFilter === "rejected") {
      return Number(task.statusId) === STATUS_CONSTANTS.TASK_REJECTED
    }
    if (activeStatusFilter === "completed") {
      return (
        Number(task.statusId) === STATUS_CONSTANTS.TASK_COMPLETED ||
        Number(task.statusId) === STATUS_CONSTANTS.TASK_COMPLETED_LATE
      )
    }
    return true
  })

  const sortedTasks = [...filteredTasks].sort((a, b) => {
    const priorityDiff = getTaskOrderPriority(a) - getTaskOrderPriority(b)
    if (priorityDiff !== 0) return priorityDiff
    if (isSubmittedForReview(a) && isSubmittedForReview(b)) {
      const aTime = parseApiDate(a.submittedDate)?.getTime() || 0
      const bTime = parseApiDate(b.submittedDate)?.getTime() || 0
      if (bTime !== aTime) return bTime - aTime
    }
    return 0
  })

  const openReviewModal = (task, mode) => {
    setFeedback("")
    setReviewModal({ task, mode })
  }

  const closeReviewModal = () => {
    if (submittingReview) return
    setReviewModal(null)
    setFeedback("")
  }

  const handleConfirmReview = async () => {
    if (!reviewModal || submittingReview) return
    const { task, mode } = reviewModal
    const trimmedFeedback = String(feedback || "").trim()

    if (mode === "reject" && !trimmedFeedback) {
      return
    }

    setSubmittingReview(true)
    try {
      const ok =
        mode === "reject"
          ? await onRejectTask?.(task.submissionId, trimmedFeedback)
          : await onMarkCompleted?.(task.submissionId, trimmedFeedback)

      if (ok !== false) {
        setFeedback("")
        setReviewModal(null)
      }
    } finally {
      setSubmittingReview(false)
    }
  }

  const readOnly = isBoard(user)
  const isRejectModal = reviewModal?.mode === "reject"
  const trimmedModalFeedback = String(feedback || "").trim()
  const isConfirmDisabled =
    submittingReview || (isRejectModal && trimmedModalFeedback.length === 0)

  return (
    <div className="team-tasks-tab">
      <div className="filters-row tt-filters-row">
        <select
          value={activeStatusFilter}
          onChange={(e) => handleFilterChange(e.target.value)}
          className="filter-select"
          aria-label="Filter team tasks by status"
        >
          <option value="all">All Status</option>
          <option value="pending">Pending</option>
          <option value="submitted">Submitted</option>
          <option value="rejected">Rejected</option>
          <option value="completed">Completed</option>
        </select>
      </div>

      <div className="tt-list">
        {loading ? (
          <div className="loading-container">
            <Loader2 size={24} className="animate-spin" />
            <p>Loading...</p>
          </div>
        ) : sortedTasks.length === 0 ? (
          <div className="no-results tt-empty">
            <Calendar size={24} style={{ opacity: 0.5 }} />
            <span>No tasks found for this team.</span>
          </div>
        ) : (
          sortedTasks.map((task) => {
            const statusText = StatusHelpers.getStatusText(
              task.statusId,
              task.taskDeadline,
              task.isPendingTask,
              task.isLate,
              task.submittedDate
            )
            const statusColor = StatusHelpers.getStatusColor(
              task.statusId,
              task.taskDeadline,
              task.isPendingTask,
              task.isLate
            )
            const statusNum = Number(task.statusId)
            const isRejected = statusNum === STATUS_CONSTANTS.TASK_REJECTED
            const isCompleted =
              statusNum === STATUS_CONSTANTS.TASK_COMPLETED ||
              statusNum === STATUS_CONSTANTS.TASK_COMPLETED_LATE
            const canApprove = Boolean(onMarkCompleted) && !isCompleted
            const canReject = Boolean(onRejectTask) && !isRejected && !isCompleted
            const teamDisplayName =
              team?.projectName ||
              team?.teamName ||
              task.teamName ||
              (task.teamId ? `Team #${task.teamId}` : "N/A")

            return (
              <div
                key={task.id}
                className="tt-card"
              >
                <div className="tt-card-inner">
                  <div className="tt-card-header">
                    <h3 className="tt-title-btn">
                      {task.taskName || `Task #${task.id ?? "N/A"}`}
                    </h3>
                    <div className="tt-badges">
                      <span
                        className="tt-status-badge"
                        style={{
                          backgroundColor: `${statusColor}20`,
                          color: statusColor,
                        }}
                      >
                        {getStatusIcon(statusText)}
                        {statusText}
                      </span>
                      {task.isResubmitted && (
                        <span
                          className="tt-resubmit-badge"
                          style={{
                            backgroundColor: task.isResubmittedLate ? "#fee2e2" : "#dbeafe",
                            color: task.isResubmittedLate ? "#b91c1c" : "#1d4ed8",
                          }}
                        >
                          {getResubmissionStatusText(task.resubmissionStatusId)}
                        </span>
                      )}
                    </div>
                  </div>

                  {task.taskDescription && <p className="tt-desc">{task.taskDescription}</p>}

                  <div className="tt-meta-row">
                    <div className="tt-meta-pill is-team">
                      <Users size={13} className="tt-meta-icon" />
                      <span className="tt-meta-val">{teamDisplayName}</span>
                    </div>
                    {task.taskDeadline && (
                      <div className="tt-meta-pill">
                        <Calendar size={13} className="tt-meta-icon" />
                        <span className="tt-meta-label">Deadline</span>
                        <span className="tt-meta-val">{formatCairoDate(task.taskDeadline)}</span>
                      </div>
                    )}
                    {task.submittedDate && (
                      <div className="tt-meta-pill">
                        <Clock size={13} className="tt-meta-icon" />
                        <span className="tt-meta-label">Submitted</span>
                        <span className="tt-meta-val">{formatCairoDate(task.submittedDate)}</span>
                      </div>
                    )}
                  </div>

                  {task.submissionId && (
                    <div className="tt-submission-box">
                      <div className="tt-submission-bar">
                        {task.glink ? (
                          <a
                            href={task.glink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="tt-view-submission-btn"
                          >
                            <ExternalLink size={15} />
                            <span>View Submission</span>
                          </a>
                        ) : (
                          <span className="tt-no-link">No submission link attached</span>
                        )}

                        {!readOnly && (canApprove || canReject) && (
                          <div className="tt-review-actions">
                            {canApprove && (
                              <button
                                type="button"
                                className="tt-btn-approve"
                                onClick={() => openReviewModal(task, "complete")}
                              >
                                <CheckCircle size={15} />
                                <span>Mark Completed</span>
                              </button>
                            )}
                            {canReject && (
                              <button
                                type="button"
                                className="tt-btn-reject"
                                onClick={() => openReviewModal(task, "reject")}
                              >
                                <X size={15} />
                                <span>Reject</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {(task.note || task.feedback) && (
                        <div className="tt-submission-details">
                          {task.note && (
                            <div className="tt-note-card">
                              <StickyNote size={15} className="tt-detail-icon" />
                              <div className="tt-detail-body">
                                <span className="tt-detail-label">Student Note:</span>
                                <span className="tt-detail-text">{task.note}</span>
                              </div>
                            </div>
                          )}
                          {task.feedback && (
                            <div
                              className={`tt-feedback-card${
                                isRejected ? " is-rejected" : isCompleted ? " is-completed" : ""
                              }`}
                            >
                              <MessageSquare size={15} className="tt-detail-icon" />
                              <div className="tt-detail-body">
                                <span className="tt-detail-label">Feedback:</span>
                                <span className="tt-detail-text">{task.feedback}</span>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )
          })
        )}
      </div>

      {reviewModal && (
        <div
          className="tt-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tt-review-modal-title"
          onClick={closeReviewModal}
        >
          <div className="tt-modal" onClick={(e) => e.stopPropagation()}>
            <div className={`tt-modal-header ${isRejectModal ? "is-reject" : "is-complete"}`}>
              <div className="tt-modal-title-wrap">
                {isRejectModal ? <X size={20} /> : <CheckCircle size={20} />}
                <h2 id="tt-review-modal-title" className="tt-modal-title">
                  {isRejectModal ? "Reject Submission" : "Mark Task as Completed"}
                </h2>
              </div>
              <button
                type="button"
                className="tt-modal-close"
                onClick={closeReviewModal}
                disabled={submittingReview}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            <div className="tt-modal-body">
              <div className="tt-modal-summary">
                <div className="tt-modal-summary-row">
                  <span className="tt-modal-summary-label">Task:</span>
                  <span>{reviewModal.task.taskName}</span>
                </div>
                <div className="tt-modal-summary-row">
                  <span className="tt-modal-summary-label">Team:</span>
                  <span>
                    {team?.teamName ? `${team.teamName} (#${reviewModal.task.teamId})` : `#${reviewModal.task.teamId}`}
                  </span>
                </div>
              </div>

              <div>
                <label htmlFor="tt-review-feedback" className="tt-field-label">
                  <span>{isRejectModal ? "Feedback *" : "Feedback"}</span>
                  <span className={isRejectModal ? "tt-req-tag" : "tt-opt-tag"}>
                    {isRejectModal ? "Required" : "Optional"}
                  </span>
                </label>
                <textarea
                  id="tt-review-feedback"
                  className={`tt-textarea${isRejectModal ? " is-reject" : ""}`}
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  placeholder={
                    isRejectModal
                      ? "Explain clearly what the team needs to fix before resubmitting..."
                      : "Optional praise or review notes for the team..."
                  }
                  disabled={submittingReview}
                  autoFocus
                />
                {isRejectModal ? (
                  <p className={`tt-field-hint${trimmedModalFeedback.length === 0 ? " is-error" : ""}`}>
                    Students will see this feedback and will be able to resubmit the task.
                  </p>
                ) : (
                  <p className="tt-field-hint">
                    Leave blank to approve without extra notes, or add brief feedback for the team.
                  </p>
                )}
              </div>
            </div>

            <div className="tt-modal-footer">
              <button
                type="button"
                className="tt-modal-cancel"
                onClick={closeReviewModal}
                disabled={submittingReview}
              >
                Cancel
              </button>
              <button
                type="button"
                className={`tt-modal-confirm ${isRejectModal ? "is-reject" : "is-complete"}`}
                onClick={handleConfirmReview}
                disabled={isConfirmDisabled}
              >
                {submittingReview ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : isRejectModal ? (
                  <X size={15} />
                ) : (
                  <CheckCircle size={15} />
                )}
                <span>
                  {submittingReview
                    ? "Submitting..."
                    : isRejectModal
                      ? "Confirm Rejection"
                      : "Mark Completed"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default TeamTasksTab
