import { useEffect, useState } from "react"
import { useNotification } from "../../contexts/NotificationContext"
import { API_BASE_URL, isDevelopment } from "../../config/apiConfig.js"
import { axiosInstance } from "../../utils/authService"
import { formatCairoDateTime, toCairoDateTimeInput, formatCairoDeadlinePayload } from "../../utils/dateTime"
import { isEngineer, isReviewer, isSuperAdmin, isBoard, isCapstoneLead } from "../../utils/roleUtils"
import { STATUS_CONSTANTS } from "../../utils/statusConstants"

export const useAdminTasks = ({ currentUserId = null, user = null }) => {
  const [tasks, setTasks] = useState([])
  const [grades, setGrades] = useState([])
  const [classes, setClasses] = useState([])
  const [teams, setTeams] = useState([])
  const [weeks, setWeeks] = useState([])
  const [assignedClasses, setAssignedClasses] = useState([])
  const [capstoneLeads, setCapstoneLeads] = useState([])
  const [engineers, setEngineers] = useState([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [expandedWeekId, setExpandedWeekId] = useState(null)
  const [showAddForm, setShowAddForm] = useState(false)
  const [editingTask, setEditingTask] = useState(null)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [taskToDelete, setTaskToDelete] = useState(null)
  const [selectedGradeFilter, setSelectedGradeFilter] = useState("")
  const [selectedStatusFilter, setSelectedStatusFilter] = useState("all")
  const { showSuccess, showError, showWarning } = useNotification()

  const CURRENT_USER_ID = currentUserId || user?.id || user?.Id || user?.accountId || user?.AccountId || null

  const [formData, setFormData] = useState({
    taskName: "",
    taskDescription: "",
    taskDeadline: "",
    gradeId: "",
    classId: "",
    teamId: "",
    weekId: "",
    statusId: STATUS_CONSTANTS.TASK_PENDING,
    assignedToId: "",
  })

  const [selectedGrades, setSelectedGrades] = useState([])

  const TASK_NAME_MAX_LENGTH = 100
  const TASK_DESCRIPTION_MAX_LENGTH = 3000

  const fetchData = async () => {
    setLoading(true)
    try {
      let teamsEndpoint = `${API_BASE_URL}/Teams`
      if ((isEngineer(user) || isReviewer(user)) && currentUserId) {
        teamsEndpoint = `${API_BASE_URL}/Teams/ByEngineer/${currentUserId}`
      }

      const [
        tasksRes,
        gradesRes,
        classesRes,
        teamsRes,
        capstoneLeadsRes,
        engineersRes,
        weeksRes,
      ] = await Promise.all([
        axiosInstance.get(`/AccountTask`),
        axiosInstance.get(`/Grades`),
        axiosInstance.get(`/Class`),
        axiosInstance.get(teamsEndpoint.replace(API_BASE_URL, "")),
        axiosInstance.get(`/Account/ByRoleName/CapstoneLead`).catch((err) => {
          if (err.response?.status === 403) {
            return { data: [] }
          }
          throw err
        }),
        axiosInstance.get(`/Account/ByRoleName/Engineer`).catch((err) => {
          if (err.response?.status === 403) {
            return { data: [] }
          }
          throw err
        }),
        axiosInstance.get(`/Weeks?businessEntityName=CapstoneProject`),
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
        className: t.className ?? t.ClassName ?? "",
        teamId: t.teamId ?? t.TeamId,
        teamName: t.teamName ?? t.TeamName ?? "",
        statusId: t.statusId ?? t.StatusId,
        submissionStatusId: t.submissionStatusId ?? t.SubmissionStatusId ?? null,
        resubmissionStatusId: t.resubmissionStatusId ?? t.ResubmissionStatusId ?? null,
        isResubmitted: Boolean(t.isResubmitted ?? t.IsResubmitted) || [99, 100].includes(Number(t.resubmissionStatusId ?? t.ResubmissionStatusId)),
        isResubmittedLate: Boolean(t.isResubmittedLate ?? t.IsResubmittedLate) || Number(t.resubmissionStatusId ?? t.ResubmissionStatusId) === 100,
        taskDeadline: t.taskDeadline ?? t.TaskDeadline,
        weekNumber: t.weekNumber ?? t.WeekNumber,
        weekId: t.weekId ?? t.WeekId,
        weekTitle: t.weekTitle ?? t.WeekTitle,
        adminAccountId: t.adminAccountId ?? t.AdminAccountId ?? null,
        assignedToId: t.assignedToId ?? t.AssignedToId ?? null,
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

      const teamsRaw = teamsRes.data
      const teamsList = Array.isArray(teamsRaw)
        ? teamsRaw
        : teamsRaw?.$values
        ? teamsRaw.$values
        : []
      const normalizedTeams = teamsList.map((t) => ({
        id: t.id ?? t.Id,
        teamName: t.teamName ?? t.TeamName,
        classId: t.classId ?? t.ClassId,
        className: t.className ?? t.ClassName,
        gradeId: t.gradeId ?? t.GradeId,
        gradeName: t.gradeName ?? t.GradeName,
        supervisorAccountId: t.supervisorAccountId ?? t.SupervisorAccountId,
        supervisorName: t.supervisorName ?? t.SupervisorName,
        teamLeaderAccountId: t.teamLeaderAccountId ?? t.TeamLeaderAccountId,
        teamLeaderName: t.teamLeaderName ?? t.TeamLeaderName,
      }))

      let assignedClassesData = []
      if ((isEngineer(user) || isReviewer(user)) && currentUserId) {
        const uniqueClasses = new Map()
        normalizedTeams.forEach((team) => {
          const classId = team.classId
          const className = team.className
          const gradeId = team.gradeId
          const gradeName = team.gradeName

          if (classId && !uniqueClasses.has(classId)) {
            uniqueClasses.set(classId, {
              assignedClassId: classId,
              className: className || "Unknown",
              gradeId: gradeId,
              gradeName: gradeName || "Unknown",
            })
          }
        })
        assignedClassesData = Array.from(uniqueClasses.values())
      }

      const capstoneLeadsRaw = capstoneLeadsRes.data
      const capstoneLeadsList = Array.isArray(capstoneLeadsRaw)
        ? capstoneLeadsRaw
        : capstoneLeadsRaw?.$values || []
      setCapstoneLeads(capstoneLeadsList)

      const engineersRaw = engineersRes.data
      const engineersList = Array.isArray(engineersRaw)
        ? engineersRaw
        : engineersRaw?.$values || []
      setEngineers(engineersList)

      const weeksRaw = weeksRes?.data || []
      const weeksList = Array.isArray(weeksRaw)
        ? weeksRaw
        : weeksRaw?.$values || []
      setWeeks(weeksList)

      setTasks(normalizedTasks)
      setGrades(normalizedGrades)
      setClasses(normalizedClasses)
      setTeams(normalizedTeams)
      setAssignedClasses(assignedClassesData)
    } catch (err) {
      showError("Failed to load data. Please check your connection and try again.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [user, currentUserId])

  useEffect(() => {
    if (!loading) {
      const addTaskForTeam = sessionStorage.getItem("addTaskForTeam")
      if (addTaskForTeam) {
        try {
          const teamInfo = JSON.parse(addTaskForTeam)
          if (teamInfo.teamId) {
            setFormData((prev) => ({
              ...prev,
              teamId: String(teamInfo.teamId),
              classId: teamInfo.classId ? String(teamInfo.classId) : "",
              gradeId: teamInfo.gradeId ? String(teamInfo.gradeId) : "",
            }))
            setShowAddForm(true)
            sessionStorage.removeItem("addTaskForTeam")
          }
        } catch (e) {
          sessionStorage.removeItem("addTaskForTeam")
        }
      }
    }
  }, [loading])

  const handleInputChange = (e) => {
    const { name, value } = e.target

    if (name === "taskName" && value.length > TASK_NAME_MAX_LENGTH) {
      return
    }
    if (name === "taskDescription" && value.length > TASK_DESCRIPTION_MAX_LENGTH) {
      return
    }

    setFormData((prev) => {
      const newData = { ...prev, [name]: value }
      if (name === "gradeId") {
        newData.classId = ""
        newData.teamId = ""
      } else if (name === "classId") {
        newData.teamId = ""
      }

      if (name === "assignedToId" && isSuperAdmin(user) && !isCapstoneLead(user)) {
        newData.gradeId = ""
        newData.classId = ""
        newData.teamId = ""
      }
      return newData
    })
  }

  const getAvailableGrades = () => {
    if (!isEngineer(user) && !isReviewer(user)) {
      return grades
    }
    const assignedGradeIds = assignedClasses.map((ac) => ac.gradeId).filter(Boolean)
    return grades.filter((grade) => assignedGradeIds.includes(grade.id))
  }

  const handleGradeMultiSelect = (gradeId) => {
    setSelectedGrades((prev) => {
      if (prev.includes(gradeId)) {
        return prev.filter((id) => id !== gradeId)
      } else {
        return [...prev, gradeId]
      }
    })
    setFormData((prev) => ({
      ...prev,
      classId: "",
      teamId: "",
    }))
  }

  const handleSelectAllGrades = () => {
    const availableGrades = getAvailableGrades()
    if (selectedGrades.length === availableGrades.length) {
      setSelectedGrades([])
    } else {
      setSelectedGrades(availableGrades.map((g) => g.id))
    }
    setFormData((prev) => ({
      ...prev,
      classId: "",
      teamId: "",
    }))
  }

  const resetForm = (isCreateMode = true) => {
    if ((isEngineer(user) || isReviewer(user)) && isCreateMode && assignedClasses.length > 0) {
      const firstAssigned = assignedClasses[0]
      setFormData({
        taskName: "",
        taskDescription: "",
        taskDeadline: "",
        gradeId: String(firstAssigned.gradeId || ""),
        classId: String(firstAssigned.classId || firstAssigned.assignedClassId || ""),
        teamId: "",
        weekId: "",
        statusId: STATUS_CONSTANTS.TASK_PENDING,
      })
    } else {
      setFormData({
        taskName: "",
        taskDescription: "",
        taskDeadline: "",
        gradeId: "",
        classId: "",
        teamId: "",
        weekId: "",
        statusId: STATUS_CONSTANTS.TASK_PENDING,
      })
    }
    setSelectedGrades([])
    setEditingTask(null)
  }

  const getClassesForGrade = (gradeId) => {
    if (!gradeId) return []
    let availableClasses = classes.filter((c) => c.gradeId === Number(gradeId))
    if ((isEngineer(user) || isReviewer(user)) && currentUserId) {
      const assignedClassIds = assignedClasses.map((ac) => ac.assignedClassId)
      availableClasses = availableClasses.filter((c) => assignedClassIds.includes(c.id))
    }
    return availableClasses
  }

  const getTeamsForClass = (classId) => {
    if (!classId) return []
    const numericClassId = Number(classId)
    return teams.filter((t) => Number(t.classId) === numericClassId)
  }

  const getFilteredTasks = () => {
    let filteredTasks = tasks
    if (isEngineer(user) || isReviewer(user)) {
      const assignedGradeIds = assignedClasses.map((ac) => ac.gradeId).filter(Boolean)
      filteredTasks = tasks.filter((task) => {
        const taskGradeId = task.gradeId
        return taskGradeId && assignedGradeIds.includes(taskGradeId)
      })
    }

    if ((isSuperAdmin(user) || isBoard(user) || isCapstoneLead(user)) && selectedGradeFilter) {
      filteredTasks = filteredTasks.filter((task) => {
        const taskGradeId = task.gradeId
        return taskGradeId && Number(taskGradeId) === Number(selectedGradeFilter)
      })
    }

    if (selectedStatusFilter !== "all") {
      filteredTasks = filteredTasks.filter((task) => {
        const status = Number(task.statusId)
        const submissionStatus = Number(task.submissionStatusId)
        if (selectedStatusFilter === "pending") return [STATUS_CONSTANTS.TASK_PENDING, STATUS_CONSTANTS.TASK_IN_PROGRESS].includes(status)
        if (selectedStatusFilter === "submitted") return [STATUS_CONSTANTS.TASK_SUBMITTED_ON_TIME, STATUS_CONSTANTS.TASK_SUBMITTED_LATE].includes(submissionStatus)
        if (selectedStatusFilter === "completed") return [STATUS_CONSTANTS.TASK_COMPLETED, STATUS_CONSTANTS.TASK_COMPLETED_LATE].includes(status)
        if (selectedStatusFilter === "rejected") return status === STATUS_CONSTANTS.TASK_REJECTED
        if (selectedStatusFilter === "resubmitted") return task.isResubmitted && !task.isResubmittedLate
        if (selectedStatusFilter === "resubmitted-late") return task.isResubmittedLate
        return true
      })
    }

    filteredTasks = filteredTasks.filter((task) => {
      return !task.assignedToId || String(task.assignedToId) !== String(CURRENT_USER_ID)
    })

    const staffIds = new Set([
      ...capstoneLeads.map((u) => String(u.id)),
      ...engineers.map((u) => String(u.id)),
    ])

    filteredTasks = filteredTasks.filter((task) => {
      return !task.assignedToId || !staffIds.has(String(task.assignedToId))
    })

    return filteredTasks
  }

  const toLocalInputValue = (date) => {
    if (!date) return ""
    try {
      return toCairoDateTimeInput(date)
    } catch {
      return ""
    }
  }

  const cairoToPayload = (cairoDateString) => {
    if (!cairoDateString) return ""
    try {
      return formatCairoDeadlinePayload(cairoDateString)
    } catch {
      return ""
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)

    if (!CURRENT_USER_ID) {
      showError("Your account ID is missing. Please sign in again.")
      setSubmitting(false)
      return
    }

    if (editingTask && !(isEngineer(user) || isReviewer(user))) {
      if (selectedGrades.length > 1) {
        showError("Cannot update multiple grades at once. Please select only one grade.")
        setSubmitting(false)
        return
      }

      const gradeId =
        selectedGrades.length === 1
          ? selectedGrades[0]
          : formData.gradeId
          ? Number(formData.gradeId)
          : null

      if (!gradeId) {
        showError("Please select a grade")
        setSubmitting(false)
        return
      }

      const taskData = {
        TaskName: formData.taskName,
        TaskDescription: formData.taskDescription,
        TaskDeadline: cairoToPayload(formData.taskDeadline),
        GradeId: gradeId,
        ClassId: formData.classId ? Number(formData.classId) : null,
        TeamId: formData.teamId ? Number(formData.teamId) : null,
        WeekId: Number(formData.weekId),
        AdminAccountId: editingTask.adminAccountId || CURRENT_USER_ID,
        AssignedToId: formData.assignedToId ? Number(formData.assignedToId) : null,
      }

      try {
        await axiosInstance.put(`/AccountTask/${editingTask.id}`, taskData, {
          headers: { "Content-Type": "application/json" },
        })
        showSuccess("Task Updated", "Task updated successfully!")
        resetForm()
        setSelectedGrades([])
        setShowAddForm(false)
        await fetchData()
      } catch (err) {
        showError(`Failed to update task: ${err.response?.data || err.message}`)
      } finally {
        setSubmitting(false)
      }
      return
    }

    if (isEngineer(user) || isReviewer(user)) {
      if (assignedClasses.length === 0) {
        showError("No assigned class found. Please contact administrator.")
        setSubmitting(false)
        return
      }

      const assignedClass = assignedClasses[0]
      const taskGradeId = editingTask
        ? editingTask.gradeId || editingTask.GradeId
        : formData.gradeId
        ? Number(formData.gradeId)
        : assignedClass.gradeId
      const taskClassId = formData.classId
        ? Number(formData.classId)
        : assignedClass.classId || assignedClass.assignedClassId || null
      const taskWeekId = formData.weekId ? Number(formData.weekId) : 0

      const taskData = {
        TaskName: formData.taskName,
        TaskDescription: formData.taskDescription,
        TaskDeadline: cairoToPayload(formData.taskDeadline),
        GradeId: taskGradeId,
        ClassId: taskClassId,
        TeamId: formData.teamId ? Number(formData.teamId) : null,
        WeekId: taskWeekId,
        AdminAccountId: CURRENT_USER_ID,
        AssignedToId: formData.assignedToId ? Number(formData.assignedToId) : null,
      }

      try {
        if (editingTask) {
          await axiosInstance.put(`/AccountTask/${editingTask.id}`, taskData, {
            headers: { "Content-Type": "application/json" },
          })
          showSuccess("Task Updated", "Task updated successfully!")
        } else {
          await axiosInstance.post(`/AccountTask`, taskData, {
            headers: { "Content-Type": "application/json" },
          })
          showSuccess("Task Created", "Task created successfully!")
        }
        resetForm(true)
        setSelectedGrades([])
        setShowAddForm(false)
        await fetchData()
      } catch (err) {
        const errorMsg =
          err.response?.data?.error ||
          err.response?.data?.message ||
          (typeof err.response?.data === "string" ? err.response.data : err.message)
        showError(`Failed to save task: ${errorMsg}`)
      } finally {
        setSubmitting(false)
      }
      return
    }

    const gradesToCreate =
      selectedGrades.length > 0
        ? selectedGrades
        : formData.gradeId
        ? [Number(formData.gradeId)]
        : []

    if (gradesToCreate.length === 0) {
      showError("Please select at least one grade")
      setSubmitting(false)
      return
    }

    const createTaskForGrade = async (gradeId) => {
      let taskData = {
        TaskName: formData.taskName,
        TaskDescription: formData.taskDescription,
        TaskDeadline: cairoToPayload(formData.taskDeadline),
        GradeId: gradeId,
        ClassId: formData.classId ? Number(formData.classId) : null,
        TeamId: formData.teamId ? Number(formData.teamId) : null,
        WeekId: Number(formData.weekId),
        StatusId: Number(formData.statusId),
        AdminAccountId: CURRENT_USER_ID,
        AssignedToId: formData.assignedToId ? Number(formData.assignedToId) : null,
      }

      await axiosInstance.post(`/AccountTask`, taskData, {
        headers: { "Content-Type": "application/json" },
      })
    }

    try {
      for (const gradeId of gradesToCreate) {
        await createTaskForGrade(gradeId)
      }

      if (gradesToCreate.length === 1) {
        showSuccess("Task Created", "Task created successfully!")
      } else {
        showSuccess("Tasks Created", `Tasks created successfully for ${gradesToCreate.length} grades!`)
      }

      resetForm()
      setSelectedGrades([])
      setShowAddForm(false)
      await fetchData()
    } catch (err) {
      if (err.response && err.response.data) {
        const errorMessage =
          typeof err.response.data === "string"
            ? err.response.data
            : err.response.data.error || err.response.data.message || "The server rejected the request."
        if (errorMessage.includes("FK_Task_AdminAccount")) {
          showError("Error: Invalid admin account. Please check database setup.")
        } else {
          showError(`Failed to save task: ${errorMessage}`)
        }
      } else {
        showError("Failed to submit task.")
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (taskId) => {
    if (isEngineer(user) || isReviewer(user)) {
      const task = tasks.find((t) => t.id === taskId)
      if (task && task.adminAccountId !== CURRENT_USER_ID) {
        showWarning("Permission Denied", "You can only delete tasks you created.")
        return
      }
    }
    setTaskToDelete(taskId)
    setShowDeleteConfirm(true)
  }

  const confirmDelete = async () => {
    if (!taskToDelete) return

    try {
      const response = await axiosInstance.delete(`/AccountTask/${taskToDelete}`)
      showSuccess("Task Deleted", response.data.message || "Task deleted successfully!")
      await fetchData()
    } catch (err) {
      showError("Delete Failed", "Failed to delete task. Please try again.")
    } finally {
      setShowDeleteConfirm(false)
      setTaskToDelete(null)
    }
  }

  const cancelDelete = () => {
    setShowDeleteConfirm(false)
    setTaskToDelete(null)
  }

  const formatDate = (dateString) => {
    if (!dateString) return "No deadline"
    try {
      return formatCairoDateTime(dateString)
    } catch (error) {
      return "Invalid date"
    }
  }

  const getGradeName = (gradeId) => {
    const grade = grades.find((g) => g.id === gradeId)
    return grade ? grade.gradeName : `Grade ${gradeId}`
  }

  const getTaskDeadline = (task) => {
    return task.taskDeadline || task.TaskDeadline || task.deadline || task.Deadline || null
  }

  const handleEdit = (task) => {
    if ((isEngineer(user) || isReviewer(user)) && task.adminAccountId !== CURRENT_USER_ID) {
      showWarning("Permission Denied", "You can only edit tasks you created.")
      return
    }
    setEditingTask(task)

    const taskGradeId = task.gradeId || task.GradeId
    if (taskGradeId) {
      setSelectedGrades([Number(taskGradeId)])
    } else {
      setSelectedGrades([])
    }

    setFormData({
      taskName: task.taskName || "",
      taskDescription: task.taskDescription || "",
      taskDeadline: toLocalInputValue(getTaskDeadline(task)),
      gradeId: String(task.gradeId || ""),
      classId: String(task.classId || task.ClassId || ""),
      teamId: String(task.teamId || task.TeamId || ""),
      weekId: String(task.weekId || task.WeekId || ""),
      statusId: Number(task.statusId || STATUS_CONSTANTS.TASK_PENDING),
    })
    setShowAddForm(true)
  }

  return {
    tasks,
    grades,
    classes,
    teams,
    weeks,
    assignedClasses,
    capstoneLeads,
    engineers,
    loading,
    submitting,
    expandedWeekId,
    setExpandedWeekId,
    showAddForm,
    setShowAddForm,
    editingTask,
    setEditingTask,
    showDeleteConfirm,
    setShowDeleteConfirm,
    taskToDelete,
    selectedGradeFilter,
    setSelectedGradeFilter,
    selectedStatusFilter,
    setSelectedStatusFilter,
    formData,
    setFormData,
    selectedGrades,
    setSelectedGrades,
    TASK_NAME_MAX_LENGTH,
    TASK_DESCRIPTION_MAX_LENGTH,
    CURRENT_USER_ID,
    handleInputChange,
    getAvailableGrades,
    handleGradeMultiSelect,
    handleSelectAllGrades,
    resetForm,
    getClassesForGrade,
    getTeamsForClass,
    getFilteredTasks,
    handleSubmit,
    handleDelete,
    confirmDelete,
    cancelDelete,
    formatDate,
    getGradeName,
    getTaskDeadline,
    handleEdit,
  }
}
