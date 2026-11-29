import test from 'node:test'
import assert from 'node:assert/strict'

import { filterTasksForTeam } from './taskFiltering.js'

const team = {
  id: 7,
  gradeId: 3,
  classId: 12,
  teamLeaderAccountId: 100,
  teamMembers: [{ id: 101 }, { teamMemberAccountId: 102 }],
}

test('includes direct tasks assigned to the team leader or a team member', () => {
  const tasks = [
    { id: 1, assignedToId: 100, classId: 12 },
    { id: 2, assignedToId: '102', classId: 12 },
    { id: 3, assignedToId: 999, classId: 12 },
  ]

  assert.deepEqual(filterTasksForTeam(tasks, team).map(task => task.id), [1, 2])
})

test('keeps grade, class, and team assignment rules without duplicates', () => {
  const tasks = [
    { id: 1, gradeId: 3 },
    { id: 2, gradeId: 3, classId: 12 },
    { id: 3, gradeId: 3, classId: 12, teamId: 7 },
    { id: 4, gradeId: 3, classId: 12, teamId: 8 },
  ]

  assert.deepEqual(filterTasksForTeam(tasks, team).map(task => task.id), [1, 2, 3])
})
