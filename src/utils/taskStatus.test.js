import test from "node:test"
import assert from "node:assert/strict"

import { getEffectiveTaskStatusId } from "./taskStatus.js"

test("team submission status overrides the shared task pending status", () => {
  const task = { id: 10, statusId: 1 }
  const submission = { taskId: 10, teamId: 37, statusId: 10 }

  assert.equal(getEffectiveTaskStatusId(task, submission), 10)
})

test("falls back to task status when the team has no submission", () => {
  assert.equal(getEffectiveTaskStatusId({ statusId: 1 }, null), 1)
})

test("shared grade/class task with no submission stays Pending even if shared statusId was mutated", () => {
  assert.equal(
    getEffectiveTaskStatusId({ id: 122, gradeId: 3, classId: 11, teamId: null, statusId: 13 }, null),
    1
  )
})

test("team-specific task with no submission keeps its task statusId", () => {
  assert.equal(getEffectiveTaskStatusId({ id: 200, teamId: 46, statusId: 12 }, null), 12)
})
