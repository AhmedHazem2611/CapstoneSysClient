import { useEffect, useMemo, useState } from "react"
import { useNotification } from "../../contexts/NotificationContext.jsx"
import { API_BASE_URL, isDevelopment } from "../../config/apiConfig.js"
import { axiosInstance } from "../../utils/authService.js"
import { formatCairoDateTime, formatCairoDateOnly as formatCairoDateOnlyValue, parseApiDate } from "../../utils/dateTime.js"
import { isEngineer } from "../../utils/roleUtils.js"
import { STATUS_CONSTANTS, StatusHelpers } from "../../utils/statusConstants.js"
import { getEffectiveTaskStatusId } from "../../utils/taskStatus.js"
import { filterTasksForTeam, getTaskAssignmentType } from "../../utils/taskFiltering.js"
import { getTeamSupervisors } from "../../utils/teamSupervisor.js"

const isSameId = (left, right) => left != null && right != null && String(left) === String(right)

const isSubmittedUnreviewedStatus = (statusId) => {
  const num = Number(statusId)
  return (
    num === STATUS_CONSTANTS.TASK_SUBMITTED_ON_TIME ||
    num === STATUS_CONSTANTS.TASK_SUBMITTED_LATE ||
    num === STATUS_CONSTANTS.TASK_RESUBMITTED ||
    num === STATUS_CONSTANTS.TASK_RESUBMITTED_LATE
  )
}

const TEAMS_OVERVIEW_FILTERS_KEY = "teamsOverviewFilters"

