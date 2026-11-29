import React, { useMemo } from "react"
import { FileText, Loader2 } from "lucide-react"
import { StatusHelpers } from "../../utils/statusConstants"
import { formatCairoDateOnly, parseApiDate } from "../../utils/dateTime"
import { getTaskAssignmentType } from "../../utils/taskFiltering"
import "./TeamProgressTab.css"

const TASKS_PER_ROW = 8

const STATUS_META = {
  "completed-on-time": "Completed",
  "completed-late": "Completed Late",
  "completed-very-late": "Completed Very Late",
  submitted: "Submitted",
  "submitted-late": "Submitted Late",
  "submitted-very-late": "Submitted Very Late",
  rejected: "Rejected",
  "deadline-passed": "Deadline Passed",
  pending: "Pending",
  "not-completed-yet": "Not Completed Yet",
}

const LEGEND_ITEMS = [
  { key: "completed-on-time", label: "Completed (On Time)" },
  { key: "completed-late", label: "Completed Late" },
  { key: "completed-very-late", label: "Completed Very Late (3+ days)" },
  { key: "submitted", label: "Submitted" },
  { key: "submitted-late", label: "Submitted Late" },
  { key: "submitted-very-late", label: "Submitted Very Late (3+ days)" },
  { key: "deadline-passed", label: "Deadline Passed" },
  { key: "pending", label: "Pending" },
  { key: "rejected", label: "Rejected" },
]

const getTimeRemaining = (deadlineString, nowMs) => {
  if (!deadlineString) return null
  const utcDate = parseApiDate(deadlineString)
  if (!utcDate) return null
  const diff = utcDate.getTime() - nowMs
  if (diff <= 0) return null

  const days = Math.floor(diff / (1000 * 60 * 60 * 24))
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))

  if (days > 0) return `${days} day${days > 1 ? "s" : ""} remaining`
  if (hours > 0) return `${hours} hour${hours > 1 ? "s" : ""} remaining`
  if (minutes > 0) return `${minutes} minute${minutes > 1 ? "s" : ""} remaining`
  return "Less than 1 minute remaining"
}

const getProgressStatusKey = (task, nowMs) => {
  if (task.isPendingTask) {
    const deadlineDate = task.taskDeadline ? parseApiDate(task.taskDeadline) : null
    const deadlinePassed =
      Boolean(task.isLate) || (deadlineDate != null && nowMs > deadlineDate.getTime())
    return deadlinePassed ? "deadline-passed" : "pending"
  }

  let isVeryLate = false
  if (task.taskDeadline && task.submittedDate) {
    const deadlineDate = parseApiDate(task.taskDeadline)
    const submissionDate = parseApiDate(task.submittedDate)
    if (deadlineDate && submissionDate) {
      const daysLate = Math.ceil((submissionDate - deadlineDate) / (1000 * 60 * 60 * 24))
      isVeryLate = daysLate > 3
    }
  }

  const label = StatusHelpers.getStatusText(
    task.statusId,
    task.taskDeadline,
    false,
    Boolean(task.isLate),
    task.submittedDate
  )

  switch (label) {
    case "Completed":
      return task.isLate
        ? isVeryLate
          ? "completed-very-late"
          : "completed-late"
        : "completed-on-time"
    case "Completed Late":
      return isVeryLate ? "completed-very-late" : "completed-late"
    case "Completed Very Late":
      return "completed-very-late"
    case "Submitted On Time":
    case "Submitted":
    case "Resubmitted":
      return "submitted"
    case "Submitted Late":
    case "Resubmitted Late":
      return isVeryLate ? "submitted-very-late" : "submitted-late"
    case "Submitted Very Late":
      return "submitted-very-late"
    case "Rejected":
      return "rejected"
    default:
      return "pending"
  }
}

