
import { useEffect, useState } from "react"
import {
  ArrowLeft,
  Clock,
  Calendar,
  User,
  CheckCircle,
  AlertCircle,
  AlertTriangle,
  Github,
  X,
  Upload,
  StickyNote,
  MessageSquare,
  Pencil,
  Link as LinkIcon,
} from "lucide-react"
import { showError, showSuccess, showWarning } from "../../utils/toast"
import { API_BASE_URL } from '../../config/apiConfig.js';
import { axiosInstance } from '../../utils/authService';
import { STATUS_CONSTANTS, StatusHelpers, getResubmissionStatusText } from "../../utils/statusConstants"
import { getEffectiveTaskStatusId } from "../../utils/taskStatus"
import { formatCairoDateTime, parseApiDate } from "../../utils/dateTime"
import { isCapstoneLead, isStudent } from "../../utils/roleUtils";
import {
  WORKFLOW_STAGES,
  updateTaskSubmissionLink,
  isUserTaskAssignee,
  sameId,
} from "../../services/internalTasksService";
import "./TaskDetailsPage.css"

const GoogleDriveIcon = ({ size = 20, className = "" }) => (
  <svg
    role="img"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    style={{ display: "inline-block", verticalAlign: "middle" }}
    xmlns="http://www.w3.org/2000/svg"
  >
    <title>Google Drive</title>
    <path d="M12.01 1.485c-2.082 0-3.754.02-3.743.047.01.02 1.708 3.001 3.774 6.62l3.76 6.574h3.76c2.081 0 3.753-.02 3.742-.047-.005-.02-1.708-3.001-3.775-6.62l-3.76-6.574zm-4.76 1.73a789.828 789.861 0 0 0-3.63 6.319L0 15.868l1.89 3.298 1.885 3.297 3.62-6.335 3.618-6.33-1.88-3.287C8.1 4.704 7.255 3.22 7.25 3.214zm2.259 12.653-.203.348c-.114.198-.96 1.672-1.88 3.287a423.93 423.948 0 0 1-1.698 2.97c-.01.026 3.24.042 7.222.042h7.244l1.796-3.157c.992-1.734 1.85-3.23 1.906-3.323l.104-.167h-7.249z" />
  </svg>
)

const getLinkType = (url) => {
  if (!url || typeof url !== "string") return "other"
  const lower = url.trim().toLowerCase()
  if (
    lower.includes("drive.google.com") ||
    lower.includes("docs.google.com") ||
    lower.includes("google.com/drive") ||
    lower.includes("drive.google")
  ) {
    return "drive"
  }
  if (lower.includes("github.com") || lower.includes("github.io") || lower.includes("github")) {
    return "github"
  }
  return "other"
}

const formatExternalUrl = (url) => {
  if (!url) return "#"
  const trimmed = String(url).trim()
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  return `https://${trimmed}`
}

const SubmissionLinkIcon = ({ url, size = 20 }) => {
  const type = getLinkType(url)
  if (type === "drive") {
    return <GoogleDriveIcon size={size} />
  }
  if (type === "github") {
    return <Github size={size} />
  }
  return <LinkIcon size={size} />
}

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

// Function to get time remaining until deadline (same as TeamsProgress)
const getTimeRemaining = (deadlineString) => {
  if (!deadlineString) return null

  try {
    const utcDate = parseApiDate(deadlineString)
    if (!utcDate) return null
    const now = new Date()
    const diff = utcDate - now

    if (diff <= 0) return null

    return "remaining"
  } catch (error) {
    console.error("Error calculating time remaining:", error)
    return null
  }
}