const loadSavedFilters = () => {
  try {
    const raw = sessionStorage.getItem(TEAMS_OVERVIEW_FILTERS_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return {
      searchTerm: typeof parsed?.searchTerm === "string" ? parsed.searchTerm : "",
      gradeFilter: typeof parsed?.gradeFilter === "string" ? parsed.gradeFilter : "",
      classFilter: typeof parsed?.classFilter === "string" ? parsed.classFilter : "",
      sortBy: ["default", "missing-desc", "missing-asc"].includes(parsed?.sortBy)
        ? parsed.sortBy
        : "default",
      splitByReview: typeof parsed?.splitByReview === "boolean" ? parsed.splitByReview : true,
    }
  } catch {
    return {
      searchTerm: "",
      gradeFilter: "",
      classFilter: "",
      sortBy: "default",
      splitByReview: true,
    }
  }
}

export const useViewTasks = ({
  initialTeamIdFilter = null,
  currentUserId = null,
  user = null,
}) => {
  const sameId = (left, right) => left != null && right != null && String(left) === String(right)
  const initialFilters = loadSavedFilters()

  const [, setCurrentInitialTeamIdFilter] = useState(initialTeamIdFilter)
  const [searchTerm, setSearchTerm] = useState(initialFilters.searchTerm)
  const [selectedTask, setSelectedTask] = useState(null)
  const [selectedTaskDetails, setSelectedTaskDetails] = useState(null)
  const [feedback, setFeedback] = useState("")
  const [submissions, setSubmissions] = useState([])
  const [tasks, setTasks] = useState([])
  const [grades, setGrades] = useState([])
  const [classes, setClasses] = useState([])
  const [teams, setTeams] = useState([])
  const [reports, setReports] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedTeam, setSelectedTeam] = useState(null)
  const [selectedStudent, setSelectedStudent] = useState(null)
  const [viewMode, setViewMode] = useState("teams") // 'teams', 'tasks', 'team-info', 'student-reports'
  const [confirmingReportId, setConfirmingReportId] = useState(null)
  const [reportStatusFilter, setReportStatusFilter] = useState("all")
  const [submissionLinkModal, setSubmissionLinkModal] = useState({
    isOpen: false,
    submissionData: null,
  })
  const [statusFilter, setStatusFilter] = useState("all")
  const [gradeFilter, setGradeFilter] = useState(initialFilters.gradeFilter)
  const [classFilter, setClassFilter] = useState(initialFilters.classFilter)
  const [sortBy, setSortBy] = useState(initialFilters.sortBy)
  const [splitByReview, setSplitByReview] = useState(initialFilters.splitByReview)
  const [teamIdFilter, setTeamIdFilter] = useState(initialTeamIdFilter || "")
  const [assignedClasses, setAssignedClasses] = useState([])
  const { showSuccess, showError, showWarning } = useNotification()

  useEffect(() => {
    try {
      sessionStorage.setItem(
        TEAMS_OVERVIEW_FILTERS_KEY,
        JSON.stringify({ searchTerm, gradeFilter, classFilter, sortBy, splitByReview })
      )
    } catch {
      // Ignore storage errors
    }
  }, [searchTerm, gradeFilter, classFilter, sortBy, splitByReview])

  const formatCairoDate = (dateString) => {
    return dateString ? formatCairoDateTime(dateString) : "No date"
  }

  const formatCairoDateOnly = (dateString) => {
    return dateString ? formatCairoDateOnlyValue(dateString) : "N/A"
  }

  useEffect(() => {
    if (initialTeamIdFilter) {
      setTeamIdFilter(initialTeamIdFilter)
      setCurrentInitialTeamIdFilter(initialTeamIdFilter)
    }
  }, [initialTeamIdFilter])

  useEffect(() => {
    if (initialTeamIdFilter && teams.length > 0) {
      const team = teams.find((t) => t.id === initialTeamIdFilter)
      if (team) {
        setSelectedTeam(team)
        setViewMode("tasks")
      }
    }
  }, [initialTeamIdFilter, teams])

  const fetchData = async () => {
    setLoading(true)
    try {
      let teamsEndpoint = `${API_BASE_URL}/Teams`
      if (isEngineer(user) && currentUserId) {
        teamsEndpoint = `${API_BASE_URL}/Teams/ByEngineer/${currentUserId}`
      }

      const assignmentsPromise =
        isEngineer(user) && currentUserId
          ? axiosInstance.get(`/Teams/Assignments`)
          : Promise.resolve({ data: [] })

      const [
        submissionsRes,
        tasksRes,
        gradesRes,
        classesRes,
        teamsRes,
        teamMembersRes,
        reportsRes,
        assignmentsRes,
      ] = await Promise.all([
        axiosInstance.get(`/TaskSubmissions`),
        axiosInstance.get(`/AccountTask`),
        axiosInstance.get(`/Grades`),
        axiosInstance.get(`/Class`),
        axiosInstance.get(teamsEndpoint.replace(API_BASE_URL, "")),
        axiosInstance.get(`/TeamMembers`),
        axiosInstance.get(`/Reports`),
        assignmentsPromise,
      ])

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
        isResubmitted: Boolean(t.isResubmitted ?? t.IsResubmitted) || [99, 100].includes(Number(t.resubmissionStatusId ?? t.ResubmissionStatusId)),
        isResubmittedLate: Boolean(t.isResubmittedLate ?? t.IsResubmittedLate) || Number(t.resubmissionStatusId ?? t.ResubmissionStatusId) === 100,
        taskDeadline: t.taskDeadline ?? t.TaskDeadline,
        weekId: t.weekId ?? t.WeekId,
        weekTitle: t.weekTitle ?? t.WeekTitle,
      }))

      const gradesRaw = gradesRes.data
      const gradesList = Array.isArray(gradesRaw)
        ? gradesRaw
        : gradesRaw?.$values
          ? gradesRaw.$values
          : []
      const normalizedGrades = gradesList.map((g) => ({
        id: g.id ?? g.Id,
        gradeName: g.gradeName ?? g.GradeName,
      }))

      const classesRaw = classesRes.data
      const classesList = Array.isArray(classesRaw)
        ? classesRaw
        : classesRaw?.$values
          ? classesRaw.$values
          : []
      const normalizedClasses = classesList.map((c) => ({
        id: c.id ?? c.Id,
        className: c.className ?? c.ClassName,
        gradeId: c.gradeId ?? c.GradeId,
        gradeName: c.gradeName ?? c.GradeName,
      }))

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

      const teamMembersRaw = teamMembersRes.data
      const teamMembersList = Array.isArray(teamMembersRaw)
        ? teamMembersRaw
        : teamMembersRaw?.$values
          ? teamMembersRaw.$values
          : []
      const normalizedTeamMembers = teamMembersList.map((tm) => ({
        id: tm.id ?? tm.Id,
        teamId: tm.teamId ?? tm.TeamId,
        teamMemberAccountId: tm.teamMemberAccountId ?? tm.TeamMemberAccountId,
        teamMemberDescription: tm.teamMemberDescription ?? tm.TeamMemberDescription,
        memberName: tm.memberName ?? tm.MemberName,
        memberEmail: tm.memberEmail ?? tm.MemberEmail,
        classId: tm.classId ?? tm.ClassId,
        gradeId: tm.gradeId ?? tm.GradeId,
      }))

      const teamsRaw = teamsRes.data
      let teamsList = []
      try {
        if (Array.isArray(teamsRaw)) {
          teamsList = teamsRaw
        } else if (teamsRaw && typeof teamsRaw === "object") {
          teamsList =
            teamsRaw.$values ||
            teamsRaw.data ||
            teamsRaw.teams ||
            teamsRaw.results ||
            teamsRaw.items ||
            []
          if (!Array.isArray(teamsList)) {
            const keys = Object.keys(teamsRaw)
            if (keys.length > 0 && keys.every((key) => !isNaN(key))) {
              teamsList = Object.values(teamsRaw)
            }
          }
        }
      } catch (error) {
        if (isDevelopment()) {
          console.error("Error extracting teams list:", error)
        }
        teamsList = []
      }

      if (!Array.isArray(teamsList)) {
        teamsList = []
      }

      const normalizedTeams = teamsList.map((t) => {
        const classInfo = normalizedClasses.find((c) => c.id === (t.classId ?? t.ClassId))
        const teamMembers = normalizedTeamMembers
          .filter((tm) => sameId(tm.teamId, t.teamId ?? t.id ?? t.Id))
          .map((tm) => {
            const memberReports = normalizedReports.filter(
              (r) =>
                r.submitterAccountId === tm.teamMemberAccountId &&
                r.statusId !== STATUS_CONSTANTS.REPORT_CONFIRMED
            )
            return {
              id: tm.teamMemberAccountId,
              fullName: tm.memberName || `Member ${tm.teamMemberAccountId}`,
              email: tm.memberEmail || "",
              role: tm.teamMemberDescription || "Team Member",
              reportsCount: memberReports.length,
            }
          })

        const teamGradeId = t.gradeId || t.GradeId || classInfo?.gradeId || classInfo?.GradeId
        const teamGradeName =
          t.gradeName || t.GradeName || classInfo?.gradeName || classInfo?.GradeName

        return {
          id: t.teamId ?? t.id ?? t.Id,
          teamName: t.teamName ?? t.TeamName,
          projectName: t.projectName ?? t.ProjectName ?? null,
          classId: t.classId ?? t.ClassId,
          className: t.className ?? t.ClassName,
          gradeId: teamGradeId,
          gradeName: teamGradeName,
          teamMembers,
          teamLeaderAccountId: t.teamLeaderAccountId ?? t.TeamLeaderAccountId ?? null,
          SupervisorAccountId:
            t.SupervisorAccountId ?? t.supervisorAccountId ?? t.supervisorAccountId ?? null,
        }
      })

      let normalizedAssignments = []
      try {
        const assignmentsRaw = assignmentsRes?.data
        const assignmentsList = Array.isArray(assignmentsRaw)
          ? assignmentsRaw
          : assignmentsRaw?.$values
            ? assignmentsRaw.$values
            : []
        normalizedAssignments = assignmentsList.map((a) => ({
          accountId: a.accountId ?? a.AccountId,
          assignedClassId: a.assignedClassId ?? a.AssignedClassId,
        }))
      } catch {
        if (isDevelopment()) {
          console.warn("Assignments processing failed or not available")
        }
      }

      if (isEngineer(user) && currentUserId) {
        const assignedIdsSet = new Set(
          normalizedAssignments
            .filter((a) => Number(a.accountId) === Number(currentUserId))
            .map((a) => a.assignedClassId)
            .filter(Boolean)
        )
        const assignedClassesFromAll = normalizedClasses.filter((c) =>
          assignedIdsSet.has(c.id)
        )
        setAssignedClasses(assignedClassesFromAll)
      } else {
        setAssignedClasses([])
      }

      setSubmissions(normalizedSubmissions)
      setTasks(normalizedTasks)
      setGrades(normalizedGrades)
      setClasses(normalizedClasses)
      setTeams(normalizedTeams)
      setReports(normalizedReports)
    } catch (e) {
      if (isDevelopment()) {
        console.error("Failed to load data", e)
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [user, currentUserId])

  const getStatusText = (
    statusId,
    deadline = null,
    isPendingTask = false,
    isLate = false,
    submittedDate = null
  ) => {
    return StatusHelpers.getStatusText(statusId, deadline, isPendingTask, isLate, submittedDate)
  }

  const getStatusColor = (
    statusId,
    deadline = null,
    isPendingTask = false,
    isLate = false
  ) => {
    return StatusHelpers.getStatusColor(statusId, deadline, isPendingTask, isLate)
  }

  const getTasksForTeam = (teamId) => {
    if (!teams || teams.length === 0 || !tasks || tasks.length === 0) return []

    const team = teams.find((t) => sameId(t.id, teamId))
    if (!team) return []

    const teamTasks = filterTasksForTeam(tasks, team)

    return teamTasks.map((task) => {
      const submission = submissions.find(
        (s) => sameId(s.taskId, task.id) && sameId(s.teamId, team.id)
      )

      return {
        ...task,
        submissionId: submission?.id || null,
        taskId: task.id,
        taskName: task.taskName || `Task #${task.id}`,
        taskDescription: task.taskDescription || "",
        taskDeadline: task.taskDeadline || null,
        gradeName: team.gradeName || "",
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
  }

  const getTeamStats = (teamId) => {
    const teamTasks = getTasksForTeam(teamId)

    const completed = teamTasks.filter(
      (task) =>
        !task.isPendingTask &&
        (Number(task.statusId) === STATUS_CONSTANTS.TASK_COMPLETED ||
          Number(task.statusId) === STATUS_CONSTANTS.TASK_COMPLETED_LATE)
    ).length
    const submitted = teamTasks.filter(
      (task) => !task.isPendingTask && isSubmittedUnreviewedStatus(task.statusId)
    ).length
    const rejected = teamTasks.filter(
      (task) => !task.isPendingTask && Number(task.statusId) === STATUS_CONSTANTS.TASK_REJECTED
    ).length
    const pending = teamTasks.filter(
      (task) =>
        Number(task.statusId) === STATUS_CONSTANTS.TASK_PENDING || task.isPendingTask
    ).length
    const submittedLate = teamTasks.filter(
      (task) => Number(task.statusId) === STATUS_CONSTANTS.TASK_SUBMITTED_LATE
    ).length
    const completedLate = teamTasks.filter(
      (task) => Number(task.statusId) === STATUS_CONSTANTS.TASK_COMPLETED_LATE
    ).length

    const overdue = teamTasks.filter((task) => {
      if (task.isPendingTask) {
        return task.isLate || false
      }
      if (
        Number(task.statusId) === STATUS_CONSTANTS.TASK_SUBMITTED_ON_TIME ||
        Number(task.statusId) === STATUS_CONSTANTS.TASK_COMPLETED
      ) {
        return task.isLate || false
      }
      if (
        Number(task.statusId) === STATUS_CONSTANTS.TASK_SUBMITTED_LATE ||
        Number(task.statusId) === STATUS_CONSTANTS.TASK_COMPLETED_LATE
      ) {
        return true
      }
      return false
    }).length

    const nowMs = Date.now()
    const missing = teamTasks.filter((task) => {
      if (!task.isPendingTask || !task.taskDeadline) return false
      const deadline = parseApiDate(task.taskDeadline)
      return Boolean(deadline && nowMs > deadline.getTime())
    }).length

    const total = teamTasks.length

    return {
      completed,
      submitted,
      rejected,
      pending,
      submittedLate,
      completedLate,
      overdue,
      missing,
      total,
    }
  }

  const filteredTeams = useMemo(() => {
    const engineerUser = isEngineer(user)
    const matched = teams.filter((team) => {
      const matchesGrade =
        engineerUser ||
        String(gradeFilter || "").trim().length === 0 ||
        (team.gradeName || "")
          .toLowerCase()
          .includes(String(gradeFilter || "").toLowerCase())

      const matchesClass =
        engineerUser ||
        String(classFilter || "").trim().length === 0 ||
        (team.className || "")
          .toLowerCase()
          .includes(String(classFilter || "").toLowerCase())

      const matchesSearch =
        String(searchTerm || "").trim().length === 0 ||
        (team.teamName || "")
          .toLowerCase()
          .includes(String(searchTerm || "").toLowerCase()) ||
        (team.className || "")
          .toLowerCase()
          .includes(String(searchTerm || "").toLowerCase()) ||
        (team.gradeName || "")
          .toLowerCase()
          .includes(String(searchTerm || "").toLowerCase())

      return matchesGrade && matchesClass && matchesSearch
    })

    const unreviewedCountByTeamId = new Map()
    const missingCountByTeamId = new Map()
    const nowMs = Date.now()
    matched.forEach((team) => {
      const scopedTasks = filterTasksForTeam(tasks, team)
      let unreviewedCount = 0
      let missingCount = 0
      scopedTasks.forEach((task) => {
        const submission = submissions.find(
          (s) => isSameId(s.taskId, task.id) && isSameId(s.teamId, team.id)
        )
        if (submission) {
          const effectiveStatusId = getEffectiveTaskStatusId(task, submission)
          if (isSubmittedUnreviewedStatus(effectiveStatusId)) {
            unreviewedCount += 1
          }
        } else if (task.taskDeadline) {
          const deadline = parseApiDate(task.taskDeadline)
          if (deadline && nowMs > deadline.getTime()) {
            missingCount += 1
          }
        }
      })
      unreviewedCountByTeamId.set(String(team.id), unreviewedCount)
      missingCountByTeamId.set(String(team.id), missingCount)
    })

    return [...matched].sort((a, b) => {
      const aSubmitted = unreviewedCountByTeamId.get(String(a.id)) || 0
      const bSubmitted = unreviewedCountByTeamId.get(String(b.id)) || 0
      const aMissing = missingCountByTeamId.get(String(a.id)) || 0
      const bMissing = missingCountByTeamId.get(String(b.id)) || 0

      if (splitByReview || sortBy === "default") {
        if ((bSubmitted > 0) !== (aSubmitted > 0)) {
          return bSubmitted > 0 ? 1 : -1
        }
      }

      if (sortBy === "missing-desc") {
        if (bMissing !== aMissing) return bMissing - aMissing
        if (bSubmitted !== aSubmitted) return bSubmitted - aSubmitted
        return 0
      }

      if (sortBy === "missing-asc") {
        if (aMissing !== bMissing) return aMissing - bMissing
        if (bSubmitted !== aSubmitted) return bSubmitted - aSubmitted
        return 0
      }

      if (bSubmitted !== aSubmitted) {
        return bSubmitted - aSubmitted
      }
      return 0
    })
  }, [teams, tasks, submissions, gradeFilter, classFilter, searchTerm, sortBy, splitByReview, user])

  const rawTeamTasks = selectedTeam ? getTasksForTeam(selectedTeam.id) : []
  const teamTasks = rawTeamTasks.filter((task) => {
    if (!statusFilter || statusFilter === "all") return true
    if (statusFilter === "pending") {
      return (
        Number(task.statusId) === STATUS_CONSTANTS.TASK_PENDING ||
        task.isPendingTask
      )
    }
    if (statusFilter === "submitted") {
      return !task.isPendingTask && isSubmittedUnreviewedStatus(task.statusId)
    }
    if (statusFilter === "rejected") {
      return !task.isPendingTask && Number(task.statusId) === STATUS_CONSTANTS.TASK_REJECTED
    }
    if (statusFilter === "completed") {
      return (
        !task.isPendingTask &&
        (Number(task.statusId) === STATUS_CONSTANTS.TASK_COMPLETED ||
          Number(task.statusId) === STATUS_CONSTANTS.TASK_COMPLETED_LATE)
      )
    }
    return true
  })

  const handleMarkCompleted = async (submissionId, feedbackText = "") => {
    try {
      const trimmedFeedback = String(feedbackText || feedback || "").trim()
      const currentSub = submissions.find((s) => s.id === submissionId)
      const res = await axiosInstance.post(
        `/TaskSubmissions/${submissionId}/review`,
        trimmedFeedback ? { Feedback: trimmedFeedback } : {}
      )
      if (trimmedFeedback) {
        await axiosInstance.post(`/TaskSubmissions/${submissionId}/feedback`, {
          Feedback: trimmedFeedback,
        }).catch(() => {})
      }
      const isLate = res.data?.isCompletedLate ?? (Number(currentSub?.statusId) === STATUS_CONSTANTS.TASK_SUBMITTED_LATE)
      const targetStatusId = isLate ? STATUS_CONSTANTS.TASK_COMPLETED_LATE : STATUS_CONSTANTS.TASK_COMPLETED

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
      setFeedback("")
      setSelectedTask(null)
      showSuccess("Task Completed", "Task marked as completed!")
      return true
    } catch (e) {
      if (isDevelopment()) {
        console.error("Failed to mark completed", e)
      }
      showError("Review Failed", e.response?.data?.message || "Failed to mark task as completed")
      return false
    }
  }

  const handleRejectTask = async (submissionId, feedbackText = "") => {
    const trimmedFeedback = String(feedbackText || "").trim()
    if (!trimmedFeedback) {
      showError("Feedback Required", "Please provide feedback explaining why this task is rejected.")
      return false
    }

    try {
      const currentSubmission = submissions.find((s) => s.id === submissionId)
      if (!currentSubmission) {
        showError("Submission Not Found", "Submission not found!")
        return false
      }

      await axiosInstance.post(`/TaskSubmissions/${submissionId}/reject`, {
        Feedback: trimmedFeedback,
      })
      await axiosInstance.post(`/TaskSubmissions/${submissionId}/feedback`, {
        Feedback: trimmedFeedback,
      })

      setSubmissions((prev) =>
        prev.map((s) =>
          s.id === submissionId
            ? { ...s, statusId: STATUS_CONSTANTS.TASK_REJECTED, feedback: trimmedFeedback }
            : s
        )
      )
      setSelectedTask(null)
      showSuccess("Task Rejected", "Task rejected successfully!")
      return true
    } catch (e) {
      showError("Rejection Failed", `Failed to reject task: ${e.response?.data?.message || e.response?.data || e.message}`)
      setSelectedTask(null)
      return false
    }
  }

  const handleAddFeedback = async (submissionId, feedbackText) => {
    try {
      await axiosInstance.post(`/TaskSubmissions/${submissionId}/feedback`, {
        Feedback: feedbackText,
      })

      setSubmissions((prev) =>
        prev.map((s) => (s.id === submissionId ? { ...s, feedback: feedbackText } : s))
      )
      setFeedback("")
      setSelectedTask(null)
      showSuccess("Feedback Added", "Feedback added successfully!")
    } catch (e) {
      showError("Feedback Failed", `Failed to add feedback: ${e.response?.data || e.message}`)
      setSelectedTask(null)
    }
  }

  const handleTeamClick = (team) => {
    setSelectedTeam(team)
    setViewMode("tasks")
    setTeamIdFilter(team.id)
  }

  const fetchTeamInfo = async (teamId) => {
    try {
      const { data: team } = await axiosInstance.get(`/Teams/${teamId}`)
      if (!team) return { reviewers: [], supervisor: null }

      const classId = team.classId ?? team.ClassId
      if (!classId) return { reviewers: [], supervisor: getTeamSupervisors(team) }

      const reviewersResponse = await axiosInstance.get(`/Account/Reviewers/ByClass/${classId}`)
      const reviewersData = reviewersResponse.data
      const reviewersList = Array.isArray(reviewersData)
        ? reviewersData
        : reviewersData?.$values || []

      const reviewers = reviewersList.map((reviewer) => ({
        id: reviewer.accountId,
        fullName: reviewer.fullNameEn || reviewer.fullNameAr || "Engineer",
        role: "Engineer",
      }))

      return { reviewers, supervisor: getTeamSupervisors(team) }
    } catch {
      return { reviewers: [], supervisor: null }
    }
  }

  const handleTeamInfoClick = async (team) => {
    const teamInfo = await fetchTeamInfo(team.id)
    setSelectedTeam({
      ...team,
      reviewers: teamInfo.reviewers,
      supervisor: teamInfo.supervisor,
    })
    setViewMode("team-info")
  }

  const getStudentReports = (studentId) => {
    return reports.filter((report) => report.submitterAccountId === studentId)
  }

  const handleViewStudentReports = (student) => {
    setSelectedStudent(student)
    setViewMode("student-reports")
  }

  const handleBackToTeamInfo = () => {
    setSelectedStudent(null)
    setViewMode("team-info")
  }

  const handleBackToTeams = () => {
    setSelectedTeam(null)
    setSelectedStudent(null)
    setViewMode("teams")
  }

  const handleCloseSubmissionLinkModal = () => {
    setSubmissionLinkModal({
      isOpen: false,
      submissionData: null,
    })
  }

  const handleOpenTaskDetails = (task) => {
    const team = teams.find((item) => Number(item.id) === Number(task.teamId)) || selectedTeam

    setSelectedTaskDetails({
      id: task.id,
      taskId: task.taskId || task.id,
      title: task.taskName || task.name || `Task ${task.id ?? "N/A"}`,
      description: task.taskDescription || task.description || "",
      teamId: task.teamId || team?.id || null,
      teamName: team?.teamName || null,
      className: task.className || team?.className || null,
      gradeName: task.gradeName || team?.gradeName || null,
      assignmentType: getTaskAssignmentType(task),
      statusLabel: getStatusText(
        task.statusId,
        task.taskDeadline,
        task.isPendingTask,
        task.isLate,
        task.submittedDate
      ),
      deadlineText: task.taskDeadline ? formatCairoDate(task.taskDeadline) : "Not specified",
      submittedDateText: task.submittedDate
        ? formatCairoDate(task.submittedDate)
        : "Not submitted yet",
      submissionLink: task.glink || "",
      note: task.note || "",
      feedback: task.feedback || "",
    })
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
        setReports((prevReports) =>
          prevReports.map((report) =>
            report.id === reportId
              ? { ...report, statusId: STATUS_CONSTANTS.REPORT_CONFIRMED, status: "Confirmed" }
              : report
          )
        )

        setTeams((prevTeams) =>
          prevTeams.map((team) => ({
            ...team,
            teamMembers: team.teamMembers.map((member) => {
              if (member.id === reportToUpdate.submitterAccountId) {
                const updatedReports = reports.map((r) =>
                  r.id === reportId
                    ? { ...r, statusId: STATUS_CONSTANTS.REPORT_CONFIRMED, status: "Confirmed" }
                    : r
                )
                const memberReports = updatedReports.filter(
                  (r) => r.submitterAccountId === member.id
                )
                return {
                  ...member,
                  reportsCount: memberReports.length,
                }
              }
              return member
            }),
          }))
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

  return {
    sameId,
    searchTerm,
    setSearchTerm,
    selectedTask,
    setSelectedTask,
    selectedTaskDetails,
    setSelectedTaskDetails,
    feedback,
    setFeedback,
    submissions,
    setSubmissions,
    tasks,
    setTasks,
    grades,
    setGrades,
    classes,
    setClasses,
    teams,
    setTeams,
    reports,
    setReports,
    loading,
    selectedTeam,
    setSelectedTeam,
    selectedStudent,
    setSelectedStudent,
    viewMode,
    setViewMode,
    confirmingReportId,
    setConfirmingReportId,
    reportStatusFilter,
    setReportStatusFilter,
    submissionLinkModal,
    setSubmissionLinkModal,
    statusFilter,
    setStatusFilter,
    gradeFilter,
    setGradeFilter,
    classFilter,
    setClassFilter,
    sortBy,
    setSortBy,
    splitByReview,
    setSplitByReview,
    teamIdFilter,
    setTeamIdFilter,
    assignedClasses,
    fetchData,
    showSuccess,
    showError,
    showWarning,
    formatCairoDate,
    formatCairoDateOnly,
    getStatusText,
    getStatusColor,
    getTeamStats,
    filteredTeams,
    teamTasks,
    handleMarkCompleted,
    handleRejectTask,
    handleAddFeedback,
    handleTeamClick,
    handleTeamInfoClick,
    getStudentReports,
    handleViewStudentReports,
    handleBackToTeamInfo,
    handleBackToTeams,
    handleCloseSubmissionLinkModal,
    handleOpenTaskDetails,
    handleConfirmSingleReport,
  }
}
