import { STATUS_CONSTANTS } from "./statusConstants.js"

export const isSharedScopeTask = (task) =>
  Boolean(task) &&
  (task.teamId ?? task.TeamId ?? null) == null &&
  (task.assignedToId ?? task.AssignedToId ?? null) == null

// A task row is shared by every team at grade/class scope. Its StatusId therefore
// cannot override the current team's submission status, and an unsubmitted team
// must stay Pending rather than inheriting a mutated shared task status.
export const getEffectiveTaskStatusId = (task, submission) => {
  if (submission?.statusId != null) return submission.statusId
  if (isSharedScopeTask(task)) return STATUS_CONSTANTS.TASK_PENDING
  return task?.submissionStatusId ?? task?.statusId ?? STATUS_CONSTANTS.TASK_PENDING
}