const TaskDetailsPage = ({ setCurrentPage, selectedTask, task, phase, previousPage, currentUserId, user }) => {
  // currentUserId: The ID of the currently logged-in user (passed from Dashboard)
  // user: The full user object with all user information (passed from Dashboard)
  const [remainingTime, setRemainingTime] = useState("")
  const [countdown, setCountdown] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 })
  const [showSubmitModal, setShowSubmitModal] = useState(false)
  const [isEditingSubmission, setIsEditingSubmission] = useState(false)
  const [githubLink, setGithubLink] = useState("")
  const [notes, setNotes] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [currentUser, setCurrentUser] = useState(null)
  const [userTeam, setUserTeam] = useState(null)
  const [isTeamLeader, setIsTeamLeader] = useState(false)
  const [isLeadRole, setIsLeadRole] = useState(false) // Track if user is a Capstone Lead
  const [isEngineerRole, setIsEngineerRole] = useState(false) // Track if user is an Engineer
  const [isDirectlyAssigned, setIsDirectlyAssigned] = useState(false) // Track if task is directly assigned to user
  const [studentGradeId, setStudentGradeId] = useState(null)

  // Use local state to track the current task data
  const [localTaskData, setLocalTaskData] = useState(null);
  const [loading, setLoading] = useState(false);

  // Fetch task data from server to get latest isLate status and submission details
  useEffect(() => {
    const fetchTaskData = async () => {
      const newTaskData = selectedTask || task || phase;
      if (!newTaskData?.id) return;

      // Handle internal tasks directly without querying studentTasks endpoint
      if (newTaskData.isInternal || String(newTaskData.id).startsWith("internal-") || String(newTaskData.id).startsWith("IT-")) {
        setLocalTaskData({
          ...newTaskData,
          isInternal: true,
          taskDeadline: newTaskData.internalDeadline || newTaskData.taskDeadline || newTaskData.deadline,
          deadline: newTaskData.internalDeadline || newTaskData.deadline || newTaskData.taskDeadline,
        });
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        // 1. Fetch latest task data from server to get isLate status
        const response = await axiosInstance.get(`/AccountTask/StudentTasks/${currentUserId}`);
        const data = response.data;
        const tasksArray = data.$values || data || [];
        const serverTask = tasksArray.find(t => t.id === newTaskData.id);

        // 2. Fetch latest submissions so taskData.submission is always populated and fresh
        let existingSubmission = newTaskData?.submission || null;
        try {
          const subResp = await axiosInstance.get('/TaskSubmissions');
          const subs = subResp.data?.$values || subResp.data || [];
          const matched = subs.find(s => (s.taskId || s.TaskId) === newTaskData.id);
          if (matched) {
            existingSubmission = {
              id: matched.taskSubmissionId || matched.TaskSubmissionId || matched.id,
              taskSubmissionId: matched.taskSubmissionId || matched.TaskSubmissionId || matched.id,
              taskId: matched.taskId || matched.TaskId,
              teamId: matched.teamId || matched.TeamId,
              teamLeaderId: matched.teamLeaderId || matched.TeamLeaderId,
              glink: matched.glink || matched.Glink,
              note: matched.note || matched.Note,
              feedback: matched.feedback || matched.Feedback,
              statusId: matched.statusId || matched.StatusId,
              resubmissionStatusId: matched.resubmissionStatusId || matched.ResubmissionStatusId,
              isResubmitted: matched.isResubmitted || matched.IsResubmitted,
              isOpenForResubmission: matched.isOpenForResubmission ?? matched.IsOpenForResubmission ?? false,
              resubmissionDeadline: matched.resubmissionDeadline || matched.ResubmissionDeadline || null,
              submittedDate: matched.createdAt || matched.CreatedAt || matched.updatedAt || matched.UpdatedAt,
              createdAt: matched.createdAt || matched.CreatedAt,
              updatedAt: matched.updatedAt || matched.UpdatedAt
            };
          }
        } catch (subErr) {
          console.warn("Could not fetch submissions in TaskDetailsPage:", subErr);
        }

        if (serverTask) {
          // Merge server data with existing data
          const mergedTaskData = {
            ...newTaskData,
            isLate: serverTask.isLate || false,
            statusId: serverTask.statusId ?? serverTask.StatusId ?? newTaskData.statusId,
            resubmissionStatusId: serverTask.resubmissionStatusId ?? serverTask.ResubmissionStatusId ?? existingSubmission?.resubmissionStatusId,
            isResubmitted: serverTask.isResubmitted ?? serverTask.IsResubmitted ?? existingSubmission?.isResubmitted,
            taskDeadline: serverTask.taskDeadline || newTaskData.taskDeadline || newTaskData.deadline,
            submission: existingSubmission || newTaskData.submission
          };
          console.log("TaskDetailsPage - Merged task data with server isLate:", mergedTaskData);
          setLocalTaskData(mergedTaskData);
        } else {
          setLocalTaskData({
            ...newTaskData,
            submission: existingSubmission || newTaskData.submission
          });
        }
      } catch (error) {
        console.error("Error fetching task data:", error);
        setLocalTaskData(newTaskData);
      } finally {
        setLoading(false);
      }
    };

    fetchTaskData();
  }, [selectedTask, task, phase, currentUserId]);

  // Use localTaskData as the main data source
  const taskData = localTaskData;

  const isTaskDeadlinePassed = Boolean(
    taskData &&
    (taskData.deadline || taskData.taskDeadline) &&
    (() => {
      const deadline = parseApiDate(taskData.deadline || taskData.taskDeadline);
      return deadline && deadline.getTime() <= Date.now();
    })()
  );

  // Debug logging to see which data source is being used
  useEffect(() => {
    console.log("TaskDetailsPage - Current taskData:", taskData);
    console.log("TaskDetailsPage - taskData.id:", taskData?.id);
    console.log("TaskDetailsPage - taskData.title:", taskData?.title);
    console.log("TaskDetailsPage - taskData.isLate:", taskData?.isLate);
    console.log("TaskDetailsPage - taskData.submission:", taskData?.submission);
  }, [taskData]);

  // Reset timer fields only when task ID changes
  useEffect(() => {
    if (taskData?.id) {
      setRemainingTime("")
      setCountdown({ days: 0, hours: 0, minutes: 0, seconds: 0 })
    }
  }, [taskData?.id]);

  const isInternalTask = Boolean(
    taskData?.isInternal ||
    String(taskData?.id).startsWith("internal-") ||
    String(taskData?.id).startsWith("IT-")
  );
  const isAssignee = isInternalTask && isUserTaskAssignee(taskData?.assignedToUserId, currentUserId, user);
  const effectiveIsLeader = Boolean(
    isTeamLeader ||
    user?.isLeader ||
    (userTeam && sameId(userTeam.teamLeaderAccountId, currentUserId))
  );
  const effectiveIsEngineer = Boolean(
    isEngineerRole ||
    (user?.roles || []).some((r) => r.toLowerCase().includes("engineer")) ||
    (user?.role || "").toLowerCase().includes("engineer")
  );
  const hasSubmittedLink = Boolean(taskData?.submissionLink || taskData?.submission?.glink);
  const internalDeadline = taskData?.internalDeadline || taskData?.taskDeadline || taskData?.deadline;
  const isInternalDeadlinePassed = internalDeadline
    ? getTimeRemaining(internalDeadline) === null
    : false;

  let canAddInternalLink = false;
  let canEditInternalLink = false;
  let internalDisabledReason = "";

  if (effectiveIsLeader || effectiveIsEngineer || isLeadRole) {
    canAddInternalLink = true;
    canEditInternalLink = true;
  } else if (isAssignee) {
    if (!hasSubmittedLink) {
      canAddInternalLink = true;
    } else {
      if (!isInternalDeadlinePassed) {
        canEditInternalLink = true;
      } else {
        canEditInternalLink = false;
        internalDisabledReason =
          "The internal deadline has passed. Members cannot edit submitted links; only the Team Leader can update it.";
      }
    }
  } else if (isInternalTask) {
    internalDisabledReason = "This internal task is assigned to another team member.";
  }

  const handleOpenEditModal = () => {
    if (isInternalTask) {
      if (!canEditInternalLink) {
        showWarning(internalDisabledReason || "Editing is disabled for this task.");
        return;
      }
      const existingLink = taskData?.submissionLink || taskData?.submission?.glink || "";
      const existingNotes = taskData?.note || taskData?.progressNotes || taskData?.submission?.note || "";
      setGithubLink(existingLink);
      setNotes(existingNotes);
      setIsEditingSubmission(true);
      setShowSubmitModal(true);
      return;
    }

    const rejectedAndOpen = Number(taskData?.submission?.statusId) === STATUS_CONSTANTS.TASK_REJECTED;
    if (isTaskDeadlinePassed && !rejectedAndOpen) {
      showWarning("The task deadline has passed. Submission editing is no longer available.");
      return;
    }

    const existingGlink = taskData?.submission?.glink || "";
    const existingNotes = taskData?.submission?.note || "";
    setGithubLink(existingGlink);
    setNotes(existingNotes);
    setIsEditingSubmission(true);
    setShowSubmitModal(true);
  };

  const handleOpenSubmitModal = () => {
    const existingGlink = taskData?.submissionLink || taskData?.submission?.glink || "";
    const existingNotes = taskData?.note || taskData?.progressNotes || taskData?.submission?.note || "";
    setGithubLink(existingGlink);
    setNotes(existingNotes);
    setIsEditingSubmission(Boolean(existingGlink));
    setShowSubmitModal(true);
  };

  const handleModalClose = () => {
    setShowSubmitModal(false);
    setIsEditingSubmission(false);
  };

  // Force re-render when props change by using a key
  const taskKey = selectedTask?.id || task?.id || phase?.id || 'default';

  // Additional effect to monitor prop changes
  useEffect(() => {
    console.log("TaskDetailsPage - Props monitoring:");
    console.log("  selectedTask?.id:", selectedTask?.id);
    console.log("  task?.id:", task?.id);
    console.log("  phase?.id:", phase?.id);
    console.log("  localTaskData?.id:", localTaskData?.id);
  }, [selectedTask?.id, task?.id, phase?.id, localTaskData?.id]);

  // Function to get current status based on server status (like TeamsProgress)
  const getCurrentStatus = (taskData) => {
    if (!taskData) return "Unknown"

    if (taskData.isInternal && taskData.status) {
      return taskData.status
    }

    const deadline = taskData.deadline || taskData.taskDeadline

    if (taskData.submission) {
      const effectiveIsLate = taskData.isLate || false;
      return StatusHelpers.getStatusText(
        getEffectiveTaskStatusId(taskData, taskData.submission),
        deadline,
        false,
        effectiveIsLate,
        taskData.submission.createdAt || taskData.submission.submittedDate
      );
    } else {
      const timeRemaining = getTimeRemaining(deadline)
      const isClientLate = timeRemaining === null
      const effectiveIsLate = taskData.isLate || isClientLate
      return StatusHelpers.getStatusText(
        taskData.statusId ?? STATUS_CONSTANTS.TASK_PENDING,
        deadline,
        true,
        effectiveIsLate
      );
    }
  }

  // Determine where to go back based on previous page
  const getBackDestination = () => {
    if (previousPage === "team-profile") {
      return "team-profile"
    } else if (previousPage === "phases" || previousPage === "phase-details") {
      return "phases"
    } else if (previousPage === "internal-tasks" || taskData?.isInternal) {
      return previousPage === "dashboard" ? "dashboard" : "internal-tasks"
    } else {
      return "dashboard"
    }
  }

  const getBackButtonText = () => {
    if (previousPage === "team-profile") {
      return "Back to Team Details"
    } else if (previousPage === "phases" || previousPage === "phase-details") {
      return "Back to Tasks"
    } else if (previousPage === "internal-tasks" || (taskData?.isInternal && previousPage !== "dashboard")) {
      return "Back to Internal Tasks"
    } else {
      return "Back to Dashboard"
    }
  }

  const backDestination = getBackDestination()
  const backButtonText = getBackButtonText()

  const getStatusColor = (status) => {
    switch (status) {
      case "Completed":
        return "#38a169"
      case "Completed Late":
        return "#d69e2e"
      case "Completed Very Late":
        return "#b7791f"
      case "Submitted":
        return "#3182ce"
      case "Submitted On Time":
        return "#3182ce"
      case "Submitted Late":
        return "#e53e3e"
      case "Submitted Very Late":
        return "#c53030"
      case "Ready for submission":
        return "#059669"
      case "Internal Review":
        return "#0d9488"
      case "In Progress":
        return "#2563eb"
      case "To Do":
        return "#64748b"
      case "Rejected":
        return "#e53e3e"
      case "Pending":
        return "#d69e2e"
      case "Late":
      case "Deadline Passed":
        return "#e53e3e"
      default:
        return "#718096"
    }
  }

  const getStatusIcon = (status) => {
    switch (status) {
      case "Completed":
      case "Completed Late":
      case "Completed Very Late":
      case "Ready for submission":
        return <CheckCircle size={16} />
      case "Submitted":
      case "Submitted On Time":
      case "Submitted Late":
      case "Submitted Very Late":
      case "Internal Review":
        return <Upload size={16} />
      case "Rejected":
        return <X size={16} />
      case "In Progress":
      case "Pending":
      case "To Do":
        return <Clock size={16} />
      case "Late":
      case "Deadline Passed":
        return <AlertTriangle size={16} />
      default:
        return <AlertCircle size={16} />
    }
  }

  const getStatusText = (statusId, deadline = null, isPendingTask = false, isLateFromServer = null, submittedDate = null) => {
    const statusText = StatusHelpers.getStatusText(statusId, deadline, isPendingTask, isLateFromServer, submittedDate);
    return `Task ${statusText}`;
  }

  const canSubmitOrEdit = Boolean(isTeamLeader);
  const isRejectedAndOpen = Number(taskData?.submission?.statusId) === STATUS_CONSTANTS.TASK_REJECTED;
  const canEditSubmission = canSubmitOrEdit && (!isTaskDeadlinePassed || isRejectedAndOpen);

  const handleSubmit = async () => {
    if (!githubLink.trim()) {
      showWarning("Please enter a deliverable URL (e.g., GitHub, Google Drive, Docs).");
      return;
    }

    if (isInternalTask) {
      const trimmedLink = githubLink.trim();
      const trimmedNotes = notes.trim();

      try {
        new URL(trimmedLink);
      } catch {
        showError("Please enter a valid URL starting with http:// or https://");
        return;
      }

      if (!isEditingSubmission && !canAddInternalLink) {
        showError(internalDisabledReason || "You cannot submit this task.");
        return;
      }
      if (isEditingSubmission && !canEditInternalLink) {
        showError(internalDisabledReason || "Editing is disabled for this task.");
        return;
      }

      setIsSubmitting(true);
      try {
        let statusText = "Submitted On Time";
        let statusId = STATUS_CONSTANTS.TASK_SUBMITTED_ON_TIME;
        let isLate = false;

        if (isInternalDeadlinePassed) {
          isLate = true;
          const deadlineDate = parseApiDate(internalDeadline);
          const now = new Date();
          const daysLate = deadlineDate ? Math.ceil((now - deadlineDate) / (1000 * 60 * 60 * 24)) : 1;
          if (daysLate > 3) {
            statusText = "Submitted Very Late";
            statusId = STATUS_CONSTANTS.TASK_SUBMITTED_LATE;
          } else {
            statusText = "Submitted Late";
            statusId = STATUS_CONSTANTS.TASK_SUBMITTED_LATE;
          }
        }

        const targetStage =
          taskData.stage === WORKFLOW_STAGES.BACKLOG || taskData.stage === WORKFLOW_STAGES.IN_PROGRESS
            ? WORKFLOW_STAGES.INTERNAL_REVIEW
            : taskData.stage;

        const res = await updateTaskSubmissionLink(
          taskData.rawId || taskData.id,
          trimmedLink,
          trimmedNotes,
          statusId,
          statusText,
          targetStage
        );

        if (res.success) {
          showSuccess(
            isEditingSubmission
              ? "Internal task deliverable updated successfully!"
              : (isLate ? `Task submitted late (${statusText})!` : "Task deliverable submitted for Internal Review!")
          );
          setShowSubmitModal(false);
          setIsEditingSubmission(false);

          setLocalTaskData((prev) => ({
            ...prev,
            submissionLink: trimmedLink,
            note: trimmedNotes,
            progressNotes: trimmedNotes,
            status: statusText,
            statusId: statusId,
            stage: targetStage,
            submission: {
              id: `sub-${prev?.id || 'it'}`,
              taskId: prev?.id,
              glink: trimmedLink,
              note: trimmedNotes,
              statusId: statusId,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            },
          }));
        } else {
          showError(res.message || "Failed to update deliverable link.");
        }
      } catch (err) {
        console.error("Internal task submit error:", err);
        showError("Failed to submit deliverable link.");
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (!canSubmitOrEdit) {
      showError("Only the team leader can submit or edit tasks.");
      return;
    }

    const effectiveUserId = currentUser?.id || currentUserId;
    if (!effectiveUserId) {
      showError("Current user not loaded. Please try again.");
      return;
    }

    // Lazy-load team if missing
    let effectiveTeam = userTeam;
    if (!effectiveTeam?.id) {
      try {
        const byLeaderResp = await axiosInstance.get(`/Teams/ByLeader/${effectiveUserId}`);
        if (byLeaderResp?.data?.id) {
          effectiveTeam = byLeaderResp.data;
          setUserTeam(effectiveTeam);
        }
      } catch (_) { }
    }

    // Fallback: check membership if not a leader
    if (!effectiveTeam?.id) {
      try {
        const membersResp = await axiosInstance.get('/TeamMembers');
        const members = membersResp.data?.$values || membersResp.data || [];
        const myMembership = members.find((m) => String(m.teamMemberAccountId) === String(effectiveUserId));
        if (myMembership && myMembership.teamId) {
          try {
            const teamResp = await axiosInstance.get(`/Teams/${myMembership.teamId}`);
            effectiveTeam = { id: teamResp.data?.id || myMembership.teamId, teamName: teamResp.data?.teamName || myMembership.teamName || "My Team" };
          } catch {
            effectiveTeam = { id: myMembership.teamId, teamName: myMembership.teamName || "My Team" };
          }
          setUserTeam(effectiveTeam);
        }
      } catch (_) { }
    }

    // Fallback for Capstone Leads OR Engineers with directly assigned tasks: fetch any team
    if (!effectiveTeam?.id && (isLeadRole || isDirectlyAssigned)) {
      try {
        const teamsResp = await axiosInstance.get('/Teams');
        const teams = teamsResp.data?.$values || teamsResp.data || [];
        if (teams.length > 0) {
          const adminTeam = teams.find(t => t.teamName?.includes("Admin") || t.teamName?.includes("System"));
          effectiveTeam = adminTeam || teams[0];
          console.log("TaskDetailsPage - Fallback: Using generic team for submission:", effectiveTeam);
        }
      } catch (err) {
        console.error("TaskDetailsPage - Failed to fetch fallback teams:", err);
      }
    }

    if (!effectiveTeam?.id) {
      showError("Cannot determine Team ID for submission. You must be associated with a team.");
      return;
    }

    if (!taskData?.id) {
      showError("Task information is missing.");
      return;
    }

    setIsSubmitting(true);

    try {
      let effectiveGradeId = taskData.gradeId ?? studentGradeId;
      if (!effectiveGradeId) {
        try {
          const dashResp = await axiosInstance.get(`/Dashboard/Student/${effectiveUserId}`);
          const dash = dashResp.data;
          effectiveGradeId = dash?.studentExtension?.gradeId ?? effectiveGradeId;
          if (!studentGradeId && effectiveGradeId) setStudentGradeId(effectiveGradeId);
        } catch (_) { }
      }

      if (!effectiveGradeId && (isLeadRole || isDirectlyAssigned)) {
        try {
          const gradesResp = await axiosInstance.get('/Grades');
          const grades = gradesResp.data?.$values || gradesResp.data || [];
          if (grades.length > 0) {
            effectiveGradeId = grades[0].id || grades[0].gradeId;
          }
        } catch (err) {
          console.error("TaskDetailsPage - Failed to fetch fallback grades:", err);
        }
      }

      if (!effectiveGradeId) {
        showError("Cannot determine grade for submission. Please contact your supervisor.");
        return;
      }

      const existingSubmissionId = taskData?.submission?.id || taskData?.submission?.taskSubmissionId || 0;
      const isResubmission = Boolean(existingSubmissionId || isEditingSubmission || taskData?.submission);

      const payload = {
        taskSubmissionId: existingSubmissionId || 0,
        teamId: effectiveTeam.id,
        teamLeaderId: effectiveUserId,
        gradeId: effectiveGradeId,
        taskId: taskData.id ?? taskData.Id,
        glink: githubLink.trim(),
        note: notes.trim() || null,
      };

      console.log("Making request to /TaskSubmissions:", payload);

      const response = isRejectedAndOpen
        ? await axiosInstance.post(`/TaskSubmissions/${existingSubmissionId}/resubmit`, {
            glink: payload.glink,
            note: payload.note,
          })
        : await axiosInstance.post(`/TaskSubmissions`, payload);

      const responseData = response.data;
      const returnedStatusId = responseData?.statusId ?? responseData?.submission?.statusId;
      const isLate = responseData?.isLate
        ?? [STATUS_CONSTANTS.TASK_SUBMITTED_LATE, STATUS_CONSTANTS.TASK_RESUBMITTED_LATE].includes(Number(returnedStatusId));
      const successMessage = isEditingSubmission
        ? (isLate ? "Submission updated (marked late)" : "Submission updated successfully!")
        : isResubmission
        ? (isLate ? "Task resubmitted late!" : "Task resubmitted successfully!")
        : (isLate ? "Task submitted late!" : "Task submitted successfully!");

      showSuccess(successMessage);
      setShowSubmitModal(false);
      setIsEditingSubmission(false);

      const newStatusId = returnedStatusId ?? (isLate ? STATUS_CONSTANTS.TASK_SUBMITTED_LATE : STATUS_CONSTANTS.TASK_SUBMITTED_ON_TIME);
      const newStatus = isLate ? "Submitted Late" : "Submitted";

      const updatedSubmission = {
        ...(taskData?.submission || {}),
        id: responseData?.submissionId || responseData?.submission?.taskSubmissionId || existingSubmissionId || taskData?.submission?.id || 1,
        taskSubmissionId: responseData?.submissionId || responseData?.submission?.taskSubmissionId || existingSubmissionId || taskData?.submission?.id || 1,
        taskId: taskData?.id,
        teamId: effectiveTeam.id,
        teamLeaderId: effectiveUserId,
        glink: githubLink.trim(),
        note: notes.trim() || null,
        statusId: newStatusId,
        isOpenForResubmission: false,
        updatedAt: new Date().toISOString(),
        feedback: null
      };

      if (taskData) {
        setLocalTaskData(prev => ({
          ...prev,
          status: newStatus,
          statusId: newStatusId,
          isLate,
          submission: updatedSubmission
        }));
      }
    } catch (error) {
      console.error("Submission error:", error);
      const errorMessage = error.response?.data?.error || error.response?.data?.message || error.response?.data || error.message || "Unknown error";
      showError(`Error submitting: ${typeof errorMessage === 'object' ? JSON.stringify(errorMessage) : errorMessage}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Countdown timer effect
  useEffect(() => {
    if (taskData && (taskData.deadline || taskData.taskDeadline)) {
      const deadlineString = taskData.deadline || taskData.taskDeadline;

      try {
        // Parse the UTC date string and convert to Cairo timezone for countdown calculation
        const utcDate = parseApiDate(deadlineString);
        if (!utcDate) {
          setRemainingTime("Error calculating deadline");
          return;
        }
        const interval = setInterval(() => {
          const now = new Date();
          const diff = utcDate - now;

          if (diff <= 0) {
            setRemainingTime("Deadline Passed");
            setCountdown({ days: 0, hours: 0, minutes: 0, seconds: 0 });
            clearInterval(interval);
            return;
          }

          const days = Math.floor(diff / (1000 * 60 * 60 * 24));
          const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
          const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
          const seconds = Math.floor((diff % (1000 * 60)) / 1000);

          setCountdown({ days, hours, minutes, seconds });

          if (days > 0) {
            setRemainingTime(`${days} days, ${hours} hours remaining`);
          } else if (hours > 0) {
            setRemainingTime(`${hours} hours, ${minutes} minutes remaining`);
          } else if (minutes > 0) {
            setRemainingTime(`${minutes} minutes, ${seconds} seconds remaining`);
          } else {
            setRemainingTime(`${seconds} seconds remaining`);
          }
        }, 1000);

        return () => clearInterval(interval);
      } catch (error) {
        console.error("Error processing deadline for countdown:", error);
        setRemainingTime("Error calculating deadline");
      }
    }
  }, [taskData])

  // Pre-fill form with existing submission data for resubmission
  useEffect(() => {
    if (taskData?.submission && Number(taskData.submission.statusId) === STATUS_CONSTANTS.TASK_REJECTED) {
      setGithubLink(taskData.submission.glink || "")
      setNotes(taskData.submission.note || "")
    }
  }, [taskData])

  // Fetch current user and team information
  useEffect(() => {
    const fetchUserAndTeamInfo = async () => {
      try {
        if (!currentUserId) {
          console.error("No currentUserId provided to TaskDetailsPage")
          return
        }

        console.log("TaskDetailsPage - Fetching user info for ID:", currentUserId)

        // Fetch current user information
        try {
          const userResponse = await axiosInstance.get(`/Account/${currentUserId}`)
          const userData = userResponse.data
          setCurrentUser(userData)
          console.log("TaskDetailsPage - User data loaded:", userData)
        } catch (error) {
          console.error("Failed to fetch user data:", error)
        }

        // Check if user is a team leader using the same logic as MyProjectPage
        try {
          let isLeader = false
          let team = null

          // Try to get team by leader. If found => user is leader
          try {
            const teamRes = await axiosInstance.get(`/Teams/ByLeader/${currentUserId}`)
            if (teamRes?.data && teamRes.data.id) {
              isLeader = true
              team = teamRes.data
              console.log("TaskDetailsPage - User is team leader, team:", team)
            }
          } catch (error) {
            console.log("TaskDetailsPage - User is not a team leader via ByLeader endpoint")
          }

          // If not a leader, check if user is a team member
          if (!isLeader) {
            try {
              const membersResp = await axiosInstance.get(`/TeamMembers`)
              const members = membersResp.data?.$values || membersResp.data || []
              const myMembership = members.find((m) => m.teamMemberAccountId === currentUserId)

              if (myMembership && myMembership.teamId) {
                // Fetch team details
                try {
                  const teamResp = await axiosInstance.get(`/Teams/${myMembership.teamId}`)
                  team = {
                    id: teamResp.data?.id || myMembership.teamId,
                    teamName: teamResp.data?.teamName || myMembership.teamName || "My Team"
                  }
                } catch (err) {
                  team = {
                    id: myMembership.teamId,
                    teamName: myMembership.teamName || "My Team"
                  }
                }
                console.log("TaskDetailsPage - User is team member, team:", team)
              }
            } catch (error) {
              console.error("Error fetching team membership:", error)
            }
          }

          setIsTeamLeader(isLeader)
          setUserTeam(team)

          // Check if user is a Capstone Lead
          if (user && isCapstoneLead(user)) {
            setIsLeadRole(true);
            // If manual team assignment didn't find a team but they are a lead, 
            // we might need to handle the "no team" case gracefully or assign a dummy
          } else {
            setIsLeadRole(false);
          }

          // Check if user is an Engineer
          const userRoles = user?.roles || [];
          const isEngineer = userRoles.some(role =>
            role.toLowerCase().includes('engineer')
          ) || user?.role?.toLowerCase().includes('engineer');
          setIsEngineerRole(isEngineer);

          // Check if task is directly assigned to current user
          if (taskData?.assignedToId && String(taskData.assignedToId) === String(currentUserId)) {
            setIsDirectlyAssigned(true);
            console.log("TaskDetailsPage - Task is directly assigned to current user (Engineer)");
          } else {
            setIsDirectlyAssigned(false);
          }

          // Get student grade if available
          if (team) {
            try {
              const studentsResponse = await axiosInstance.get(`/StudentExtensions/WithAccountDetails`)
              const studentsData = studentsResponse.data
              const studentsArray = Array.isArray(studentsData) ? studentsData : (studentsData?.$values || [])
              const currentStudent = studentsArray.find(student => student.id === currentUserId)

              if (currentStudent?.class?.gradeId) {
                setStudentGradeId(currentStudent.class.gradeId)
              }
            } catch (error) {
              console.log("Could not fetch student grade info:", error)
            }
          }

        } catch (error) {
          console.error('Error checking team leader status:', error)
          setIsTeamLeader(false)
        }
      } catch (error) {
        console.error("Error fetching user and team info:", error)
        setIsTeamLeader(false)
      }
    }

    fetchUserAndTeamInfo()
  }, [currentUserId, taskData])

  if (!taskData) {
    return (
      <div className="task-details-page">
        <div className="task-details-header">
          <button className="back-button" onClick={() => setCurrentPage("dashboard")}>
            <ArrowLeft size={20} />
            Back to Dashboard
          </button>
        </div>
        <div className="task-details-content">
          <p>No task selected</p>
        </div>
      </div>
    )
  }

  // Check if currentUserId is available
  if (!currentUserId) {
    return (
      <div className="task-details-page">
        <div className="task-details-header">
          <button className="back-button" onClick={() => setCurrentPage("dashboard")}>
            <ArrowLeft size={20} />
            Back to Dashboard
          </button>
        </div>
        <div className="task-details-content">
          <p>User information not available. Please log in again.</p>
        </div>
      </div>
    )
  }

  // Show loading state
  if (loading) {
    return (
      <div className="task-details-page">
        <div className="task-details-header">
          <button className="back-button" onClick={() => setCurrentPage(backDestination)}>
            <ArrowLeft size={20} />
            {backButtonText}
          </button>
        </div>
        <div className="task-details-content">
          <div className="loading">Loading task details...</div>
        </div>
      </div>
    );
  }



  return (
    <div className="task-details-page">
      <div className="task-details-header">
        <button className="back-button" onClick={() => setCurrentPage(backDestination)}>
          <ArrowLeft size={20} />
          {backButtonText}
        </button>
      </div>

      <div className="task-details-content">
        <div className="task-details-card">
          {/* Task Title and Status */}
          <div className="task-title-section">
            <div className="task-title-row">
              <h2>{taskData.title || taskData.taskName || `Task ${taskData.id || "Unknown"}`}</h2>
            </div>
            {taskData.isInternal && (
              <div
                className="task-status-badge"
                style={{
                  color: "#1d4ed8",
                  backgroundColor: "#eff6ff",
                  border: "1px solid #bfdbfe",
                }}
              >
                Internal Task
              </div>
            )}
            <div
              className="task-status-badge"
              style={{
                color: getStatusColor(getCurrentStatus(taskData)),
                backgroundColor: getStatusColor(getCurrentStatus(taskData)) + "20",
              }}
            >
              {getStatusIcon(getCurrentStatus(taskData))}
              {getCurrentStatus(taskData)}
            </div>
            {(taskData.isResubmitted || [99, 100].includes(Number(taskData.resubmissionStatusId || taskData.submission?.resubmissionStatusId))) && (
              <div className="task-status-badge" style={{ color: Number(taskData.resubmissionStatusId || taskData.submission?.resubmissionStatusId) === 100 ? '#b91c1c' : '#1d4ed8', backgroundColor: Number(taskData.resubmissionStatusId || taskData.submission?.resubmissionStatusId) === 100 ? '#fee2e2' : '#dbeafe' }}>
                {getResubmissionStatusText(taskData.resubmissionStatusId || taskData.submission?.resubmissionStatusId)}
              </div>
            )}
          </div>

          {/* Deadline Countdown - Most Important */}
          <div className="deadline-countdown">
            <h3>Time Remaining</h3>
            <div className="countdown-timer">
              <div className="countdown-item">
                <span className="countdown-number">{countdown.days}</span>
                <span className="countdown-label">Days</span>
              </div>
              <div className="countdown-separator">:</div>
              <div className="countdown-item">
                <span className="countdown-number">{countdown.hours.toString().padStart(2, "0")}</span>
                <span className="countdown-label">Hours</span>
              </div>
              <div className="countdown-separator">:</div>
              <div className="countdown-item">
                <span className="countdown-number">{countdown.minutes.toString().padStart(2, "0")}</span>
                <span className="countdown-label">Minutes</span>
              </div>
              <div className="countdown-separator">:</div>
              <div className="countdown-item">
                <span className="countdown-number">{countdown.seconds.toString().padStart(2, "0")}</span>
                <span className="countdown-label">Seconds</span>
              </div>
            </div>
            <p className="countdown-text">{remainingTime}</p>
          </div>

          {/* Essential Task Information */}
          <div className="task-essential-info">
            <div className="task-description-section">
              <h3>What you need to do</h3>
              <p className="task-description-text">
                {taskData.description || taskData.taskDescription || "No description available for this task."}
              </p>

              {/* Internal Task Information & Deliverable */}
              {taskData.isInternal ? (
                <>
                  {taskData.assignedToName && (
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        padding: "10px 16px",
                        background: "#f8fafc",
                        borderRadius: "8px",
                        border: "1px solid #e2e8f0",
                        marginTop: "16px",
                      }}
                    >
                      <User size={18} style={{ color: "#2563eb" }} />
                      <span style={{ fontSize: "14px", color: "#475569", fontWeight: 500 }}>
                        Assigned Member:
                      </span>
                      <span style={{ fontSize: "14px", color: "#0f172a", fontWeight: 600 }}>
                        {taskData.assignedToName}
                      </span>
                      {taskData.teamName && (
                        <span style={{ fontSize: "13px", color: "#64748b", marginLeft: "auto" }}>
                          {taskData.teamName}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Internal Task Submission Flow (Details page is the sole link submission route) */}
                  {!hasSubmittedLink ? (
                    <div className="submit-section" style={{ marginTop: "20px" }}>
                      <button
                        type="button"
                        className="submit-task-btn"
                        onClick={handleOpenSubmitModal}
                        disabled={!canAddInternalLink}
                        title={
                          !canAddInternalLink
                            ? (internalDisabledReason || "You cannot submit this task")
                            : isInternalDeadlinePassed
                            ? "Submit deliverable late"
                            : "Submit task deliverable"
                        }
                      >
                        {canAddInternalLink
                          ? (isInternalDeadlinePassed ? "Submit Task Deliverable Late" : "Submit Task Deliverable")
                          : "Submit Deliverable (Assigned Member Only)"}
                      </button>
                      {!canAddInternalLink && internalDisabledReason && (
                        <p className="submit-note">{internalDisabledReason}</p>
                      )}
                      {isInternalDeadlinePassed && canAddInternalLink && (
                        <p
                          className="late-submission-warning"
                          style={{
                            color: "#e53e3e",
                            backgroundColor: "#fff5f5",
                            padding: "8px 12px",
                            borderRadius: "6px",
                            border: "1px solid #fed7d7",
                            marginTop: "10px",
                          }}
                        >
                          ⏰ The internal deadline has passed. You can still submit your link, but your status will be recorded as late.
                        </p>
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="submit-section already-submitted-section" style={{ marginTop: "20px" }}>
                        <button
                          type="button"
                          className="submit-task-btn edit-submission-btn"
                          onClick={handleOpenEditModal}
                          disabled={!canEditInternalLink}
                          title={
                            !canEditInternalLink
                              ? (internalDisabledReason || "Editing is disabled")
                              : "Edit your submitted deliverable link"
                          }
                        >
                          <Pencil size={15} />
                          <span>Edit Deliverable Link</span>
                        </button>
                        <p className="submission-edit-hint">
                          {effectiveIsLeader
                            ? "Team Leaders can edit or update task links anytime before or after the internal deadline."
                            : isInternalDeadlinePassed
                            ? "The internal deadline has passed. Submission editing is locked for members. Only the Team Leader can update it."
                            : "You can update your link and notes until the internal deadline."}
                        </p>
                      </div>

                      <div className="submission-info" style={{ marginTop: "20px" }}>
                        <h4>Submission Details</h4>
                        <div className="submission-details">
                          <div className="submission-detail-item">
                            <div className="detail-icon">
                              <SubmissionLinkIcon url={taskData.submissionLink || taskData.submission?.glink} size={20} />
                            </div>
                            <div className="detail-content">
                              <span className="detail-label">Deliverable URL:</span>
                              <a
                                href={formatExternalUrl(taskData.submissionLink || taskData.submission?.glink)}
                                target="_blank"
                                rel="noreferrer"
                                className="detail-link"
                              >
                                {taskData.submissionLink || taskData.submission?.glink}
                              </a>
                            </div>
                          </div>

                          {(taskData.note || taskData.progressNotes || taskData.submission?.note) && (
                            <div className="submission-detail-item">
                              <div className="detail-icon">
                                <StickyNote size={20} />
                              </div>
                              <div className="detail-content">
                                <span className="detail-label">Notes:</span>
                                <span className="detail-valuee">
                                  {taskData.note || taskData.progressNotes || taskData.submission?.note}
                                </span>
                              </div>
                            </div>
                          )}

                          {(taskData.feedback || taskData.leaderComment || taskData.submission?.feedback) && (
                            <div className="submission-detail-item">
                              <div className="detail-icon">
                                <MessageSquare size={20} />
                              </div>
                              <div className="detail-content">
                                <span className="detail-label">Leader Feedback / Changes:</span>
                                <span className="detail-valuee">
                                  {taskData.feedback || taskData.leaderComment || taskData.submission?.feedback}
                                </span>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </>
                  )}
                </>
              ) : (
                /* Regular class task submission section */
                <>
                  {/* If NOT yet submitted: Show Submit Task button */}
                  {!taskData.submission && (
                    <div className="submit-section">
                      <button
                        className="submit-task-btn"
                        onClick={handleOpenSubmitModal}
                        disabled={!canSubmitOrEdit}
                        title={
                          !canSubmitOrEdit
                            ? "Only the team leader can submit tasks"
                            : getCurrentStatus(taskData) === "Deadline Passed"
                            ? "Submit task late"
                            : "Submit task"
                        }
                      >
                        {canSubmitOrEdit
                          ? getCurrentStatus(taskData) === "Deadline Passed"
                            ? "Submit Task Late"
                            : "Submit Task"
                          : "Submit Task (Team Leader Only)"}
                      </button>
                      {!canSubmitOrEdit && (
                        <p className="submit-note">Only the team leader can submit tasks for the team.</p>
                      )}
                      {getCurrentStatus(taskData) === "Deadline Passed" && (
                        <p className="late-submission-warning" style={{ color: "#e53e3e", backgroundColor: "#fff5f5", padding: "8px 12px", borderRadius: "6px", border: "1px solid #fed7d7" }}>
                          ⏰ This task is overdue. You can still submit it, but it will be marked as late and may affect your grade.
                        </p>
                      )}
                    </div>
                  )}

                  {/* If ALREADY submitted: Show Edit Submission action */}
                  {Boolean(taskData.submission) && (
                    <div className="submit-section already-submitted-section">
                      <button
                        type="button"
                        className="submit-task-btn edit-submission-btn"
                        onClick={handleOpenEditModal}
                        disabled={!canEditSubmission}
                        title={
                          isTaskDeadlinePassed && !isRejectedAndOpen
                            ? "The task deadline has passed"
                            : canSubmitOrEdit
                            ? "Edit your submitted task deliverable"
                            : "Only the team leader can edit submissions"
                        }
                      >
                        <Pencil size={15} />
                        <span>{Number(taskData.submission?.statusId) === STATUS_CONSTANTS.TASK_REJECTED ? "Resubmit Task" : "Edit Submission"}</span>
                      </button>
                      <p className="submission-edit-hint">
                        {isTaskDeadlinePassed && !isRejectedAndOpen
                          ? "The deadline has passed. Submission editing is disabled."
                          : isRejectedAndOpen
                          ? "This task was rejected. The team leader can resubmit corrections even though the original deadline passed."
                          : "The team leader can update the link or notes until the deadline."}
                      </p>
                      {(getCurrentStatus(taskData) === "Submitted Late" || getCurrentStatus(taskData) === "Submitted Very Late") && (
                        <p className="late-submission-note" style={{ color: "#e53e3e", backgroundColor: "#fff5f5", padding: "8px 12px", borderRadius: "6px", border: "1px solid #fed7d7" }}>
                          ⏰ This task was submitted after the deadline. Late submissions may affect your grade.
                        </p>
                      )}
                      {(getCurrentStatus(taskData) === "Completed Late" || getCurrentStatus(taskData) === "Completed Very Late") && (
                        <p className="late-completion-note" style={{ color: "#d69e2e", backgroundColor: "#fffaf0", padding: "8px 12px", borderRadius: "6px", border: "1px solid #fed7d7" }}>
                          ⏰ This task was completed after the deadline. Late completions may affect your grade.
                        </p>
                      )}
                    </div>
                  )}

                  {/* Show submission info if task has submission details */}
                  {Boolean(taskData.submission) && (
                    <div className="submission-info">
                      <h4>Submission Details</h4>
                      <div className="submission-details">
                        <div className="submission-detail-item">
                          <div className="detail-icon">
                            <SubmissionLinkIcon url={taskData.submission.glink} size={20} />
                          </div>
                          <div className="detail-content">
                            <span className="detail-label">Task Link:</span>
                            <a href={formatExternalUrl(taskData.submission.glink)} target="_blank" rel="noreferrer" className="detail-link">
                              {taskData.submission.glink}
                            </a>
                          </div>
                        </div>

                        {taskData.submission.note && (
                          <div className="submission-detail-item">
                            <div className="detail-icon">
                              <StickyNote size={20} />
                            </div>
                            <div className="detail-content">
                              <span className="detail-label">Notes:</span>
                              <span className="detail-valuee">{taskData.submission.note}</span>
                            </div>
                          </div>
                        )}

                        {isStudent(user) && (
                          <div className="submission-detail-item">
                            <div className="detail-icon">
                              <MessageSquare size={20} />
                            </div>
                            <div className="detail-content">
                              <span className="detail-label">Reviewer Feedback:</span>
                              <span className="detail-valuee">
                                {taskData.submission.feedback &&
                                  taskData.submission.feedback.trim() &&
                                  taskData.submission.feedback !== "8"
                                  ? taskData.submission.feedback
                                  : "No feedback provided yet"}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Key Details Only */}
            <div className="task-key-details">
              <h3>Key Details</h3>
              <div className="detail-item">
                <Calendar size={16} />
                <span className="detail-label">Deadline:</span>
                <span className="detail-value">
                  {taskData.deadline || taskData.taskDeadline
                    ? `${formatCairoDate(taskData.deadline || taskData.taskDeadline)}`
                    : "Not specified"}
                </span>
              </div>

              <div className="detail-item">
                {getStatusIcon(getCurrentStatus(taskData))}
                <span className="detail-label">Status:</span>
                <span className="detail-value" style={{ color: getStatusColor(getCurrentStatus(taskData)) }}>
                  {getCurrentStatus(taskData)}
                </span>
              </div>

              {userTeam && (
                <div className="detail-item">
                  <User size={16} />
                  <span className="detail-label">Your Team:</span>
                  <span className="detail-value">{userTeam.teamName}</span>
                </div>
              )}

              <div className="detail-item">
                <span className="detail-label">Your Role:</span>
                <span className="detail-value" style={{ color: isLeadRole ? "#8b5cf6" : (isTeamLeader ? "#38a169" : (isDirectlyAssigned ? "#3182ce" : "#d69e2e")) }}>
                  {isLeadRole ? "Capstone Lead" : (isTeamLeader ? "Team Leader" : (isDirectlyAssigned ? "Assigned Engineer" : "Team Member"))}
                </span>
              </div>

              {taskData.githubLink && (
                <div className="detail-item">
                  <SubmissionLinkIcon url={taskData.githubLink} size={16} />
                  <span className="detail-label">
                    {getLinkType(taskData.githubLink) === "github" ? "Repository:" : "Task Link:"}
                  </span>
                  <a href={formatExternalUrl(taskData.githubLink)} target="_blank" rel="noopener noreferrer" className="detail-link">
                    {getLinkType(taskData.githubLink) === "github" ? "View on GitHub" : "Open Link"}
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Submit / Edit Modal */}
      {showSubmitModal && (
        <div className="submit-modal-overlay">
          <div className="submit-modal">
            <div className="submit-modal-header">
              <h3>
                {isEditingSubmission
                  ? "Edit Task Submission"
                  : taskData?.status === "Rejected"
                  ? "Resubmit Task"
                  : "Submit Task"}
              </h3>
              <button className="close-modal-btn" onClick={handleModalClose}>
                <X size={20} />
              </button>
            </div>
            <div className="submit-modal-content">
              <div className="form-group">
                <label htmlFor="githubLink">Task Link *</label>
                <input
                  type="url"
                  id="githubLink"
                  value={githubLink}
                  onChange={(e) => setGithubLink(e.target.value)}
                  placeholder="https://..."
                  className="github-input"
                />
              </div>
              <div className="form-group">
                <label htmlFor="notes">Additional Notes (Optional)</label>
                <textarea
                  id="notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Add any notes about your submission..."
                  className="notes-input"
                  rows="3"
                />
              </div>
              <div className="submit-modal-actions">
                <button className="cancel-btn" onClick={handleModalClose} disabled={isSubmitting}>
                  Cancel
                </button>
                <button className="submit-btn" onClick={handleSubmit} disabled={isSubmitting || !githubLink.trim()}>
                  {isSubmitting
                    ? "Saving..."
                    : isEditingSubmission
                    ? "Save Changes"
                    : taskData?.status === "Rejected"
                    ? "Resubmit"
                    : "Submit"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default TaskDetailsPage

// Note: This component now receives dynamic user data from the Dashboard
// No more hardcoded ID = 9, uses currentUserId prop instead