const TeamProgressTab = ({ team, tasks = [], loading = false }) => {
  const {
    taskEntries,
    chunks,
    total,
    completedCount,
    submittedCount,
    rejectedCount,
    missingCount,
    doneCount,
    pct,
    progressColor,
  } = useMemo(() => {
    const nowMs = Date.now()
    const entries = tasks.map((task) => {
      const statusKey = getProgressStatusKey(task, nowMs)
      return {
        task,
        statusKey,
        statusLabel: STATUS_META[statusKey] || "Unknown Status",
        timeRemaining: task.isPendingTask ? getTimeRemaining(task.taskDeadline, nowMs) : null,
      }
    })

    const groupedChunks = []
    for (let i = 0; i < entries.length; i += TASKS_PER_ROW) {
      groupedChunks.push(entries.slice(i, i + TASKS_PER_ROW))
    }

    const completed = entries.filter((e) => e.statusKey.startsWith("completed-")).length
    const submitted = entries.filter(
      (e) => e.statusKey === "submitted" || e.statusKey.startsWith("submitted-")
    ).length
    const rejected = entries.filter((e) => e.statusKey === "rejected").length
    const missing = entries.filter((e) => e.statusKey === "deadline-passed").length
    const totalTasks = entries.length
    const done = completed + submitted
    const percent = totalTasks > 0 ? Math.round((done / totalTasks) * 100) : 0
    const barColor =
      percent === 100 ? "#10b981" : percent >= 60 ? "#3b82f6" : percent >= 30 ? "#f59e0b" : "#e53e3e"

    return {
      taskEntries: entries,
      chunks: groupedChunks,
      total: totalTasks,
      completedCount: completed,
      submittedCount: submitted,
      rejectedCount: rejected,
      missingCount: missing,
      doneCount: done,
      pct: percent,
      progressColor: barColor,
    }
  }, [tasks])

  if (loading) {
    return (
      <div className="tp-loading">
        <Loader2 size={24} className="animate-spin" />
        <span>Loading team progress...</span>
      </div>
    )
  }

  return (
    <div className="tp-container">
      <div className="tp-summary-card">
        <div className="tp-summary-top">
          <div>
            <h3 className="tp-summary-heading">
              Task Status Grid{team?.teamName ? ` — ${team.teamName}` : ""}
            </h3>
            <p className="tp-summary-sub">
              {doneCount} of {total} tasks submitted or completed
            </p>
          </div>
          <span className="tp-pct-pill" style={{ color: progressColor }}>
            {pct}% Complete
          </span>
        </div>

        <div className="tp-progress-track">
          <div
            className="tp-progress-fill"
            style={{ width: `${pct}%`, background: progressColor }}
          />
        </div>

        <div className="tp-stats-pills">
          <span className="tp-stat-chip is-green">{completedCount} Completed</span>
          <span className="tp-stat-chip is-blue">{submittedCount} Awaiting Review</span>
          <span className="tp-stat-chip">{rejectedCount} Rejected</span>
          <span className={`tp-stat-chip${missingCount > 0 ? " is-red" : ""}`}>
            {missingCount} Deadline Passed
          </span>
        </div>

        <div className="tp-legend">
          {LEGEND_ITEMS.map((item) => (
            <div key={item.key} className="tp-legend-item">
              <span className={`tp-legend-swatch ${item.key}`} aria-hidden="true" />
              <span>{item.label}</span>
            </div>
          ))}
        </div>
      </div>

      {taskEntries.length === 0 ? (
        <div className="tp-empty-card">
          <FileText size={40} style={{ color: "#94a3b8" }} />
          <h3>No tasks for this team</h3>
          <p>There are currently no tasks assigned to this team.</p>
        </div>
      ) : (
        <div className="tp-grid-card">
          <div className="tp-grid-scroll">
            {chunks.map((chunk, chunkIndex) => {
              const emptySlots = Math.max(0, TASKS_PER_ROW - chunk.length)
              return (
                <div key={chunkIndex} className="tp-grid-section">
                  <div className="tp-grid-row tp-header-row">
                    {chunk.map(({ task, timeRemaining }) => (
                      <div key={task.id} className="tp-grid-cell">
                        <div className="tp-task-name">{task.taskName}</div>
                        <div className="tp-task-type">{getTaskAssignmentType(task)}</div>
                        <div className="tp-task-deadline">
                          <span>
                            {task.taskDeadline ? formatCairoDateOnly(task.taskDeadline) : "No deadline"}
                          </span>
                          {task.isPendingTask &&
                            (timeRemaining ? (
                              <span className="tp-time-remaining">{timeRemaining}</span>
                            ) : (
                              task.taskDeadline && (
                                <span className="tp-deadline-warning">Deadline Passed</span>
                              )
                            ))}
                        </div>
                      </div>
                    ))}
                    {Array.from({ length: emptySlots }, (_, idx) => (
                      <div key={`empty-h-${idx}`} className="tp-grid-cell tp-empty-cell" />
                    ))}
                  </div>

                  <div className="tp-grid-row">
                    {chunk.map(({ task, statusKey, statusLabel }) => (
                      <div key={task.id} className="tp-grid-cell tp-status-cell">
                        <div className={`tp-status-box ${statusKey}`} title={statusLabel}>
                          {statusLabel}
                        </div>
                      </div>
                    ))}
                    {Array.from({ length: emptySlots }, (_, idx) => (
                      <div key={`empty-s-${idx}`} className="tp-grid-cell tp-status-cell tp-empty-cell">
                        <div className="tp-empty-placeholder" />
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

export default TeamProgressTab
