/**
 * Task Filtering Utility
 * Handles the cascading assignment system for tasks.
 */

const getNormalizedIds = (entity = {}) => ({
  gradeId: entity.gradeId ?? entity.GradeId ?? null,
  classId: entity.classId ?? entity.ClassId ?? null,
  teamId: entity.teamId ?? entity.TeamId ?? null,
  assignedToId: entity.assignedToId ?? entity.AssignedToId ?? null,
})

const sameId = (left, right) => left != null && right != null && String(left) === String(right)

const getTeamAccountIds = (team = {}) => {
  const members = team.teamMembers ?? team.TeamMembers ?? []
  return [
    team.teamLeaderAccountId ?? team.TeamLeaderAccountId ?? null,
    ...members.map(member => member.id ?? member.accountId ?? member.AccountId
      ?? member.teamMemberAccountId ?? member.TeamMemberAccountId ?? null),
  ].filter(id => id != null)
}

/**
 * Determines if a task should be shown to a specific student/team.
 * Team-level tasks may arrive without a classId, so teamId takes priority.
 */
export const shouldShowTask = (task, studentInfo) => {
  const taskIds = getNormalizedIds(task)
  const viewerIds = getNormalizedIds(studentInfo)

  if (taskIds.assignedToId != null) {
    const viewerAccountId = studentInfo.accountId ?? studentInfo.AccountId
      ?? studentInfo.studentId ?? studentInfo.StudentId ?? studentInfo.userId ?? studentInfo.UserId ?? studentInfo.id
    return sameId(taskIds.assignedToId, viewerAccountId)
  }

  if (taskIds.gradeId && viewerIds.gradeId && !sameId(taskIds.gradeId, viewerIds.gradeId)) {
    return false
  }

  if (taskIds.teamId) {
    return sameId(taskIds.teamId, viewerIds.teamId)
  }

  if (taskIds.classId) {
    return sameId(taskIds.classId, viewerIds.classId)
  }

  if (taskIds.gradeId) {
    return sameId(taskIds.gradeId, viewerIds.gradeId)
  }

  return false
}

/**
 * Filters tasks for a specific student/team.
 */
export const filterTasksForStudent = (tasks, studentInfo) => {
  return tasks.filter((task) => shouldShowTask(task, studentInfo))
}

/**
 * Filters tasks for a specific team.
 */
export const filterTasksForTeam = (tasks, teamInfo) => {
  const normalizedTeamInfo = {
    ...teamInfo,
    teamId: teamInfo.teamId ?? teamInfo.TeamId ?? teamInfo.id ?? teamInfo.Id ?? null,
  }
  const teamAccountIds = getTeamAccountIds(teamInfo)
  return tasks.filter((task) => {
    const { assignedToId } = getNormalizedIds(task)
    if (assignedToId != null) return teamAccountIds.some(accountId => sameId(accountId, assignedToId))
    return shouldShowTask(task, normalizedTeamInfo)
  })
}

/**
 * Gets task assignment type description.
 */
export const getTaskAssignmentType = (task) => {
  const { gradeId, classId, teamId, assignedToId } = getNormalizedIds(task)

  if (assignedToId) {
    return "Direct assignment"
  }

  if (teamId) {
    return "Team-level"
  }

  if (classId) {
    return "Class-level"
  }

  if (gradeId) {
    return "Grade-level"
  }

  return "Unknown"
}
