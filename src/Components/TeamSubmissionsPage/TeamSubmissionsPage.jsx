import { useState, useEffect } from "react"
import { FileText, Loader2, Send, Check, X, Users, BookOpen, Search, MessageSquare, Filter, Pencil, RotateCcw } from "lucide-react"
import { useNotification } from "../../contexts/NotificationContext"
import { API_BASE_URL, isDevelopment } from '../../config/apiConfig.js'
import { axiosInstance } from '../../utils/authService'
import { isEngineer, isReviewer } from "../../utils/roleUtils"
import { getTaskAssignmentType } from "../../utils/taskFiltering"
import TaskDetailsDialog from "../TaskDetailsDialog/TaskDetailsDialog"
import { formatCairoDateTime } from "../../utils/dateTime"

const TeamSubmissionsPage = ({ user = null, currentUserId = null }) => {
  const [loading, setLoading] = useState(true)
  const [submissions, setSubmissions] = useState([])
  const [tasks, setTasks] = useState([])
  const [teams, setTeams] = useState([])
  const [grades, setGrades] = useState([])
  const [submitting, setSubmitting] = useState(false)
  const [selectedSubmission, setSelectedSubmission] = useState(null)
  const [feedbackText, setFeedbackText] = useState("")
  const [showFeedbackModal, setShowFeedbackModal] = useState(false)
  const [showRejectConfirm, setShowRejectConfirm] = useState(false)
  const [submissionToReject, setSubmissionToReject] = useState(null)
  const [rejectFeedback, setRejectFeedback] = useState("")
  const [showEditDecisionModal, setShowEditDecisionModal] = useState(false)
  const [submissionToEdit, setSubmissionToEdit] = useState(null)
  const [editDecisionStatus, setEditDecisionStatus] = useState("completed")
  const [editDecisionFeedback, setEditDecisionFeedback] = useState("")
  const [selectedTaskDetails, setSelectedTaskDetails] = useState(null)
  const [filterGrade, setFilterGrade] = useState("")
  const [filterTask, setFilterTask] = useState("")
  const [filterStatus, setFilterStatus] = useState("")
  const [filterTeam, setFilterTeam] = useState("")
  const [searchTerm, setSearchTerm] = useState("")

  const [assignedClasses, setAssignedClasses] = useState([])
  const { showSuccess, showError } = useNotification()

  useEffect(() => {
    fetchData()
  }, [user, currentUserId])

  const fetchData = async () => {
    setLoading(true)
    try {
      let teamsEndpoint = `${API_BASE_URL}/Teams`
      if ((isEngineer(user) || isReviewer(user)) && currentUserId) {
        teamsEndpoint = `${API_BASE_URL}/Teams/ByEngineer/${currentUserId}`
      }

      const [submissionsRes, tasksRes, teamsRes, gradesRes] = await Promise.all([
        axiosInstance.get(`/TaskSubmissions`),
        axiosInstance.get(`/AccountTask`),
        axiosInstance.get(teamsEndpoint.replace(API_BASE_URL, '')),
        axiosInstance.get(`/Grades`)
      ])

      const submissionsRaw = submissionsRes.data
      const submissionsList = Array.isArray(submissionsRaw) ? submissionsRaw : submissionsRaw?.$values ? submissionsRaw.$values : []
      setSubmissions(submissionsList)

      const tasksRaw = tasksRes.data
      const tasksList = Array.isArray(tasksRaw) ? tasksRaw : tasksRaw?.$values ? tasksRaw.$values : []
      setTasks(tasksList)

      const teamsRaw = teamsRes.data
      const teamsList = Array.isArray(teamsRaw) ? teamsRaw : teamsRaw?.$values ? teamsRaw.$values : []
      setTeams(teamsList)

      if ((isEngineer(user) || isReviewer(user)) && currentUserId) {
        const uniqueClasses = new Map()
        teamsList.forEach(team => {
          if (team.classId && !uniqueClasses.has(team.classId)) {
            uniqueClasses.set(team.classId, {
              classId: team.classId,
              className: team.className,
              gradeId: team.gradeId,
              gradeName: team.gradeName
            })
          }
        })
        setAssignedClasses(Array.from(uniqueClasses.values()))
      }

      const gradesRaw = gradesRes.data
      const gradesList = Array.isArray(gradesRaw) ? gradesRaw : gradesRaw?.$values ? gradesRaw.$values : []
      setGrades(gradesList)

    } catch (err) {
      if (isDevelopment() === 'development') {
        console.error("Error loading data:", err)
      }
      showError("Failed to load submissions data")
    } finally {
      setLoading(false)
    }
  }

  const getFilteredSubmissions = () => {
    let filtered = [...submissions]

    if (isEngineer(user) || isReviewer(user)) {
      const assignedTeamIds = teams
        .filter(t => t.classId && assignedClasses.some(ac => Number(ac.classId) === Number(t.classId)))
        .map(t => t.id)
      
      if (isDevelopment() === 'development') {
        console.log("TeamSubmissionsPage - Assigned team IDs:", assignedTeamIds)
        console.log("TeamSubmissionsPage - Assigned classes:", assignedClasses)
        console.log("TeamSubmissionsPage - Teams:", teams.map(t => ({ id: t.id, classId: t.classId, teamName: t.teamName })))
      }
      
      filtered = filtered.filter(s => assignedTeamIds.includes(Number(s.teamId)))
    }

    if (filterTeam) {
      filtered = filtered.filter(s => s.teamId === Number(filterTeam))
    }

    if (filterGrade) {
      filtered = filtered.filter(s => s.gradeId === Number(filterGrade))
    }

    if (filterTask) {
      filtered = filtered.filter(s => s.taskId === Number(filterTask))
    }

    if (filterStatus) {
      filtered = filtered.filter(s => s.statusId === Number(filterStatus))
    }

    if (searchTerm) {
      const term = searchTerm.toLowerCase()
      filtered = filtered.filter(s => {
        const team = teams.find(t => t.id === s.teamId)
        const task = tasks.find(t => t.id === s.taskId)
        const teamName = team?.teamName?.toLowerCase() || ""
        const taskName = task?.taskName?.toLowerCase() || ""
        const leaderName = s.teamLeaderName?.toLowerCase() || ""
        return teamName.includes(term) || taskName.includes(term) || leaderName.includes(term)
      })
    }

    return filtered
  }

  const getTaskName = (taskId) => {
    const task = tasks.find(t => t.id === taskId || t.Id === taskId)
    return task ? (task.taskName || task.TaskName) : `Task ${taskId}`
  }

  const getTeamName = (teamId) => {
    const team = teams.find(t => t.id === teamId || t.Id === teamId)
    return team ? (team.teamName || team.TeamName) : `Team ${teamId}`
  }

  const getGradeName = (gradeId) => {
    const grade = grades.find(g => g.id === gradeId || g.Id === gradeId)
    return grade ? (grade.gradeName || grade.GradeName) : `Grade ${gradeId}`
  }

  const getStatusInfo = (statusId) => {
    const statusMap = {
      1: { label: "Pending", color: "text-amber-700", bg: "bg-amber-100" },
      2: { label: "In Progress", color: "text-blue-700", bg: "bg-blue-100" },
      10: { label: "Submitted", color: "text-cyan-700", bg: "bg-cyan-100" },
      11: { label: "Submitted Late", color: "text-orange-700", bg: "bg-orange-100" },
      12: { label: "Completed", color: "text-emerald-700", bg: "bg-emerald-100" },
      13: { label: "Completed Late", color: "text-purple-700", bg: "bg-purple-100" },
      6: { label: "Rejected", color: "text-red-700", bg: "bg-red-100" },
    }
    return statusMap[statusId] || { label: `Status ${statusId}`, color: "text-gray-700", bg: "bg-gray-100" }
  }

  const formatDate = (dateString) => {
    if (!dateString) return "N/A"
    try {
      return formatCairoDateTime(dateString)
    } catch {
      return "Invalid date"
    }
  }

  const handleOpenFeedback = (submission) => {
    setSelectedSubmission(submission)
    setFeedbackText(submission.feedback || "")
    setShowFeedbackModal(true)
  }

  const handleSubmitFeedback = async () => {
    if (!selectedSubmission) return
    setSubmitting(true)
    try {
      await axiosInstance.post(`/TaskSubmissions/${selectedSubmission.taskSubmissionId}/feedback`, {
        Feedback: feedbackText
      })
      showSuccess("Feedback Sent", "Feedback has been added successfully!")
      setShowFeedbackModal(false)
      setSelectedSubmission(null)
      setFeedbackText("")
      await fetchData()
    } catch (err) {
      if (isDevelopment() === 'development') {
        console.error("Error sending feedback:", err)
      }
      showError("Failed to send feedback")
    } finally {
      setSubmitting(false)
    }
  }

  const handleMarkCompleted = async (submissionId) => {
    setSubmitting(true)
    try {
      await axiosInstance.post(`/TaskSubmissions/${submissionId}/review`, {
        Feedback: null
      })
      showSuccess("Marked Completed", "Submission has been accepted and marked as completed!")
      await fetchData()
    } catch (err) {
      if (isDevelopment() === 'development') {
        console.error("Error marking completed:", err)
      }
      showError("Failed to update submission")
    } finally {
      setSubmitting(false)
    }
  }

  const handleOpenReject = (submission) => {
    setSubmissionToReject(submission)
    setRejectFeedback(submission.feedback || "")
    setShowRejectConfirm(true)
  }

  const confirmReject = async () => {
    if (!submissionToReject) return
    const submissionId = submissionToReject.taskSubmissionId || submissionToReject
    setSubmitting(true)
    try {
      await axiosInstance.post(`/TaskSubmissions/${submissionId}/reject`, {
        Feedback: rejectFeedback || null
      })
      showSuccess("Rejected", "Submission rejected. Resubmission is now open for the team leader.")
      await fetchData()
    } catch (err) {
      if (isDevelopment() === 'development') {
        console.error("Error rejecting:", err)
      }
      showError("Failed to reject submission")
    } finally {
      setSubmitting(false)
      setShowRejectConfirm(false)
      setSubmissionToReject(null)
      setRejectFeedback("")
    }
  }

  const cancelReject = () => {
    setShowRejectConfirm(false)
    setSubmissionToReject(null)
    setRejectFeedback("")
  }

  const handleOpenEditDecision = (submission) => {
    setSubmissionToEdit(submission)
    if (submission.statusId === 12 || submission.statusId === 13) {
      setEditDecisionStatus("completed")
    } else if (submission.statusId === 6) {
      setEditDecisionStatus("rejected")
    } else {
      setEditDecisionStatus("submitted")
    }
    setEditDecisionFeedback(submission.feedback || "")
    setShowEditDecisionModal(true)
  }

  const handleSaveEditDecision = async () => {
    if (!submissionToEdit) return
    setSubmitting(true)
    try {
      const submissionId = submissionToEdit.taskSubmissionId

      if (editDecisionStatus === "completed") {
        await axiosInstance.post(`/TaskSubmissions/${submissionId}/review`, {
          Feedback: editDecisionFeedback || null,
        })
        showSuccess("Decision Updated", "Submission has been accepted and marked as completed!")
      } else if (editDecisionStatus === "rejected") {
        await axiosInstance.post(`/TaskSubmissions/${submissionId}/reject`, {
          Feedback: editDecisionFeedback || null,
        })
        showSuccess("Decision Updated", "Submission has been rejected. Resubmission is open for the team leader.")
      } else {
        const isLate = submissionToEdit.statusId === 13 ||
                       submissionToEdit.statusId === 11 ||
                       submissionToEdit.resubmissionStatusId === 100
        const targetStatus = isLate ? 11 : 10
        await axiosInstance.put(`/TaskSubmissions/${submissionId}/status`, {
          statusId: targetStatus,
          Feedback: editDecisionFeedback || null,
        })
        showSuccess("Decision Updated", "Submission has been reverted to Submitted (Pending Review).")
      }

      setShowEditDecisionModal(false)
      setSubmissionToEdit(null)
      setEditDecisionFeedback("")
      await fetchData()
    } catch (err) {
      if (isDevelopment() === 'development') {
        console.error("Error updating decision:", err)
      }
      showError(err.response?.data?.message || "Failed to update decision")
    } finally {
      setSubmitting(false)
    }
  }

  const cancelEditDecision = () => {
    setShowEditDecisionModal(false)
    setSubmissionToEdit(null)
    setEditDecisionFeedback("")
  }

  const handleOpenTaskDetails = (submission) => {
    const task = tasks.find((item) => Number(item.id ?? item.Id) === Number(submission.taskId))
    const team = teams.find((item) => Number(item.id ?? item.Id) === Number(submission.teamId))
    const statusInfo = getStatusInfo(submission.statusId)

    setSelectedTaskDetails({
      id: task?.id ?? task?.Id ?? submission.taskId,
      taskId: task?.id ?? task?.Id ?? submission.taskId,
      title: task?.taskName || task?.TaskName || `Task ${submission.taskId}`,
      description: task?.taskDescription || task?.TaskDescription || "",
      teamId: submission.teamId,
      teamName: team?.teamName || team?.TeamName || `Team ${submission.teamId}`,
      className: team?.className || team?.ClassName || "N/A",
      gradeName: getGradeName(submission.gradeId),
      teamLeaderName: submission.teamLeaderName || submission.TeamLeaderName || "",
      assignmentType: task ? getTaskAssignmentType({
        assignedToId: task.assignedToId ?? task.AssignedToId,
        gradeId: task.gradeId ?? task.GradeId,
        classId: task.classId ?? task.ClassId,
        teamId: task.teamId ?? task.TeamId,
      }) : null,
      statusLabel: statusInfo.label,
      deadlineText: task?.taskDeadline || task?.TaskDeadline ? formatDate(task.taskDeadline || task.TaskDeadline) : "Not specified",
      submittedDateText: submission.createdAt || submission.CreatedAt || submission.submittedDate || submission.SubmittedDate
        ? formatDate(submission.createdAt || submission.CreatedAt || submission.submittedDate || submission.SubmittedDate)
        : "Not submitted yet",
      submissionLink: submission.glink || submission.Glink || "",
      note: submission.note || submission.Note || "",
      feedback: submission.feedback || submission.Feedback || "",
    })
  }

  const getAvailableTeams = () => {
    if (isEngineer(user) || isReviewer(user)) {
      return teams.filter(t => assignedClasses.some(ac => ac.classId === t.classId))
    }
    return teams
  }

  const getAvailableGrades = () => {
    if (isEngineer(user) || isReviewer(user)) {
      const assignedGradeIds = assignedClasses.map(ac => ac.gradeId).filter(Boolean)
      return grades.filter(g => assignedGradeIds.includes(g.id))
    }
    return grades
  }

  const getAvailableTasks = () => {
    let filteredTasks = tasks
    if (isEngineer(user) || isReviewer(user)) {
      const assignedGradeIds = assignedClasses.map(ac => ac.gradeId).filter(Boolean)
      filteredTasks = tasks.filter(t => t.gradeId && assignedGradeIds.includes(t.gradeId))
    }
    if (filterGrade) {
      filteredTasks = filteredTasks.filter(t => t.gradeId === Number(filterGrade))
    }
    return filteredTasks
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-4 text-gray-500">
        <Loader2 className="w-8 h-8 animate-spin" />
        <p>Loading submissions...</p>
      </div>
    )
  }

  return (
    <div className="team-submissions-page flex-1 p-6 bg-gray-100 min-w-0 overflow-x-hidden animate-fadeIn">
      <div className="mb-8 animate-fadeInDown">
        <h1 className="text-2xl font-bold text-gray-800 mb-2">Teams Submissions</h1>
        <p className="text-gray-600">
          {(isEngineer(user) || isReviewer(user))
            ? `Review submissions from your assigned class (${assignedClasses.map(ac => ac.className).join(', ')})`
            : "Review and provide feedback on all team submissions"
          }
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-4 mb-6 p-4 bg-white rounded-lg shadow-sm border border-gray-200">
        {(isEngineer(user) || isReviewer(user)) && assignedClasses.length > 0 && (
          <div className="w-full flex items-center gap-2 px-3 py-2 bg-blue-50 border border-blue-200 rounded-md text-sm text-blue-700 mb-2">
            <BookOpen className="w-4 h-4" />
            <span>Showing submissions for: <strong>{assignedClasses.map(ac => ac.className).join(', ')}</strong></span>
          </div>
        )}

        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-gray-500" />
          <label className="text-sm font-medium text-gray-700">Team:</label>
          <select
            className="px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
            value={filterTeam}
            onChange={(e) => setFilterTeam(e.target.value)}
          >
            <option value="">All Teams</option>
            {getAvailableTeams().map(team => (
              <option key={team.id} value={team.id}>{team.teamName}</option>
            ))}
          </select>
        </div>

        {!(isEngineer(user) || isReviewer(user)) && (
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-gray-500" />
            <label className="text-sm font-medium text-gray-700">Grade:</label>
            <select
              className="px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
              value={filterGrade}
              onChange={(e) => setFilterGrade(e.target.value)}
            >
              <option value="">All Grades</option>
              {getAvailableGrades().map(grade => (
                <option key={grade.id} value={grade.id}>{grade.gradeName}</option>
              ))}
            </select>
          </div>
        )}

        {!(isEngineer(user) || isReviewer(user)) && (
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-gray-500" />
            <label className="text-sm font-medium text-gray-700">Task:</label>
            <select
              className="px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
              value={filterTask}
              onChange={(e) => setFilterTask(e.target.value)}
            >
              <option value="">All Tasks</option>
              {getAvailableTasks().map(task => (
                <option key={task.id} value={task.id}>{task.taskName}</option>
              ))}
            </select>
          </div>
        )}

        <div className="flex items-center gap-2">
          <Check className="w-4 h-4 text-gray-500" />
          <label className="text-sm font-medium text-gray-700">Status:</label>
          <select
            className="px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="1">Pending</option>
            <option value="2">In Progress</option>
            <option value="10">Submitted</option>
            <option value="11">Submitted Late</option>
            <option value="12">Completed</option>
            <option value="13">Completed Late</option>
            <option value="6">Rejected</option>
          </select>
        </div>

        <div className="flex items-center gap-2 flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-gray-500" />
          <input
            type="text"
            placeholder="Search by team, task, or leader..."
            className="flex-1 px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      {/* Content */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        {getFilteredSubmissions().length === 0 ? (
          <div className="flex flex-col items-center justify-center min-h-[300px] text-gray-400 gap-4">
            <FileText className="w-12 h-12" />
            <p>No submissions found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Team</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Task</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Grade</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Class</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Team Leader</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Submitted</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Feedback</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {getFilteredSubmissions().map(submission => {
                  const statusInfo = getStatusInfo(submission.statusId)
                  const resubmissionLabel = submission.isResubmitted || [99, 100].includes(Number(submission.resubmissionStatusId))
                    ? (Number(submission.resubmissionStatusId) === 100 ? "Resubmitted Late" : "Resubmitted")
                    : null
                  const isSubmitted = submission.statusId === 10 || submission.statusId === 11

                  return (
                    <tr key={submission.taskSubmissionId} className="hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2 text-sm text-gray-700">
                          <Users className="w-4 h-4 text-gray-400" />
                          <span>{getTeamName(submission.teamId)}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2 text-sm text-gray-700">
                          <FileText className="w-4 h-4 text-gray-400" />
                          <button
                            type="button"
                            className="truncate max-w-[150px] text-left text-blue-700 hover:text-blue-900 hover:underline"
                            onClick={() => handleOpenTaskDetails(submission)}
                            title="View task details"
                          >
                            {getTaskName(submission.taskId)}
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2 text-sm text-gray-700">
                          <BookOpen className="w-4 h-4 text-gray-400" />
                          <span>{getGradeName(submission.gradeId)}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2 text-sm text-gray-700">
                          <span>{(() => {
                            const team = teams.find(t => t.id === submission.teamId)
                            return team?.className || "N/A"
                          })()}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-700">{submission.teamLeaderName || "N/A"}</td>
                      <td className="px-4 py-3 text-sm text-gray-600">{formatDate(submission.createdAt)}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          <span className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${statusInfo.bg} ${statusInfo.color}`}>
                            {statusInfo.label}
                          </span>
                          {resubmissionLabel && (
                            <span className="inline-flex px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-700">
                              {resubmissionLabel}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {submission.feedback ? (
                          <span className="text-emerald-500" title={`Feedback: ${submission.feedback}`}>
                            <MessageSquare className="w-4 h-4" />
                          </span>
                        ) : (
                          <span className="text-gray-300" title="No feedback provided">
                            <MessageSquare className="w-4 h-4" />
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2 whitespace-nowrap">
                          {/* Feedback button */}
                          <button
                            className="p-1.5 rounded-md bg-blue-100 text-blue-600 hover:bg-blue-200 transition-colors"
                            onClick={() => handleOpenFeedback(submission)}
                            title="View / Add Feedback"
                          >
                            <MessageSquare className="w-4 h-4" />
                          </button>

                          {/* When Submitted (Pending Review): show Accept, Reject, and Edit Decision */}
                          {isSubmitted && (
                            <>
                              <button
                                className="p-1.5 rounded-md bg-emerald-100 text-emerald-600 hover:bg-emerald-200 transition-colors"
                                onClick={() => handleMarkCompleted(submission.taskSubmissionId)}
                                title="Accept / Mark as Completed"
                                disabled={submitting}
                              >
                                <Check className="w-4 h-4" />
                              </button>
                              <button
                                className="p-1.5 rounded-md bg-red-100 text-red-600 hover:bg-red-200 transition-colors"
                                onClick={() => handleOpenReject(submission)}
                                title="Reject"
                                disabled={submitting}
                              >
                                <X className="w-4 h-4" />
                              </button>
                              <button
                                className="p-1.5 rounded-md bg-purple-100 text-purple-700 hover:bg-purple-200 transition-colors flex items-center gap-1 text-xs font-medium"
                                onClick={() => handleOpenEditDecision(submission)}
                                title="Edit Decision"
                                disabled={submitting}
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>Edit Decision</span>
                              </button>
                            </>
                          )}

                          {/* When Accepted (Completed), Rejected, or other: show Edit Decision ONLY (Reject & Redo are inside the Edit Decision modal) */}
                          {!isSubmitted && (
                            <button
                              className="p-1.5 rounded-md bg-purple-100 text-purple-700 hover:bg-purple-200 transition-colors flex items-center gap-1 text-xs font-medium"
                              onClick={() => handleOpenEditDecision(submission)}
                              title="Edit Decision"
                              disabled={submitting}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Edit Decision</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Task Details Modal */}
      <TaskDetailsDialog
        isOpen={Boolean(selectedTaskDetails)}
        task={selectedTaskDetails}
        onClose={() => setSelectedTaskDetails(null)}
        showTaskId={false}
      />

      {/* Feedback Modal */}
      {showFeedbackModal && selectedSubmission && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 animate-fadeIn">
          <div className="bg-white rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <h2 className="text-xl font-semibold text-gray-800">Submission Feedback</h2>
              <button 
                onClick={() => setShowFeedbackModal(false)} 
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6">
              <div className="bg-gray-50 p-4 rounded-lg space-y-3 mb-6">
                <div className="flex items-center gap-2 text-sm">
                  <span className="font-medium text-gray-700">Team:</span>
                  <span className="text-gray-600">{getTeamName(selectedSubmission.teamId)}</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <span className="font-medium text-gray-700">Task:</span>
                  <span className="text-gray-600">{getTaskName(selectedSubmission.taskId)}</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <span className="font-medium text-gray-700">Status:</span>
                  <span className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${getStatusInfo(selectedSubmission.statusId).bg} ${getStatusInfo(selectedSubmission.statusId).color}`}>
                    {getStatusInfo(selectedSubmission.statusId).label}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <span className="font-medium text-gray-700">Submitted:</span>
                  <span className="text-gray-600">{formatDate(selectedSubmission.createdAt)}</span>
                </div>
                {selectedSubmission.glink && (
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-medium text-gray-700">Link:</span>
                    <a 
                      href={selectedSubmission.glink} 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      className="text-blue-600 hover:underline"
                    >
                      View Submission
                    </a>
                  </div>
                )}
                {selectedSubmission.note && (
                  <div className="flex items-start gap-2 text-sm">
                    <span className="font-medium text-gray-700">Note:</span>
                    <span className="text-gray-600">{selectedSubmission.note}</span>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Feedback:</label>
                <textarea
                  value={feedbackText}
                  onChange={(e) => setFeedbackText(e.target.value)}
                  placeholder="Enter your feedback for this submission..."
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent"
                  rows={5}
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 p-6 border-t border-gray-200">
              <button
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium"
                onClick={() => setShowFeedbackModal(false)}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors text-sm font-medium flex items-center gap-2"
                onClick={handleSubmitFeedback}
                disabled={submitting}
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    Save
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Confirmation Dialog with Feedback */}
      {showRejectConfirm && submissionToReject && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 animate-fadeIn">
          <div className="bg-white rounded-xl w-full max-w-md shadow-2xl">
            <div className="p-6">
              <div className="w-14 h-14 mx-auto mb-3 rounded-full bg-red-100 flex items-center justify-center">
                <X className="w-7 h-7 text-red-600" />
              </div>
              <h3 className="text-xl font-semibold text-gray-800 text-center mb-1">
                Reject Submission
              </h3>
              <p className="text-sm text-gray-600 text-center mb-4">
                The submission will be marked as Rejected and resubmission will be opened automatically for the team leader. You can edit this decision later at any time.
              </p>

              <div className="bg-gray-50 p-3 rounded-lg text-xs space-y-1 text-gray-600 mb-4">
                <div><strong>Team:</strong> {getTeamName(submissionToReject.teamId)}</div>
                <div><strong>Task:</strong> {getTaskName(submissionToReject.taskId)}</div>
              </div>

              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Feedback for Team (Reason for Rejection):
              </label>
              <textarea
                value={rejectFeedback}
                onChange={(e) => setRejectFeedback(e.target.value)}
                placeholder="Explain what needs to be improved or corrected..."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                rows={3}
              />
            </div>
            <div className="flex gap-3 p-4 bg-gray-50 rounded-b-xl border-t border-gray-200">
              <button
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-white transition-colors text-sm font-medium"
                onClick={cancelReject}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors text-sm font-medium flex items-center justify-center gap-2"
                onClick={confirmReject}
                disabled={submitting}
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Rejecting...
                  </>
                ) : (
                  <>
                    <X className="w-4 h-4" />
                    Confirm Reject
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Decision Modal */}
      {showEditDecisionModal && submissionToEdit && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 animate-fadeIn">
          <div className="bg-white rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <div>
                <h2 className="text-xl font-semibold text-gray-800">Edit Submission Decision</h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Change acceptance or rejection decision and update feedback
                </p>
              </div>
              <button
                onClick={cancelEditDecision}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Submission details */}
              <div className="bg-gray-50 p-4 rounded-lg space-y-2 text-sm">
                <div className="flex justify-between items-center">
                  <span className="text-gray-500">Team:</span>
                  <span className="font-semibold text-gray-800">{getTeamName(submissionToEdit.teamId)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-500">Task:</span>
                  <span className="font-medium text-gray-800">{getTaskName(submissionToEdit.taskId)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-500">Current Status:</span>
                  <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-semibold ${getStatusInfo(submissionToEdit.statusId).bg} ${getStatusInfo(submissionToEdit.statusId).color}`}>
                    {getStatusInfo(submissionToEdit.statusId).label}
                  </span>
                </div>
              </div>

              {/* Decision Selector */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Select Decision:
                </label>
                <div className="grid grid-cols-1 gap-2.5">
                  <label
                    className={`flex items-start gap-3 p-3.5 border rounded-lg cursor-pointer transition-all ${
                      editDecisionStatus === "completed"
                        ? "border-emerald-500 bg-emerald-50/50 ring-2 ring-emerald-200"
                        : "border-gray-200 hover:border-gray-300"
                    }`}
                  >
                    <input
                      type="radio"
                      name="decisionStatus"
                      value="completed"
                      checked={editDecisionStatus === "completed"}
                      onChange={(e) => setEditDecisionStatus(e.target.value)}
                      className="mt-1 text-emerald-600 focus:ring-emerald-500"
                    />
                    <div className="flex-1">
                      <div className="text-sm font-semibold text-emerald-900 flex items-center gap-1.5">
                        <Check className="w-4 h-4 text-emerald-600" />
                        Accept / Mark as Completed
                      </div>
                      <div className="text-xs text-gray-500 mt-0.5">
                        Approve this submission. Resubmission will be closed.
                      </div>
                    </div>
                  </label>

                  <label
                    className={`flex items-start gap-3 p-3.5 border rounded-lg cursor-pointer transition-all ${
                      editDecisionStatus === "rejected"
                        ? "border-red-500 bg-red-50/50 ring-2 ring-red-200"
                        : "border-gray-200 hover:border-gray-300"
                    }`}
                  >
                    <input
                      type="radio"
                      name="decisionStatus"
                      value="rejected"
                      checked={editDecisionStatus === "rejected"}
                      onChange={(e) => setEditDecisionStatus(e.target.value)}
                      className="mt-1 text-red-600 focus:ring-red-500"
                    />
                    <div className="flex-1">
                      <div className="text-sm font-semibold text-red-900 flex items-center gap-1.5">
                        <X className="w-4 h-4 text-red-600" />
                        Reject Submission
                      </div>
                      <div className="text-xs text-gray-500 mt-0.5">
                        Reject this work. Resubmission will be opened automatically for the team leader.
                      </div>
                    </div>
                  </label>

                  <label
                    className={`flex items-start gap-3 p-3.5 border rounded-lg cursor-pointer transition-all ${
                      editDecisionStatus === "submitted"
                        ? "border-amber-500 bg-amber-50/50 ring-2 ring-amber-200"
                        : "border-gray-200 hover:border-gray-300"
                    }`}
                  >
                    <input
                      type="radio"
                      name="decisionStatus"
                      value="submitted"
                      checked={editDecisionStatus === "submitted"}
                      onChange={(e) => setEditDecisionStatus(e.target.value)}
                      className="mt-1 text-amber-600 focus:ring-amber-500"
                    />
                    <div className="flex-1">
                      <div className="text-sm font-semibold text-amber-900 flex items-center gap-1.5">
                        <RotateCcw className="w-4 h-4 text-amber-600" />
                        Revert to Submitted (Pending Review)
                      </div>
                      <div className="text-xs text-gray-500 mt-0.5">
                        Undo previous acceptance/rejection and return to review queue.
                      </div>
                    </div>
                  </label>
                </div>
              </div>

              {/* Feedback Field */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                  Review Feedback / Comments:
                </label>
                <textarea
                  value={editDecisionFeedback}
                  onChange={(e) => setEditDecisionFeedback(e.target.value)}
                  placeholder="Enter feedback or notes for the team..."
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                  rows={4}
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 p-5 bg-gray-50 rounded-b-xl border-t border-gray-200">
              <button
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-white transition-colors text-sm font-medium"
                onClick={cancelEditDecision}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors text-sm font-medium flex items-center gap-2"
                onClick={handleSaveEditDecision}
                disabled={submitting}
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Saving Decision...
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    Save Decision
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default TeamSubmissionsPage
