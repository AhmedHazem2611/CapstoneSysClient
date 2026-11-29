import React, { useCallback, useEffect, useMemo, useState } from "react"
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  FileWarning,
  ListChecks,
  Plus,
  Users,
} from "lucide-react"
import { axiosInstance } from "../../utils/authService"
import { formatCairoDateTime, parseApiDate } from "../../utils/dateTime"
import { isEngineer } from "../../utils/roleUtils"
import { STATUS_CONSTANTS, StatusHelpers } from "../../utils/statusConstants"
import { filterTasksForTeam } from "../../utils/taskFiltering"
import { getEffectiveTaskStatusId } from "../../utils/taskStatus"
import "./EngineerDashboard.css"

const sameId = (left, right) => left != null && right != null && String(left) === String(right)

const toArray = (raw) => {
  if (Array.isArray(raw)) return raw
  if (raw && typeof raw === "object") {
    const candidate = raw.$values || raw.data || raw.teams || raw.results || raw.items
    if (Array.isArray(candidate)) return candidate
    const keys = Object.keys(raw)
    if (keys.length > 0 && keys.every((k) => !Number.isNaN(Number(k)))) {
      return Object.values(raw)
    }
  }
  return []
}

const isSubmittedUnreviewedStatus = (statusId) => {
  const num = Number(statusId)
  return (
    num === STATUS_CONSTANTS.TASK_SUBMITTED_ON_TIME ||
    num === STATUS_CONSTANTS.TASK_SUBMITTED_LATE ||
    num === STATUS_CONSTANTS.TASK_RESUBMITTED ||
    num === STATUS_CONSTANTS.TASK_RESUBMITTED_LATE
  )
}

const formatRelativeDeadline = (deadlineDate, nowMs) => {
  const diffMs = deadlineDate.getTime() - nowMs
  const hours = Math.max(1, Math.round(diffMs / (1000 * 60 * 60)))
  if (hours < 24) return `${hours}h left`
  const days = Math.round(hours / 24)
  return days === 1 ? "1 day left" : `${days} days left`
}

