import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { axiosInstance } from "../../utils/authService"
import { ArrowLeft, BarChart3, ChevronLeft, ChevronRight, ClipboardList, FileText, CheckSquare, Trello, Pencil, Plus, Save, User, X } from "lucide-react"
import "./TeamProfile.css"
import "../TeamsOverviewPage/ViewTasks.css"
import { getTeamSupervisors } from "../../utils/teamSupervisor"
import {
  canAccessPage,
  isBoard,
  isCapstoneLead,
  isEngineer,
  isStaffAdmin,
  isSuperAdmin,
} from "../../utils/roleUtils"
import { STATUS_CONSTANTS } from "../../utils/statusConstants"
import { getEffectiveTaskStatusId } from "../../utils/taskStatus"
import { filterTasksForTeam } from "../../utils/taskFiltering"
import { showError, showSuccess } from "../../utils/toast"
import TeamRosterSections from "./TeamRosterSections"
import TeamReportsTab from "./TeamReportsTab"
import TeamTasksTab from "./TeamTasksTab"
import TeamProgressTab from "./TeamProgressTab"
import InternalTasksBoard from "../InternalTasks/InternalTasksBoard"

const VALID_TABS = ["profile", "reports", "tasks", "progress", "internal-tasks"]

const TeamProfile = ({
  teamId,
  user,
  setCurrentPage,
  activeTab: controlledTab,
  onTabChange,
  onBack,
  orderedTeams = [],
  onNavigateTeam = null,
  setSelectedTask,
  setSelectedPhase,
}) => {
  const [loading, setLoading] = useState(true)
  const [team, setTeam] = useState(null)
  const [members, setMembers] = useState([])
  const [reviewers, setReviewers] = useState([])
  const [supervisors, setSupervisors] = useState([])
  const [project, setProject] = useState(null)
  const [classes, setClasses] = useState([])
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [editForm, setEditForm] = useState({
    teamName: "",
    classId: "",
    teamLeaderAccountId: "",
    description: "",
    additionalInformation: "",
  })

  const [localTab, setLocalTab] = useState("profile")
  const canViewInternalTasks = canAccessPage(user, "internal-tasks")

  // Lazy-loaded & cached tab datasets per teamId
  const [reports, setReports] = useState([])
  const [reportsLoading, setReportsLoading] = useState(false)
  const [reportsError, setReportsError] = useState("")
  const [confirmingReportId, setConfirmingReportId] = useState(null)
  const [selectedReportStudent, setSelectedReportStudent] = useState(null)
  const reportsLoadedTeamRef = useRef(null)

  const [tasks, setTasks] = useState([])
  const [submissions, setSubmissions] = useState([])
  const [tasksLoading, setTasksLoading] = useState(false)
  const [tasksError, setTasksError] = useState("")
  const [taskStatusFilter, setTaskStatusFilter] = useState("all")
  const tasksLoadedTeamRef = useRef(null)

  const safeTeamId = useMemo(() => teamId, [teamId])
  const loadRequestIdRef = useRef(0)
  const canEdit = isCapstoneLead(user) || isEngineer(user) || isSuperAdmin(user)
  const canAddTask =
    !isBoard(user) &&
    (isSuperAdmin(user) || isStaffAdmin(user) || isEngineer(user) || isCapstoneLead(user)) &&
    Boolean(setCurrentPage)

  const rawActiveTab = controlledTab ?? localTab
  const activeTab = useMemo(() => {
    if (!VALID_TABS.includes(rawActiveTab)) return "profile"
    if (rawActiveTab === "internal-tasks" && !canViewInternalTasks) return "profile"
    return rawActiveTab
  }, [rawActiveTab, canViewInternalTasks])

  // Redirect unauthorized internal-tasks URL back to profile tab
  useEffect(() => {
    if (rawActiveTab === "internal-tasks" && !canViewInternalTasks) {
      if (onTabChange) onTabChange("profile", { replace: true })
      else setLocalTab("profile")
    }
  }, [rawActiveTab, canViewInternalTasks, onTabChange])

  const handleSelectTab = (nextTab) => {
    if (!VALID_TABS.includes(nextTab)) return
    if (nextTab === "internal-tasks" && !canViewInternalTasks) return
    if (onTabChange) onTabChange(nextTab)
    else setLocalTab(nextTab)
  }

  const loadDbProject = async (tid) => {
    try {
      const res = await axiosInstance.get(`/Project/ByTeam/${tid}`)
      const p = res.data
      if (!p) return null
      return {
        nameEn: p.NameEn ?? p.nameEn ?? "",
        nameAr: p.NameAr ?? p.nameAr ?? "",
        description: p.ProjectDescription ?? p.projectDescription ?? "",
        additionalInformation: p.AdditionalInformation ?? p.additionalInformation ?? "",
      }
    } catch {
      return null
    }
  }

  const load = useCallback(async () => {
    const reqId = ++loadRequestIdRef.current
    if (!safeTeamId) {
      setLoading(false)
      setTeam(null)
      return
    }
    try {
      setLoading(true)
      const tRes = await axiosInstance.get(`/Teams/${safeTeamId}`)
      if (reqId !== loadRequestIdRef.current) return
      const t = tRes.data || {}
      if (!t || (!t.Id && !t.id && !t.TeamName && !t.teamName)) {
        setTeam(null)
        return
      }
      const normalizedTeam = {
        id: t.Id ?? t.id ?? safeTeamId,
        teamName: t.TeamName ?? t.teamName ?? "Team",
        classId: t.ClassId ?? t.classId ?? null,
        className: t.ClassName ?? t.className ?? "",
        gradeId: t.GradeId ?? t.gradeId ?? null,
        gradeName: t.GradeName ?? t.gradeName ?? "",
        supervisorAccountId: t.SupervisorAccountId ?? t.supervisorAccountId ?? null,
        supervisorName: t.SupervisorName ?? t.supervisorName ?? "",
        teamLeaderAccountId: t.TeamLeaderAccountId ?? t.teamLeaderAccountId ?? null,
        teamLeaderName: t.TeamLeaderName ?? t.teamLeaderName ?? "",
      }
      setTeam(normalizedTeam)
      setSupervisors(getTeamSupervisors(t))

      const dbProject = await loadDbProject(normalizedTeam.id)
      if (reqId !== loadRequestIdRef.current) return
      setProject(dbProject)
      setEditForm({
        teamName: normalizedTeam.teamName,
        classId: String(normalizedTeam.classId ?? ""),
        teamLeaderAccountId: String(normalizedTeam.teamLeaderAccountId ?? ""),
        description: dbProject?.description || "",
        additionalInformation: dbProject?.additionalInformation || "",
      })

      if (canEdit) {
        try {
          let classData = []
          if (normalizedTeam.gradeId) {
            const classesRes = await axiosInstance.get(`/Class/ByGrade/${normalizedTeam.gradeId}`)
            classData = classesRes.data?.$values || classesRes.data || []
          }
          if (!Array.isArray(classData) || classData.length === 0) {
            const allClassesRes = await axiosInstance.get("/Class")
            classData = allClassesRes.data?.$values || allClassesRes.data || []
          }
          if (reqId !== loadRequestIdRef.current) return
          setClasses(Array.isArray(classData) ? classData : [])
        } catch {
          try {
            const fallbackRes = await axiosInstance.get("/Class")
            const fallbackData = fallbackRes.data?.$values || fallbackRes.data || []
            if (reqId !== loadRequestIdRef.current) return
            setClasses(Array.isArray(fallbackData) ? fallbackData : [])
          } catch {
            if (reqId !== loadRequestIdRef.current) return
            setClasses([])
          }
        }
      } else {
        setClasses([])
      }

      const tmRes = await axiosInstance.get(`/TeamMembers`)
      if (reqId !== loadRequestIdRef.current) return
      const tmList = tmRes.data?.$values || tmRes.data || []
      const filteredMembers = (Array.isArray(tmList) ? tmList : [])
        .filter((m) => String(m.teamId ?? m.TeamId) === String(normalizedTeam.id))
        .map((m) => ({
          id: m.teamMemberAccountId ?? m.TeamMemberAccountId,
          fullName: m.memberName ?? m.MemberName ?? "Member",
          email: m.memberEmail ?? m.MemberEmail ?? "",
          role: m.teamMemberDescription ?? m.TeamMemberDescription ?? "Team Member",
        }))
      setMembers(filteredMembers)

      if (normalizedTeam.classId) {
        const reviewersResponse = await axiosInstance.get(`/Account/Reviewers/ByClass/${normalizedTeam.classId}`)
        if (reqId !== loadRequestIdRef.current) return
        const rData = reviewersResponse.data
        const rList = Array.isArray(rData) ? rData : rData?.$values || []
        const mappedReviewers = rList.map((r) => ({
          id: r.accountId,
          fullName: r.fullNameEn || r.fullNameAr || "Engineer",
          role: "Engineer",
        }))
        setReviewers(mappedReviewers)
      } else {
        setReviewers([])
      }
    } catch (e) {
      if (reqId !== loadRequestIdRef.current) return
      console.error("TeamProfile load error:", e)
    } finally {
      if (reqId === loadRequestIdRef.current) {
        setLoading(false)
      }
    }
  }, [safeTeamId, canEdit])

  // Reset cached tab datasets only when switching to a different team
  useEffect(() => {
    reportsLoadedTeamRef.current = null
    tasksLoadedTeamRef.current = null
    setReports([])
    setReportsError("")
    setSelectedReportStudent(null)
    setTasks([])
    setSubmissions([])
    setTasksError("")
    setTaskStatusFilter("all")
    setEditing(false)
    load()
  }, [safeTeamId, load])

  // Lazy-fetch Team Reports once per teamId when Reports tab is opened
  useEffect(() => {
    if (activeTab !== "reports" || !safeTeamId) return
    if (reportsLoadedTeamRef.current === String(safeTeamId)) return

    let active = true
    const fetchReports = async () => {
      setReportsLoading(true)
      setReportsError("")
      try {
        const reportsRes = await axiosInstance.get(`/Reports`)
        const reportsRaw = reportsRes.data
        const reportsList = Array.isArray(reportsRaw)
          ? reportsRaw
          : reportsRaw?.$values
            ? reportsRaw.$values
            : []
        const normalizedReports = reportsList.map((r) => ({
          id: r.id ?? r.Id,
          reportTitle: r.title ?? r.Title ?? `Report ${r.id ?? r.Id}`,
          reportContent: r.reportMessage ?? r.ReportMessage ?? "",
          submitterAccountId: r.submitterAccountId ?? r.SubmitterAccountId,
          authorName:
            r.submitterAccount?.fullNameEn ??
            r.submitterAccount?.fullNameAr ??
            "Unknown Author",
          submittedDate: r.submissionDate ?? r.SubmissionDate ?? r.createdAt ?? r.CreatedAt,
          statusId: r.statusId ?? r.StatusId ?? STATUS_CONSTANTS.REPORT_SUBMITTED,
          status: r.status?.name ?? r.Status?.Name ?? "Pending",
        }))
        if (active) {
          setReports(normalizedReports)
          reportsLoadedTeamRef.current = String(safeTeamId)
        }
      } catch (err) {
        if (active) {
          setReportsError(err?.response?.data?.message || "Failed to load team reports.")
        }
      } finally {
        if (active) setReportsLoading(false)
      }
    }

    fetchReports()
    return () => {
      active = false
    }
  }, [activeTab, safeTeamId])

  // Lazy-fetch Official Team Tasks & Submissions once per teamId when Tasks or Progress tab is opened
  useEffect(() => {
    if ((activeTab !== "tasks" && activeTab !== "progress") || !safeTeamId) return
    if (tasksLoadedTeamRef.current === String(safeTeamId)) return

    let active = true
    const fetchTasksAndSubmissions = async () => {
      setTasksLoading(true)
      setTasksError("")
      try {
        const [tasksRes, submissionsRes] = await Promise.all([
          axiosInstance.get(`/AccountTask`),
          axiosInstance.get(`/TaskSubmissions`),
        ])

        const tasksRaw = tasksRes.data
        const tasksList = Array.isArray(tasksRaw)
          ? tasksRaw
          : tasksRaw?.$values
            ? tasksRaw.$values
            : []
        const normalizedTasks = tasksList.map((t) => ({
          id: t.id ?? t.Id,
          taskName: t.taskName ?? t.TaskName ?? `Task ${t.id ?? t.Id}`,
          taskDescription: t.taskDescription ?? t.TaskDescription ?? "",
          gradeId: t.gradeId ?? t.GradeId,
          gradeName: t.gradeName ?? t.GradeName ?? "",
          classId: t.classId ?? t.ClassId,
          teamId: t.teamId ?? t.TeamId,
          assignedToId: t.assignedToId ?? t.AssignedToId ?? null,
          statusId: t.statusId ?? t.StatusId,
          resubmissionStatusId: t.resubmissionStatusId ?? t.ResubmissionStatusId ?? null,
          isResubmitted:
            Boolean(t.isResubmitted ?? t.IsResubmitted) ||
            [99, 100].includes(Number(t.resubmissionStatusId ?? t.ResubmissionStatusId)),
          isResubmittedLate:
            Boolean(t.isResubmittedLate ?? t.IsResubmittedLate) ||
            Number(t.resubmissionStatusId ?? t.ResubmissionStatusId) === 100,
          taskDeadline: t.taskDeadline ?? t.TaskDeadline,
          weekId: t.weekId ?? t.WeekId,
          weekTitle: t.weekTitle ?? t.WeekTitle,
        }))

        const submissionsRaw = submissionsRes.data
        const submissionsList = Array.isArray(submissionsRaw)
          ? submissionsRaw
          : submissionsRaw?.$values
            ? submissionsRaw.$values
            : []
        const normalizedSubmissions = submissionsList.map((s) => ({
          id: s.taskSubmissionId ?? s.TaskSubmissionId ?? s.id,
          taskId: s.taskId ?? s.TaskId ?? null,
          teamId: s.teamId ?? s.TeamId,
          teamLeaderId: s.teamLeaderId ?? s.TeamLeaderId,
          teamLeaderName: s.teamLeaderName ?? s.TeamLeaderName ?? "",
          gradeId: s.gradeId ?? s.GradeId,
          glink: s.glink ?? s.Glink ?? "",
          note: s.note ?? s.Note ?? "",
          feedback: s.feedback ?? s.Feedback ?? "",
          submittedDate: s.createdAt ?? s.CreatedAt ?? null,
          statusId: s.statusId ?? s.StatusId,
          isLate: s.isLate ?? false,
        }))

        if (active) {
          setTasks(normalizedTasks)
          setSubmissions(normalizedSubmissions)
          tasksLoadedTeamRef.current = String(safeTeamId)
        }
      } catch (err) {
        if (active) {
          setTasksError(err?.response?.data?.message || "Failed to load team tasks.")
        }
      } finally {
        if (active) setTasksLoading(false)
      }
    }

    fetchTasksAndSubmissions()
    return () => {
      active = false
    }
  }, [activeTab, safeTeamId])

  const teamTasks = useMemo(() => {
    if (!team) return []
    const teamForFilter = {
      ...team,
      teamMembers: members,
    }
    const scoped = filterTasksForTeam(tasks, teamForFilter)
    return scoped.map((task) => {
      const submission = submissions.find(
        (s) => String(s.taskId) === String(task.id) && String(s.teamId) === String(team.id)
      )
      return {
        ...task,
        submissionId: submission?.id || null,
        taskId: task.id,
        taskName: task.taskName || `Task #${task.id}`,
        taskDescription: task.taskDescription || "",
        taskDeadline: task.taskDeadline || null,
        gradeName: team.gradeName || task.gradeName || "",
        className: team.className || "",
        teamId: team.id,
        statusId: getEffectiveTaskStatusId(task, submission),
        submittedDate: submission?.submittedDate || null,
        glink: submission?.glink || "",
        note: submission?.note || "",
        feedback: submission?.feedback || "",
        isLate: submission?.isLate || false,
        isPendingTask: !submission,
      }
    })
  }, [team, members, tasks, submissions])

  const internalTasksInitialTeam = useMemo(() => {
    if (!team) return null
    return {
      id: team.id,
      name: team.teamName,
      teamName: team.teamName,
      projectName: project?.nameEn || team.teamName,
      classId: team.classId,
      className: team.className,
      gradeId: team.gradeId,
      gradeName: team.gradeName,
      supervisorAccountId: team.supervisorAccountId,
      supervisorName: team.supervisorName,
      teamLeaderAccountId: team.teamLeaderAccountId,
      teamLeaderName: team.teamLeaderName,
      members: members.map((m) => ({
        id: m.id,
        fullName: m.fullName,
        email: m.email,
        isLeader: String(m.id) === String(team.teamLeaderAccountId),
        role:
          String(m.id) === String(team.teamLeaderAccountId)
            ? "Team Leader"
            : m.role || "Team Member",
      })),
    }
  }, [team, project, members])

  const cancelEdit = () => {
    setEditForm({
      teamName: team?.teamName || "",
      classId: String(team?.classId ?? ""),
      teamLeaderAccountId: String(team?.teamLeaderAccountId ?? ""),
      description: project?.description || "",
      additionalInformation: project?.additionalInformation || "",
    })
    setEditing(false)
  }

  const saveProfile = async () => {
    if (!editForm.teamName.trim()) {
      showError("Team name is required")
      return
    }
    try {
      setSaving(true)
      await axiosInstance.put(`/Teams/${team.id}/Profile`, {
        teamName: editForm.teamName.trim(),
        classId: Number(editForm.classId),
        teamLeaderAccountId: editForm.teamLeaderAccountId ? Number(editForm.teamLeaderAccountId) : null,
        projectDescription: editForm.description,
        additionalInformation: editForm.additionalInformation,
      })
      await load()
      setEditing(false)
      showSuccess("Team profile updated")
    } catch (error) {
      showError(error.response?.data?.message || "Could not update the team profile")
    } finally {
      setSaving(false)
    }
  }

  const handleConfirmSingleReport = async (reportId) => {
    try {
      setConfirmingReportId(reportId)
      const reportToUpdate = reports.find((r) => r.id === reportId)
      if (!reportToUpdate) {
        showError("Report not found")
        return
      }
      const updateData = {
        Id: reportId,
        Title: reportToUpdate.reportTitle,
        ReportMessage: reportToUpdate.reportContent,
        SubmitterAccountId: reportToUpdate.submitterAccountId,
        StatusId: STATUS_CONSTANTS.REPORT_CONFIRMED,
      }
      const response = await axiosInstance.put(`/Reports/${reportId}`, updateData, {
        headers: { "Content-Type": "application/json" },
      })
      if (response.status === 200 || response.status === 204) {
        setReports((prev) =>
          prev.map((r) =>
            r.id === reportId
              ? { ...r, statusId: STATUS_CONSTANTS.REPORT_CONFIRMED, status: "Confirmed" }
              : r
          )
        )
        showSuccess("Report confirmed successfully!")
      } else {
        showError("Failed to confirm report")
      }
    } catch (error) {
      showError("Error confirming report: " + (error.response?.data || error.message))
    } finally {
      setConfirmingReportId(null)
    }
  }

  const handleMarkCompleted = async (submissionId, feedbackText = "") => {
    try {
      const trimmedFeedback = String(feedbackText || "").trim()
      const currentSub = submissions.find((s) => s.id === submissionId)
      const res = await axiosInstance.post(
        `/TaskSubmissions/${submissionId}/review`,
        trimmedFeedback ? { Feedback: trimmedFeedback } : {}
      )
      const isLate =
        res.data?.isCompletedLate ??
        Number(currentSub?.statusId) === STATUS_CONSTANTS.TASK_SUBMITTED_LATE
      const targetStatusId = isLate
        ? STATUS_CONSTANTS.TASK_COMPLETED_LATE
        : STATUS_CONSTANTS.TASK_COMPLETED

      setSubmissions((prev) =>
        prev.map((s) =>
          s.id === submissionId
            ? {
                ...s,
                statusId: targetStatusId,
                ...(trimmedFeedback ? { feedback: trimmedFeedback } : {}),
              }
            : s
        )
      )
      showSuccess("Task marked as completed!")
      return true
    } catch (error) {
      showError(error.response?.data?.message || "Failed to mark task as completed")
      return false
    }
  }

  const handleRejectTask = async (submissionId, feedbackText = "") => {
    const trimmedFeedback = String(feedbackText || "").trim()
    if (!trimmedFeedback) {
      showError("Please provide feedback explaining why this task is rejected.")
      return false
    }
    try {
      await axiosInstance.post(`/TaskSubmissions/${submissionId}/reject`, {
        Feedback: trimmedFeedback,
      })
      setSubmissions((prev) =>
        prev.map((s) =>
          s.id === submissionId
            ? { ...s, statusId: STATUS_CONSTANTS.TASK_REJECTED, feedback: trimmedFeedback }
            : s
        )
      )
      showSuccess("Task rejected successfully!")
      return true
    } catch (error) {
      showError(error.response?.data?.message || "Failed to reject task")
      return false
    }
  }

  const handleAddTaskClick = () => {
    if (!team || !setCurrentPage) return
    sessionStorage.setItem(
      "addTaskForTeam",
      JSON.stringify({
        teamId: team.id,
        teamName: team.teamName,
        classId: team.classId,
        gradeId: team.gradeId,
      })
    )
    setCurrentPage("admin-tasks")
  }

  const handleBackClick = () => {
    if (onBack) onBack()
    else if (setCurrentPage) setCurrentPage("view-tasks")
  }

  const currentTeamIndex = useMemo(
    () => orderedTeams.findIndex((item) => String(item.id) === String(safeTeamId)),
    [orderedTeams, safeTeamId]
  )
  const prevTeam = currentTeamIndex > 0 ? orderedTeams[currentTeamIndex - 1] : null
  const nextTeam =
    currentTeamIndex >= 0 && currentTeamIndex < orderedTeams.length - 1
      ? orderedTeams[currentTeamIndex + 1]
      : null

  useEffect(() => {
    if (!onNavigateTeam || (!prevTeam && !nextTeam)) return

    const handleKeyDown = (event) => {
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        editing
      ) {
        return
      }

      const target = event.target
      const tagName = target?.tagName
      if (
        tagName === "INPUT" ||
        tagName === "TEXTAREA" ||
        tagName === "SELECT" ||
        target?.isContentEditable ||
        (target instanceof Element && target.closest('[role="dialog"]'))
      ) {
        return
      }

      if (event.key === "ArrowLeft" && prevTeam) {
        event.preventDefault()
        onNavigateTeam(prevTeam.id)
      } else if (event.key === "ArrowRight" && nextTeam) {
        event.preventDefault()
        onNavigateTeam(nextTeam.id)
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [onNavigateTeam, prevTeam, nextTeam, editing])

  const tabs = [
    { id: "profile", label: "Team Profile", icon: User },
    { id: "reports", label: "Team Reports", icon: FileText },
    { id: "tasks", label: "Team Tasks", icon: CheckSquare },
    { id: "progress", label: "Team Progress", icon: BarChart3 },
    ...(canViewInternalTasks
      ? [{ id: "internal-tasks", label: "Internal Tasks", icon: Trello }]
      : []),
  ]

  return (
    <div className="team-profile">
      <div className="profile-hero">
        <div className="profile-hero-content">
          <div className="profile-hero-left">
            <button type="button" className="back-btn" onClick={handleBackClick}>
              <ArrowLeft size={16} /> Back to Teams
            </button>
            <div className="profile-hero-titles">
              <h1 className="profile-title">{team?.teamName || "Team Details"}</h1>
              {team && (
                <p className="profile-subtitle">
                  {[team.className, team.gradeName].filter(Boolean).join(" • ")}
                  {team.teamLeaderName ? ` • Leader: ${team.teamLeaderName}` : ""}
                </p>
              )}
            </div>
          </div>

          <div className="profile-hero-actions">
            {onNavigateTeam && (prevTeam || nextTeam) && (
              <div className="team-nav-group">
                {prevTeam && (
                  <button
                    type="button"
                    className="team-nav-btn"
                    onClick={() => onNavigateTeam(prevTeam.id)}
                    title={`Previous team: ${prevTeam.teamName} (←)`}
                  >
                    <ChevronLeft size={16} />
                    <span className="team-nav-label">Prev:</span>
                    <span className="team-nav-name">{prevTeam.teamName}</span>
                  </button>
                )}
                {nextTeam && (
                  <button
                    type="button"
                    className="team-nav-btn"
                    onClick={() => onNavigateTeam(nextTeam.id)}
                    title={`Next team: ${nextTeam.teamName} (→)`}
                  >
                    <span className="team-nav-label">Next:</span>
                    <span className="team-nav-name">{nextTeam.teamName}</span>
                    <ChevronRight size={16} />
                  </button>
                )}
              </div>
            )}

            {team && canAddTask && (
              <button
                type="button"
                className="profile-add-task-btn"
                onClick={handleAddTaskClick}
                title="Add Task for this Team"
              >
                <Plus size={16} />
                Add Task
              </button>
            )}
          </div>
        </div>

        {team && (
          <nav className="profile-tabs" aria-label="Team Details sections">
            {tabs.map((tab) => {
              const Icon = tab.icon
              const isActive = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`profile-tab-btn${isActive ? " is-active" : ""}`}
                  onClick={() => handleSelectTab(tab.id)}
                >
                  <Icon size={16} />
                  <span>{tab.label}</span>
                </button>
              )
            })}
          </nav>
        )}
      </div>

      {loading ? (
        <div className="loading">Loading team...</div>
      ) : !team ? (
        <div className="loading">Team not found</div>
      ) : (
        <>
          {activeTab === "profile" && (
            <div className="profile-grid">
              <div className="card project-card main-project">
                <div className="project-header">
                  <div className="project-header-row">
                    <div className="project-title-wrap">
                      <h3 className="project-title">
                        <ClipboardList size={18} /> {project?.nameEn || "Team Project"}
                      </h3>
                      {project?.nameAr && <div className="project-title-ar">{project.nameAr}</div>}
                    </div>
                    {canEdit && (
                      <div className="profile-edit-actions">
                        {editing ? (
                          <>
                            <button
                              type="button"
                              className="profile-action secondary-action"
                              onClick={cancelEdit}
                              disabled={saving}
                            >
                              <X size={16} /> Cancel
                            </button>
                            <button
                              type="button"
                              className="profile-action save-action"
                              onClick={saveProfile}
                              disabled={saving}
                            >
                              <Save size={16} /> {saving ? "Saving..." : "Save"}
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="profile-action edit-action"
                            onClick={() => setEditing(true)}
                          >
                            <Pencil size={16} /> Edit
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {project || editing ? (
                  <div className="project-body">
                    <div className="project-meta">
                      <div className="meta-item">
                        <span className="meta-label">Team</span>
                        {editing ? (
                          <input
                            className="profile-input"
                            value={editForm.teamName}
                            onChange={(e) => setEditForm({ ...editForm, teamName: e.target.value })}
                            maxLength={100}
                          />
                        ) : (
                          <span className="meta-value">{team?.teamName || "—"}</span>
                        )}
                      </div>
                      <div className="meta-item">
                        <span className="meta-label">Class</span>
                        {editing ? (
                          <select
                            className="profile-input"
                            value={editForm.classId}
                            onChange={(e) => setEditForm({ ...editForm, classId: e.target.value })}
                            disabled={saving}
                          >
                            {!classes.some((cls) => String(cls.id ?? cls.Id) === String(editForm.classId)) &&
                              editForm.classId && (
                                <option value={editForm.classId}>
                                  {team?.className || `Class ${editForm.classId}`}
                                </option>
                              )}
                            {classes.map((cls) => (
                              <option key={cls.id ?? cls.Id} value={String(cls.id ?? cls.Id)}>
                                {cls.className ?? cls.ClassName}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="meta-value">{team?.className || "—"}</span>
                        )}
                      </div>
                      <div className="meta-item">
                        <span className="meta-label">Leader</span>
                        {editing ? (
                          <select
                            className="profile-input"
                            value={editForm.teamLeaderAccountId}
                            onChange={(e) =>
                              setEditForm({ ...editForm, teamLeaderAccountId: e.target.value })
                            }
                          >
                            <option value="">No leader</option>
                            {members.map((member) => (
                              <option key={member.id} value={member.id}>
                                {member.fullName}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="meta-value">{team?.teamLeaderName || "—"}</span>
                        )}
                      </div>
                    </div>

                    <div className="project-grid">
                      <div className="project-section">
                        <div className="section-label">Description</div>
                        <div className="section-box">
                          {editing ? (
                            <textarea
                              className="profile-textarea"
                              value={editForm.description}
                              onChange={(e) =>
                                setEditForm({ ...editForm, description: e.target.value })
                              }
                            />
                          ) : (
                            <p className="paragraph">{project?.description || "—"}</p>
                          )}
                        </div>
                      </div>
                      <div className="project-section">
                        <div className="section-label">Additional Info</div>
                        <div className="section-box">
                          {editing ? (
                            <textarea
                              className="profile-textarea"
                              value={editForm.additionalInformation}
                              onChange={(e) =>
                                setEditForm({ ...editForm, additionalInformation: e.target.value })
                              }
                            />
                          ) : (
                            <p className="paragraph">{project?.additionalInformation || "—"}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="empty">No project details found for this team.</div>
                )}
              </div>

              <div className="right-column">
                <TeamRosterSections
                  members={members}
                  reviewers={reviewers}
                  supervisors={supervisors}
                  teamLeaderAccountId={team.teamLeaderAccountId}
                />
              </div>
            </div>
          )}

          {activeTab === "reports" && (
            <div className="profile-tab-panel">
              {reportsError ? (
                <div className="profile-tab-error">{reportsError}</div>
              ) : (
                <TeamReportsTab
                  team={{ ...team, projectName: project?.nameEn || team.teamName }}
                  members={members}
                  reviewers={reviewers}
                  supervisors={supervisors}
                  reports={reports}
                  loading={reportsLoading}
                  confirmingReportId={confirmingReportId}
                  onConfirmReport={handleConfirmSingleReport}
                  selectedStudent={selectedReportStudent}
                  onSelectStudent={setSelectedReportStudent}
                  user={user}
                />
              )}
            </div>
          )}

          {activeTab === "tasks" && (
            <div className="profile-tab-panel">
              {tasksError ? (
                <div className="profile-tab-error">{tasksError}</div>
              ) : (
                <TeamTasksTab
                  team={team}
                  tasks={teamTasks}
                  loading={tasksLoading}
                  statusFilter={taskStatusFilter}
                  onStatusFilterChange={setTaskStatusFilter}
                  onMarkCompleted={handleMarkCompleted}
                  onRejectTask={handleRejectTask}
                  user={user}
                />
              )}
            </div>
          )}

          {activeTab === "progress" && (
            <div className="profile-tab-panel">
              {tasksError ? (
                <div className="profile-tab-error">{tasksError}</div>
              ) : (
                <TeamProgressTab
                  team={team}
                  tasks={teamTasks}
                  loading={tasksLoading}
                />
              )}
            </div>
          )}

          {activeTab === "internal-tasks" && canViewInternalTasks && (
            <div className="profile-tab-panel">
              <InternalTasksBoard
                key={String(team.id)}
                user={user}
                teamId={String(team.id)}
                initialTeam={internalTasksInitialTeam}
                setCurrentPage={setCurrentPage}
                setSelectedTask={setSelectedTask}
                setSelectedPhase={setSelectedPhase}
                embedded
              />
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default TeamProfile