const EngineerDashboard = ({ user = null, currentUserId = null, setCurrentPage }) => {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [teams, setTeams] = useState([])
  const [tasks, setTasks] = useState([])
  const [submissions, setSubmissions] = useState([])
  const [reports, setReports] = useState([])
  const [capstoneLeadIds, setCapstoneLeadIds] = useState([])

  const resolvedUserId =
    currentUserId ?? user?.id ?? user?.Id ?? user?.accountId ?? user?.AccountId ?? null
  const isEngineerUser = isEngineer(user)

  const fetchDashboardData = useCallback(
    async () => {
      setLoading(true)
      setError("")

      try {
        const teamsPath =
          isEngineerUser && resolvedUserId ? `/Teams/ByEngineer/${resolvedUserId}` : "/Teams"

        const [
          teamsRes,
          submissionsRes,
          tasksRes,
          membersRes,
          reportsRes,
          classesRes,
          leadsRes,
        ] = await Promise.all([
          axiosInstance.get(teamsPath),
          axiosInstance.get("/TaskSubmissions"),
          axiosInstance.get("/AccountTask"),
          axiosInstance.get("/TeamMembers"),
          axiosInstance.get("/Reports"),
          axiosInstance.get("/Class"),
          axiosInstance.get("/Account/ByRoleName/CapstoneLead").catch(() => ({ data: [] })),
        ])

        const normalizedClasses = toArray(classesRes.data).map((c) => ({
          id: c.id ?? c.Id,
          className: c.className ?? c.ClassName ?? "",
          gradeId: c.gradeId ?? c.GradeId ?? null,
          gradeName: c.gradeName ?? c.GradeName ?? "",
        }))
        const classById = new Map(normalizedClasses.map((c) => [String(c.id), c]))

        const normalizedMembers = toArray(membersRes.data).map((tm) => ({
          teamId: tm.teamId ?? tm.TeamId,
          accountId: tm.teamMemberAccountId ?? tm.TeamMemberAccountId,
          fullName: tm.memberName ?? tm.MemberName ?? "Member",
          email: tm.memberEmail ?? tm.MemberEmail ?? "",
          role: tm.teamMemberDescription ?? tm.TeamMemberDescription ?? "Team Member",
        }))

        const normalizedTeams = toArray(teamsRes.data).map((t) => {
          const teamId = t.teamId ?? t.id ?? t.Id
          const classId = t.classId ?? t.ClassId ?? null
          const classInfo = classId != null ? classById.get(String(classId)) : null
          return {
            id: teamId,
            teamName: t.teamName ?? t.TeamName ?? `Team ${teamId}`,
            projectName: t.projectName ?? t.ProjectName ?? null,
            classId,
            className: t.className ?? t.ClassName ?? classInfo?.className ?? "",
            gradeId: t.gradeId ?? t.GradeId ?? classInfo?.gradeId ?? null,
            gradeName: t.gradeName ?? t.GradeName ?? classInfo?.gradeName ?? "",
            teamLeaderAccountId: t.teamLeaderAccountId ?? t.TeamLeaderAccountId ?? null,
            teamMembers: normalizedMembers
              .filter((m) => sameId(m.teamId, teamId))
              .map((m) => ({
                id: m.accountId,
                fullName: m.fullName,
                email: m.email,
                role: m.role,
              })),
          }
        })

        const normalizedTasks = toArray(tasksRes.data).map((t) => ({
          id: t.id ?? t.Id,
          taskName: t.taskName ?? t.TaskName ?? `Task #${t.id ?? t.Id}`,
          taskDescription: t.taskDescription ?? t.TaskDescription ?? "",
          gradeId: t.gradeId ?? t.GradeId ?? null,
          classId: t.classId ?? t.ClassId ?? null,
          teamId: t.teamId ?? t.TeamId ?? null,
          assignedToId: t.assignedToId ?? t.AssignedToId ?? null,
          adminAccountId: t.adminAccountId ?? t.AdminAccountId ?? null,
          statusId: t.statusId ?? t.StatusId ?? STATUS_CONSTANTS.TASK_PENDING,
          taskDeadline: t.taskDeadline ?? t.TaskDeadline ?? null,
          isLate: Boolean(t.isLate ?? t.IsLate),
        }))

        const normalizedSubmissions = toArray(submissionsRes.data).map((s) => ({
          id: s.taskSubmissionId ?? s.TaskSubmissionId ?? s.id,
          taskId: s.taskId ?? s.TaskId ?? null,
          teamId: s.teamId ?? s.TeamId ?? null,
          teamLeaderId: s.teamLeaderId ?? s.TeamLeaderId ?? null,
          statusId: s.statusId ?? s.StatusId,
          resubmissionStatusId: s.resubmissionStatusId ?? s.ResubmissionStatusId ?? null,
          submittedDate: s.updatedAt ?? s.UpdatedAt ?? s.createdAt ?? s.CreatedAt ?? null,
          isLate: Boolean(s.isLate ?? s.IsLate),
        }))

        const normalizedReports = toArray(reportsRes.data).map((r) => ({
          id: r.id ?? r.Id,
          title: r.title ?? r.Title ?? `Report #${r.id ?? r.Id}`,
          message: r.reportMessage ?? r.ReportMessage ?? "",
          submitterAccountId: r.submitterAccountId ?? r.SubmitterAccountId ?? null,
          authorName:
            r.submitterAccount?.fullNameEn ??
            r.submitterAccount?.fullNameAr ??
            "Student",
          submittedDate:
            r.submissionDate ?? r.SubmissionDate ?? r.createdAt ?? r.CreatedAt ?? null,
          statusId: r.statusId ?? r.StatusId ?? STATUS_CONSTANTS.REPORT_SUBMITTED,
        }))

        const leadIds = toArray(leadsRes.data)
          .map((u) => u.id ?? u.Id ?? u.accountId ?? u.AccountId)
          .filter((id) => id != null)
          .map(Number)

        setTeams(normalizedTeams)
        setTasks(normalizedTasks)
        setSubmissions(normalizedSubmissions)
        setReports(normalizedReports)
        setCapstoneLeadIds(leadIds)
      } catch (err) {
        setError(err?.response?.data?.message || "Failed to load engineer dashboard data.")
      } finally {
        setLoading(false)
      }
    },
    [isEngineerUser, resolvedUserId]
  )

  useEffect(() => {
    fetchDashboardData()
  }, [fetchDashboardData])

  const {
    orderedTeams,
    pendingReviews,
    unreviewedReports,
    teamsHealth,
    upcomingDeadlines,
    teamsWithMissing,
    totalMissing,
    myPendingAssignedTasks,
    classNamesLabel,
  } = useMemo(() => {
    const nowMs = Date.now()
    const teamByMemberAccountId = new Map()
    teams.forEach((team) => {
      if (team.teamLeaderAccountId != null) {
        teamByMemberAccountId.set(String(team.teamLeaderAccountId), team)
      }
      team.teamMembers.forEach((m) => {
        if (m.id != null) {
          teamByMemberAccountId.set(String(m.id), team)
        }
      })
    })

    const unreviewedReportsAll = reports
      .filter((r) => {
        if (Number(r.statusId) === STATUS_CONSTANTS.REPORT_CONFIRMED) return false
        return teamByMemberAccountId.has(String(r.submitterAccountId))
      })
      .map((r) => {
        const team = teamByMemberAccountId.get(String(r.submitterAccountId))
        return {
          ...r,
          teamId: team?.id,
          teamName: team?.projectName || team?.teamName || "Team",
        }
      })
      .sort((a, b) => {
        const da = parseApiDate(a.submittedDate)?.getTime() || 0
        const db = parseApiDate(b.submittedDate)?.getTime() || 0
        return db - da
      })

    const pendingReportCountByTeam = new Map()
    unreviewedReportsAll.forEach((r) => {
      const key = String(r.teamId)
      pendingReportCountByTeam.set(key, (pendingReportCountByTeam.get(key) || 0) + 1)
    })

    const computedReviews = []
    const computedHealth = teams.map((team) => {
      const scopedTasks = filterTasksForTeam(tasks, team)
      let completed = 0
      let submitted = 0
      let rejected = 0
      let missing = 0

      scopedTasks.forEach((task) => {
        const submission = submissions.find(
          (s) => sameId(s.taskId, task.id) && sameId(s.teamId, team.id)
        )
        const effectiveStatusId = getEffectiveTaskStatusId(task, submission)
        const statusNum = Number(effectiveStatusId)

        if (!submission) {
          if (task.taskDeadline) {
            const deadline = parseApiDate(task.taskDeadline)
            if (deadline && nowMs > deadline.getTime()) {
              missing += 1
            }
          }
          return
        }

        if (
          statusNum === STATUS_CONSTANTS.TASK_COMPLETED ||
          statusNum === STATUS_CONSTANTS.TASK_COMPLETED_LATE
        ) {
          completed += 1
        } else if (isSubmittedUnreviewedStatus(statusNum)) {
          submitted += 1
          computedReviews.push({
            submissionId: submission.id,
            taskId: task.id,
            taskName: task.taskName,
            taskDeadline: task.taskDeadline,
            teamId: team.id,
            teamName: team.projectName || team.teamName,
            className: team.className,
            statusId: statusNum,
            statusText: StatusHelpers.getStatusText(
              statusNum,
              task.taskDeadline,
              false,
              submission.isLate,
              submission.submittedDate
            ),
            submittedDate: submission.submittedDate,
          })
        } else if (statusNum === STATUS_CONSTANTS.TASK_REJECTED) {
          rejected += 1
        }
      })

      return {
        team,
        displayName: team.projectName || team.teamName,
        completed,
        submitted,
        rejected,
        missing,
        pendingReports: pendingReportCountByTeam.get(String(team.id)) || 0,
      }
    })

    computedReviews.sort((a, b) => {
      const da = parseApiDate(a.submittedDate)?.getTime() || 0
      const db = parseApiDate(b.submittedDate)?.getTime() || 0
      return db - da
    })

    const sortedOrderedTeams = [...computedHealth]
      .sort((a, b) => {
        if ((b.submitted > 0) !== (a.submitted > 0)) {
          return b.submitted > 0 ? 1 : -1
        }
        return b.submitted - a.submitted
      })
      .map((item) => ({
        id: item.team.id,
        teamName: item.displayName || `Team ${item.team.id}`,
      }))

    const sortedHealth = [...computedHealth].sort((a, b) => {
      if ((b.submitted > 0) !== (a.submitted > 0)) {
        return b.submitted > 0 ? 1 : -1
      }
      if (b.submitted !== a.submitted) return b.submitted - a.submitted
      if (b.missing !== a.missing) return b.missing - a.missing
      if (b.rejected !== a.rejected) return b.rejected - a.rejected
      return 0
    })

    const upcoming = tasks
      .map((task) => {
        const deadline = parseApiDate(task.taskDeadline)
        if (!deadline || deadline.getTime() <= nowMs) return null
        const matchingTeams = teams.filter((team) => filterTasksForTeam([task], team).length > 0)
        if (matchingTeams.length === 0) return null
        const submittedCount = matchingTeams.filter((team) =>
          submissions.some((s) => sameId(s.taskId, task.id) && sameId(s.teamId, team.id))
        ).length
        return {
          id: task.id,
          taskName: task.taskName,
          deadline,
          deadlineLabel: formatCairoDateTime(task.taskDeadline),
          relativeLabel: formatRelativeDeadline(deadline, nowMs),
          submittedCount,
          totalTeams: matchingTeams.length,
        }
      })
      .filter(Boolean)
      .sort((a, b) => a.deadline.getTime() - b.deadline.getTime())
      .slice(0, 4)

    let pendingAssigned = 0
    if (isEngineerUser && resolvedUserId != null) {
      const myAssigned = tasks.filter((t) => {
        if (t.assignedToId != null && sameId(t.assignedToId, resolvedUserId)) return true
        const isGeneric = t.assignedToId == null && t.gradeId == null && t.teamId == null
        return isGeneric && capstoneLeadIds.includes(Number(t.adminAccountId))
      })
      pendingAssigned = myAssigned.filter((t) => {
        const sub = submissions.find(
          (s) => sameId(s.taskId, t.id) && sameId(s.teamLeaderId, resolvedUserId)
        )
        const st = Number(sub?.statusId ?? t.statusId)
        return (
          !sub &&
          st !== STATUS_CONSTANTS.TASK_COMPLETED &&
          st !== STATUS_CONSTANTS.TASK_COMPLETED_LATE
        )
      }).length
    }

    const classesList = Array.from(
      new Set(teams.map((t) => t.className).filter(Boolean))
    )

    return {
      orderedTeams: sortedOrderedTeams,
      pendingReviews: computedReviews,
      unreviewedReports: unreviewedReportsAll,
      teamsHealth: sortedHealth,
      upcomingDeadlines: upcoming,
      teamsWithMissing: computedHealth.filter((item) => item.missing > 0).length,
      totalMissing: computedHealth.reduce((acc, item) => acc + item.missing, 0),
      myPendingAssignedTasks: pendingAssigned,
      classNamesLabel: classesList.length > 0 ? classesList.join(", ") : "Assigned Classes",
    }
  }, [teams, tasks, submissions, reports, capstoneLeadIds, isEngineerUser, resolvedUserId])

  const openTeamTab = (teamId, tab) => {
    if (!setCurrentPage || teamId == null) return
    setCurrentPage("team-profile", teamId, { tab, orderedTeams })
  }

  return (
    <div className="eng-dashboard">
      <div className="eng-topbar">
        <div>
          <h2 className="eng-heading">Class Workspace</h2>
          <p className="eng-subheading">
            {teams.length} {teams.length === 1 ? "Team" : "Teams"} • {classNamesLabel}
          </p>
        </div>

        <div className="eng-topbar-actions">
          <button
            type="button"
            className="eng-btn eng-btn-secondary"
            onClick={() => setCurrentPage?.("view-tasks")}
          >
            <Users size={15} />
            <span>Teams Overview</span>
          </button>
          <button
            type="button"
            className="eng-btn eng-btn-primary"
            onClick={() => setCurrentPage?.("admin-tasks")}
          >
            <Plus size={15} />
            <span>Add Task</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="eng-error-banner" role="alert">
          <AlertTriangle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* 4 Priority KPI Cards */}
      <div className="eng-kpi-grid">
        <button
          type="button"
          className={`eng-kpi-card${pendingReviews.length > 0 ? " is-alert" : ""}`}
          onClick={() => setCurrentPage?.("view-tasks")}
        >
          <div className="eng-kpi-icon">
            <ClipboardCheck size={20} />
          </div>
          <div className="eng-kpi-body">
            <span className="eng-kpi-label">Pending Task Reviews</span>
            <span className="eng-kpi-value">{loading ? "—" : pendingReviews.length}</span>
            <span className="eng-kpi-hint">
              {pendingReviews.length > 0 ? "Submissions waiting for review" : "All caught up"}
            </span>
          </div>
        </button>

        <button
          type="button"
          className={`eng-kpi-card${unreviewedReports.length > 0 ? " is-alert" : ""}`}
          onClick={() => setCurrentPage?.("user-reports")}
        >
          <div className="eng-kpi-icon">
            <FileWarning size={20} />
          </div>
          <div className="eng-kpi-body">
            <span className="eng-kpi-label">Unreviewed Reports</span>
            <span className="eng-kpi-value">{loading ? "—" : unreviewedReports.length}</span>
            <span className="eng-kpi-hint">
              {unreviewedReports.length > 0 ? "Student issues to inspect" : "No pending reports"}
            </span>
          </div>
        </button>

        <button
          type="button"
          className="eng-kpi-card"
          onClick={() => setCurrentPage?.("view-tasks")}
        >
          <div className="eng-kpi-icon eng-icon-neutral">
            <AlertTriangle size={20} />
          </div>
          <div className="eng-kpi-body">
            <span className="eng-kpi-label">Teams with Missing Tasks</span>
            <span className="eng-kpi-value">{loading ? "—" : teamsWithMissing}</span>
            <span className="eng-kpi-hint">
              {loading ? "Loading..." : `${totalMissing} total overdue unsubmitted`}
            </span>
          </div>
        </button>

        <button
          type="button"
          className="eng-kpi-card"
          onClick={() =>
            setCurrentPage?.(isEngineerUser ? "my-assigned-tasks" : "view-tasks")
          }
        >
          <div className="eng-kpi-icon eng-icon-neutral">
            <ListChecks size={20} />
          </div>
          <div className="eng-kpi-body">
            <span className="eng-kpi-label">
              {isEngineerUser ? "My Assigned Tasks" : "Managed Teams"}
            </span>
            <span className="eng-kpi-value">
              {loading ? "—" : isEngineerUser ? myPendingAssignedTasks : teams.length}
            </span>
            <span className="eng-kpi-hint">
              {isEngineerUser ? "Pending tasks from Capstone Lead" : "Active teams in scope"}
            </span>
          </div>
        </button>
      </div>

      {/* Workspace: Main Column (Reviews + Class Health) & Compact Side Rail (Reports + Deadlines) */}
      <div className="eng-workspace-grid">
        <div className="eng-main-col">
          <section className="eng-panel">
            <div className="eng-panel-header">
              <div className="eng-panel-title-wrap">
                <h3 className="eng-panel-title">Tasks Awaiting Review</h3>
                <span className={`eng-pill${pendingReviews.length > 0 ? " is-red" : ""}`}>
                  {pendingReviews.length}
                </span>
              </div>
              <button
                type="button"
                className="eng-link-btn"
                onClick={() => setCurrentPage?.("view-tasks")}
              >
                View All <ArrowRight size={14} />
              </button>
            </div>

            {loading ? (
              <div className="eng-empty">Loading submissions...</div>
            ) : pendingReviews.length === 0 ? (
              <div className="eng-empty eng-empty-good">
                <CheckCircle2 size={22} />
                <span>All caught up! No submissions waiting for review.</span>
              </div>
            ) : (
              <div className="eng-list eng-list-scroll">
                {pendingReviews.map((item) => (
                  <div key={`${item.teamId}-${item.submissionId}`} className="eng-list-item">
                    <div className="eng-item-main">
                      <div className="eng-item-top">
                        <span className="eng-item-team">{item.teamName}</span>
                        <span
                          className={`eng-status-badge${
                            item.statusText.includes("Late") ? " is-late" : ""
                          }`}
                        >
                          {item.statusText}
                        </span>
                      </div>
                      <div className="eng-item-sub">{item.taskName}</div>
                      {item.submittedDate && (
                        <div className="eng-item-meta">
                          Submitted {formatCairoDateTime(item.submittedDate)}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      className="eng-item-action"
                      onClick={() => openTeamTab(item.teamId, "tasks")}
                    >
                      Review
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="eng-panel">
            <div className="eng-panel-header">
              <div className="eng-panel-title-wrap">
                <h3 className="eng-panel-title">Class Teams Health</h3>
                <span className="eng-pill">{teamsHealth.length}</span>
              </div>
            </div>

            {loading ? (
              <div className="eng-empty">Loading teams...</div>
            ) : teamsHealth.length === 0 ? (
              <div className="eng-empty">No teams assigned to your classes yet.</div>
            ) : (
              <div className="eng-table-wrap">
                <table className="eng-health-table">
                  <thead>
                    <tr>
                      <th>Team</th>
                      <th>Submitted</th>
                      <th>Missing</th>
                      <th>Rejected</th>
                      <th>Completed</th>
                      <th>Reports</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {teamsHealth.map((row) => (
                      <tr
                        key={row.team.id}
                        className={row.submitted > 0 ? "is-priority-row" : ""}
                      >
                        <td>
                          <div className="eng-table-team">{row.displayName}</div>
                          {row.team.className && (
                            <div className="eng-table-class">{row.team.className}</div>
                          )}
                        </td>
                        <td>
                          <span className={`eng-num${row.submitted > 0 ? " is-red" : ""}`}>
                            {row.submitted}
                          </span>
                        </td>
                        <td>
                          <span className={`eng-num${row.missing > 0 ? " is-red" : ""}`}>
                            {row.missing}
                          </span>
                        </td>
                        <td>
                          <span className="eng-num">{row.rejected}</span>
                        </td>
                        <td>
                          <span className="eng-num is-green">{row.completed}</span>
                        </td>
                        <td>
                          <span className={`eng-num${row.pendingReports > 0 ? " is-red" : ""}`}>
                            {row.pendingReports}
                          </span>
                        </td>
                        <td className="eng-table-action-cell">
                          <button
                            type="button"
                            className="eng-table-btn"
                            onClick={() =>
                              openTeamTab(
                                row.team.id,
                                row.submitted > 0
                                  ? "tasks"
                                  : row.pendingReports > 0
                                    ? "reports"
                                    : "profile"
                              )
                            }
                          >
                            Details
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        <div className="eng-side-col">
          <section className="eng-panel">
            <div className="eng-panel-header">
              <div className="eng-panel-title-wrap">
                <h3 className="eng-panel-title">Student Reports & Problems</h3>
                <span className={`eng-pill${unreviewedReports.length > 0 ? " is-red" : ""}`}>
                  {unreviewedReports.length}
                </span>
              </div>
              <button
                type="button"
                className="eng-link-btn"
                onClick={() => setCurrentPage?.("user-reports")}
              >
                All Reports <ArrowRight size={14} />
              </button>
            </div>

            {loading ? (
              <div className="eng-empty">Loading student reports...</div>
            ) : unreviewedReports.length === 0 ? (
              <div className="eng-empty eng-empty-good">
                <CheckCircle2 size={22} />
                <span>No unreviewed student reports right now.</span>
              </div>
            ) : (
              <div className="eng-list eng-list-scroll-sm">
                {unreviewedReports.map((rep) => (
                  <div key={rep.id} className="eng-list-item">
                    <div className="eng-item-main">
                      <div className="eng-item-top">
                        <span className="eng-item-team">{rep.teamName}</span>
                        <span className="eng-item-author">{rep.authorName}</span>
                      </div>
                      <div className="eng-item-sub">{rep.title}</div>
                      {rep.message && <div className="eng-item-snippet">{rep.message}</div>}
                    </div>
                    <button
                      type="button"
                      className="eng-item-action eng-action-outline"
                      onClick={() => openTeamTab(rep.teamId, "reports")}
                    >
                      Open
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="eng-panel">
            <div className="eng-panel-header">
              <div className="eng-panel-title-wrap">
                <h3 className="eng-panel-title">Upcoming Deadlines</h3>
                <CalendarClock size={17} className="eng-header-icon" />
              </div>
            </div>

            {loading ? (
              <div className="eng-empty">Loading deadlines...</div>
            ) : upcomingDeadlines.length === 0 ? (
              <div className="eng-empty">No upcoming deadlines scheduled.</div>
            ) : (
              <div className="eng-deadlines-list">
                {upcomingDeadlines.map((dl) => {
                  const pct =
                    dl.totalTeams > 0
                      ? Math.round((dl.submittedCount / dl.totalTeams) * 100)
                      : 0
                  return (
                    <div key={dl.id} className="eng-deadline-item">
                      <div className="eng-deadline-top">
                        <span className="eng-deadline-name">{dl.taskName}</span>
                        <span className="eng-deadline-rel">{dl.relativeLabel}</span>
                      </div>
                      <div className="eng-deadline-date">{dl.deadlineLabel}</div>
                      <div className="eng-progress-row">
                        <div className="eng-progress-track">
                          <div className="eng-progress-fill" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="eng-progress-text">
                          {dl.submittedCount}/{dl.totalTeams} submitted
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}

export default EngineerDashboard
