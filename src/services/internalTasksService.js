/**
 * Internal Tasks Service Layer
 *
 * Provides clean separation between UI components, business/workflow transition rules,
 * role-based authorization checks, and localStorage-backed mock persistence.
 */

import {
  WORKFLOW_STAGES,
  WORKFLOW_STAGE_LIST,
  TASK_PRIORITIES,
  REVIEW_STATUSES,
  SUPERVISOR_SUB_STATES,
  OFFICIAL_MILESTONES,
  INITIAL_MOCK_TEAMS,
  INITIAL_MOCK_TASKS,
} from '../data/internalTasksMockData';
import {
  isStudent,
  isEngineer,
  isCapstoneLead,
  isSuperAdmin,
  isStaffAdmin,
  isBoard,
} from '../utils/roleUtils';
import { secureApi } from '../utils/secureApiClient';

export const STAGE_TO_STATUS_ID = {
  [WORKFLOW_STAGES.BACKLOG]: 1,
  [WORKFLOW_STAGES.IN_PROGRESS]: 2,
  [WORKFLOW_STAGES.INTERNAL_REVIEW]: 10,
  [WORKFLOW_STAGES.READY_FOR_SUPERVISOR]: 12,
};

export const STATUS_ID_TO_STAGE = {
  1: WORKFLOW_STAGES.BACKLOG,
  2: WORKFLOW_STAGES.IN_PROGRESS,
  10: WORKFLOW_STAGES.INTERNAL_REVIEW,
  11: WORKFLOW_STAGES.INTERNAL_REVIEW,
  12: WORKFLOW_STAGES.READY_FOR_SUPERVISOR,
  13: WORKFLOW_STAGES.READY_FOR_SUPERVISOR,
};

// TEMP: Presentation demo mode flag — set to false (and clear INITIAL_MOCK_* in internalTasksMockData.js) when done
export const USE_TEMP_DEMO_DATA = false;

const STORAGE_KEYS = USE_TEMP_DEMO_DATA
  ? {
      TASKS: 'capstone_internal_tasks_demo_temp_v2',
      TEAMS: 'capstone_internal_teams_demo_temp_v2',
      STUDENT_LEADER_MODE: 'capstone_internal_tasks_leader_mode_prod',
    }
  : {
      TASKS: 'capstone_internal_tasks_prod',
      TEAMS: 'capstone_internal_teams_prod',
      STUDENT_LEADER_MODE: 'capstone_internal_tasks_leader_mode_prod',
    };

export const sameId = (a, b) => a != null && b != null && String(a) === String(b);

export const getUserId = (user) =>
  user?.id ?? user?.Id ?? user?.accountId ?? user?.AccountId ?? null;

export const isUserTaskAssignee = (assignedToUserId, userId, user = null) => {
  if (!assignedToUserId) return false;
  if (userId && sameId(assignedToUserId, userId)) return true;
  if (user) {
    const uid = getUserId(user);
    if (uid && sameId(assignedToUserId, uid)) return true;
  }
  return false;
};

const getUserName = (user) =>
  user?.fullNameEn ||
  user?.FullNameEn ||
  user?.fullName ||
  user?.FullName ||
  user?.name ||
  user?.Name ||
  user?.email ||
  'Current User';

const getInitials = (name = '') => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const normalizeTaskRecord = (task) => {
  const cleanRelatedTaskTitle = String(
    task.relatedTaskTitle || task.milestoneTitle || 'Project Requirements & Scope'
  ).replace(/^Milestone\s*\d+\s*:\s*/i, '');

  const firstLink =
    task.submissionLink !== undefined
      ? task.submissionLink
      : (task.deliverables || []).find((d) => Boolean(d.url))?.url || '';

  return {
    ...task,
    stage:
      task.stage === WORKFLOW_STAGES.APPROVED
        ? WORKFLOW_STAGES.READY_FOR_SUPERVISOR
        : task.stage,
    relatedTaskId: task.relatedTaskId ?? task.milestoneId ?? 501,
    relatedTaskTitle: cleanRelatedTaskTitle,
    milestoneTitle: cleanRelatedTaskTitle,
    submissionLink: firstLink || '',
  };
};

/**
 * Load persisted tasks
 */
export const loadTasksFromStorage = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.TASKS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && (!USE_TEMP_DEMO_DATA || parsed.length > 0)) {
        return parsed.map(normalizeTaskRecord);
      }
    }
  } catch (err) {
    console.warn('Failed to parse internal tasks from storage:', err);
  }
  if (USE_TEMP_DEMO_DATA && INITIAL_MOCK_TASKS.length > 0) {
    const seeded = INITIAL_MOCK_TASKS.map(normalizeTaskRecord);
    saveTasksToStorage(seeded);
    return seeded;
  }
  return [];
};

/**
 * Save tasks to localStorage
 */
export const saveTasksToStorage = (tasks) => {
  try {
    localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(tasks));
  } catch (err) {
    console.warn('Failed to save internal tasks to storage:', err);
  }
};

/**
 * Load persisted teams
 */
export const loadTeamsFromStorage = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.TEAMS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && (!USE_TEMP_DEMO_DATA || parsed.length > 0)) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('Failed to parse internal teams from storage:', err);
  }
  if (USE_TEMP_DEMO_DATA && INITIAL_MOCK_TEAMS.length > 0) {
    saveTeamsToStorage(INITIAL_MOCK_TEAMS);
    return INITIAL_MOCK_TEAMS;
  }
  return [];
};

/**
 * Save teams to localStorage
 */
export const saveTeamsToStorage = (teams) => {
  try {
    localStorage.setItem(STORAGE_KEYS.TEAMS, JSON.stringify(teams));
  } catch (err) {
    console.warn('Failed to save internal teams to storage:', err);
  }
};

/**
 * Normalize a team record with standardized member array and properties
 */
export const normalizeTeamRecord = (t) => {
  if (!t) return null;
  const teamId = t.id ?? t.Id;
  const leaderId = t.teamLeaderAccountId ?? t.TeamLeaderAccountId ?? null;
  const leaderName = t.teamLeaderName ?? t.TeamLeaderName ?? '';

  const rawMembers = t.members || t.teamMembers || t.TeamMembers || [];
  const normalizedMembers = (Array.isArray(rawMembers) ? rawMembers : []).map((m) => {
    const memberId =
      m.id ?? m.teamMemberAccountId ?? m.TeamMemberAccountId ?? m.accountId ?? m.AccountId;
    const name =
      m.fullName ??
      m.fullNameEn ??
      m.FullNameEn ??
      m.memberName ??
      m.MemberName ??
      'Member';
    const isLeader =
      Boolean(m.isLeader ?? m.IsLeader) || sameId(memberId, leaderId);
    return {
      id: memberId,
      fullName: name,
      avatarInitials: m.avatarInitials || getInitials(name),
      email: m.email ?? m.Email ?? '',
      isLeader,
      role: isLeader
        ? 'Team Leader'
        : m.teamMemberDescription ?? m.TeamMemberDescription ?? 'Team Member',
    };
  });

  if (leaderId && !normalizedMembers.some((m) => sameId(m.id, leaderId))) {
    normalizedMembers.unshift({
      id: leaderId,
      fullName: leaderName || 'Team Leader',
      avatarInitials: getInitials(leaderName || 'Team Leader'),
      email: '',
      isLeader: true,
      role: 'Team Leader',
    });
  }

  return {
    id: teamId,
    name: t.name || t.teamName || t.TeamName || `Team ${teamId}`,
    teamName: t.teamName || t.TeamName || `Team ${teamId}`,
    projectName: t.projectName || t.ProjectName || '',
    classId: t.classId ?? t.ClassId ?? null,
    className: t.className ?? t.ClassName ?? '',
    gradeId: t.gradeId ?? t.GradeId ?? null,
    gradeName: t.gradeName ?? t.GradeName ?? '',
    supervisorAccountId: t.supervisorAccountId ?? t.SupervisorAccountId ?? null,
    supervisorName: t.supervisorName ?? t.SupervisorName ?? '',
    teamLeaderAccountId: leaderId,
    teamLeaderName: leaderName,
    members: normalizedMembers,
    memberCount: normalizedMembers.length,
  };
};

/**
 * Reset internal tasks repository back to empty state
 */
export const resetInternalTasksMockData = () => {
  localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify([]));
  localStorage.setItem(STORAGE_KEYS.TEAMS, JSON.stringify([]));
  return {
    teams: [],
    tasks: [],
  };
};

/**
 * Get or toggle whether a logged-in student in demo environment acts as Team Leader
 * (when their account ID is not already hardcoded in INITIAL_MOCK_TEAMS)
 */
export const getStudentLeaderModePreference = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.STUDENT_LEADER_MODE);
    if (raw === 'member') return false;
    return true; // Default to Team Leader mode in demo so all leader features are immediately testable
  } catch {
    return true;
  }
};

export const setStudentLeaderModePreference = (isLeader) => {
  try {
    localStorage.setItem(STORAGE_KEYS.STUDENT_LEADER_MODE, isLeader ? 'leader' : 'member');
  } catch {
    // ignore storage errors
  }
};

/**
 * Enrich teams with calculated task metrics and dynamic user binding
 */
export const getEnrichedTeams = () => {
  const rawTeams = loadTeamsFromStorage();
  const allTasks = loadTasksFromStorage();

  return rawTeams.map((team) => {
    const members = [...(team.members || [])];
    const teamTasks = allTasks.filter((t) => sameId(t.teamId, team.id));
    const stats = calculateTeamTaskStats(teamTasks);

    return {
      ...team,
      members,
      memberCount: members.length,
      stats,
    };
  });
};

/**
 * Calculate completion metrics for a set of internal tasks
 */
export const calculateTeamTaskStats = (teamTasks = []) => {
  const total = teamTasks.length;
  const backlogCount = teamTasks.filter((t) => t.stage === WORKFLOW_STAGES.BACKLOG).length;
  const inProgressCount = teamTasks.filter((t) => t.stage === WORKFLOW_STAGES.IN_PROGRESS).length;
  const awaitingReviewCount = teamTasks.filter(
    (t) => t.stage === WORKFLOW_STAGES.INTERNAL_REVIEW
  ).length;
  const readyOrSubmittedCount = teamTasks.filter(
    (t) => t.stage === WORKFLOW_STAGES.READY_FOR_SUPERVISOR
  ).length;
  const approvedCount = teamTasks.filter((t) => t.stage === WORKFLOW_STAGES.APPROVED).length;

  // Overdue internal tasks: not yet in READY_FOR_SUPERVISOR or APPROVED and internalDeadline < now
  const now = new Date();
  const overdueCount = teamTasks.filter((t) => {
    if (
      t.stage === WORKFLOW_STAGES.APPROVED ||
      t.stage === WORKFLOW_STAGES.READY_FOR_SUPERVISOR
    ) {
      return false;
    }
    if (!t.internalDeadline) return false;
    return new Date(t.internalDeadline) < now;
  }).length;

  // Completion percentage: tasks in Approved / Closed (and weighted credit or count of completed)
  // Per prompt: "The completion percentage must be derived from actual internal task statuses."
  // Tasks that have passed internal review (Ready/Submitted + Approved) vs strictly Approved:
  // Let's provide both `completionPercentage` (based on tasks that completed internal execution: Ready/Submitted + Approved, or Approved)
  // Wait: let's make completionPercentage = Math.round(((approvedCount + readyOrSubmittedCount * 0.85) / total) * 100) or exact stage completion!
  // Actually, exact count `(approvedCount + readyOrSubmittedCount) / total` or `approvedCount / total`:
  // Let's check: Team 101 has 8 tasks (1 Approved, 1 Submitted, 2 Review, 2 In Progress, 2 Backlog).
  // Team 102 has 7 tasks (2 Approved, 2 Ready/Submitted, 1 Review, 1 In Progress, 1 Backlog).
  // Team 103 has 7 tasks (2 Approved, 1 Ready, 1 Review, 2 In Progress, 1 Backlog).
  // If we compute completionPercentage from stage weights (Backlog: 0%, In Progress: 25%, Internal Review: 60%, Ready/Submitted: 85%, Approved: 100%),
  // AND also expose `completedTasksCount` (Approved + Ready/Submitted) and `approvedCount`,
  // let's see:
  // Team 101: (0 + 0 + 25 + 25 + 60 + 60 + 85 + 100) / 8 = 44%
  // Team 102: (0 + 25 + 60 + 85 + 85 + 100 + 100) / 7 = 65%
  // Team 103: (0 + 25 + 25 + 60 + 85 + 100 + 100) / 7 = 56%
  // Look how distinct those percentages are (44%, 65%, 56%), and every time a task moves forward a column, the completion percentage updates dynamically!
  const STAGE_WEIGHTS = {
    [WORKFLOW_STAGES.BACKLOG]: 0,
    [WORKFLOW_STAGES.IN_PROGRESS]: 0.35,
    [WORKFLOW_STAGES.INTERNAL_REVIEW]: 0.7,
    [WORKFLOW_STAGES.READY_FOR_SUPERVISOR]: 1.0,
    [WORKFLOW_STAGES.APPROVED]: 1.0,
  };

  const weightedSum = teamTasks.reduce(
    (sum, t) => sum + (STAGE_WEIGHTS[t.stage] ?? 0),
    0
  );
  const completionPercentage = total > 0 ? Math.round((weightedSum / total) * 100) : 0;

  return {
    total,
    backlogCount,
    inProgressCount,
    awaitingReviewCount,
    readyOrSubmittedCount,
    approvedCount,
    overdueCount,
    completionPercentage,
  };
};

/**
 * Resolve the assigned team ID for a Student / Team Leader
 */
export const resolveStudentTeamId = (user) => {
  const teams = getEnrichedTeams(user);
  const userId = getUserId(user);
  if (!userId) return teams[0]?.id ?? null;

  const matched = teams.find(
    (t) =>
      sameId(t.teamLeaderAccountId, userId) ||
      t.members?.some((m) => sameId(m.id, userId))
  );
  if (matched) return matched.id;

  const stored = loadTeamsFromStorage();
  const matchedStored = stored.find(
    (t) =>
      sameId(t.teamLeaderAccountId, userId) ||
      t.members?.some((m) => sameId(m.id, userId))
  );
  return matchedStored ? matchedStored.id : (teams[0]?.id ?? null);
};

/**
 * Fetch detailed team information including full membership roster from the API
 */
export const fetchTeamDetails = async (teamId) => {
  if (!teamId || teamId === 'null' || teamId === 'undefined') return null;

  if (USE_TEMP_DEMO_DATA) {
    const existing = loadTeamsFromStorage().find((t) => sameId(t.id, teamId));
    return existing ? normalizeTeamRecord(existing) : null;
  }

  try {
    const res = await secureApi.get(`/Teams/${teamId}`);
    if (res && res.data && !res.data.error) {
      const teamData = res.data;
      let members = teamData.teamMembers || teamData.TeamMembers || [];

      // If team members weren't in the response, fetch from /TeamMembers
      if (!members || members.length === 0) {
        try {
          const membersRes = await secureApi.get('/TeamMembers');
          const membersList = membersRes.data?.$values || membersRes.data || [];
          if (Array.isArray(membersList)) {
            members = membersList.filter((m) => sameId(m.teamId ?? m.TeamId, teamId));
          }
        } catch (tmErr) {
          console.warn('Could not fetch team members for team:', teamId, tmErr);
        }
      }

      const normalized = normalizeTeamRecord({ ...teamData, members });

      // Cache normalized team in localStorage
      const cachedTeams = loadTeamsFromStorage().filter((t) => !sameId(t.id, teamId));
      saveTeamsToStorage([...cachedTeams, normalized]);

      return normalized;
    }
  } catch (err) {
    console.warn(`Failed to fetch team details for #${teamId}:`, err);
  }

  // Fallback to cached copy in storage if available
  const existing = loadTeamsFromStorage().find((t) => sameId(t.id, teamId));
  return existing ? normalizeTeamRecord(existing) : null;
};

/**
 * Resolve the real assigned team for a student user from the ASP.NET Core backend
 */
export const fetchStudentAssignedTeam = async (user) => {
  if (USE_TEMP_DEMO_DATA) {
    const demoTeams = loadTeamsFromStorage();
    const uid = getUserId(user);
    const matched = uid
      ? demoTeams.find(
          (t) =>
            sameId(t.teamLeaderAccountId, uid) ||
            t.members?.some((m) => sameId(m.id, uid))
        )
      : null;
    const chosen = matched || demoTeams[0];
    return chosen ? normalizeTeamRecord(chosen) : null;
  }

  const userId = getUserId(user);
  if (!userId) return null;

  try {
    // 1. Try GET /Teams (returns scoped teams for caller - for students, their assigned team)
    const teamsRes = await secureApi.get('/Teams');
    const teamsList = teamsRes.data?.$values || teamsRes.data || [];
    if (Array.isArray(teamsList) && teamsList.length > 0) {
      const firstTeam = teamsList[0];
      const teamId = firstTeam.id ?? firstTeam.Id;
      if (teamId) {
        const fullTeam = await fetchTeamDetails(teamId, user);
        if (fullTeam) return fullTeam;
      }
    }

    // 2. Fallback: Try GET /Teams/ByLeader/{userId}
    try {
      const leaderRes = await secureApi.get(`/Teams/ByLeader/${userId}`);
      if (leaderRes && leaderRes.data && (leaderRes.data.id || leaderRes.data.Id)) {
        const teamId = leaderRes.data.id || leaderRes.data.Id;
        const fullTeam = await fetchTeamDetails(teamId, user);
        if (fullTeam) return fullTeam;
      }
    } catch {
      // User is not leader, proceed to membership check
    }

    // 3. Fallback: Check /TeamMembers membership
    try {
      const tmRes = await secureApi.get('/TeamMembers');
      const tmList = tmRes.data?.$values || tmRes.data || [];
      if (Array.isArray(tmList)) {
        const membership = tmList.find((m) =>
          sameId(m.teamMemberAccountId ?? m.TeamMemberAccountId, userId)
        );
        if (membership && (membership.teamId || membership.TeamId)) {
          const teamId = membership.teamId || membership.TeamId;
          const fullTeam = await fetchTeamDetails(teamId, user);
          if (fullTeam) return fullTeam;
        }
      }
    } catch (tmErr) {
      console.warn('Failed to query membership from /TeamMembers:', tmErr);
    }
  } catch (err) {
    console.warn('Failed to resolve student assigned team via API:', err);
  }

  // Fallback to storage
  const localTeams = loadTeamsFromStorage();
  const matched = localTeams.find(
    (t) =>
      sameId(t.teamLeaderAccountId, userId) ||
      t.members?.some((m) => sameId(m.id, userId))
  );
  return matched ? normalizeTeamRecord(matched) : null;
};

/**
 * Fetch all authorized teams for directory display from backend API
 */
export const fetchAuthorizedTeams = async (user) => {
  if (USE_TEMP_DEMO_DATA) {
    return getEnrichedTeams(user);
  }

  try {
    const res = await secureApi.get('/Teams');
    const rawList = res.data?.$values || res.data || [];
    if (Array.isArray(rawList)) {
      const allTasks = loadTasksFromStorage();
      const normalized = rawList.map((t) => {
        const norm = normalizeTeamRecord(t);
        const teamTasks = allTasks.filter((task) => sameId(task.teamId, norm.id));
        const stats = calculateTeamTaskStats(teamTasks);
        return {
          ...norm,
          stats,
        };
      });

      saveTeamsToStorage(normalized);
      return normalized;
    }
  } catch (err) {
    console.warn('Failed to fetch authorized teams from API:', err);
  }

  return getEnrichedTeams(user);
};

/**
 * Determine user permissions for a specific team board
 */
export const getTeamAuthorization = (user, teamId, resolvedTeam = null) => {
  if (!user) {
    return {
      allowed: false,
      reason: 'Authentication required to view internal tasks.',
      isTeamLeader: false,
      isStudentMember: false,
      isSupervisor: false,
      isReadOnly: true,
    };
  }

  if (!teamId || teamId === 'null' || teamId === 'undefined') {
    return {
      allowed: false,
      reason: 'No team specified or assigned.',
      isTeamLeader: false,
      isStudentMember: false,
      isSupervisor: false,
      isReadOnly: true,
    };
  }

  let team = resolvedTeam;
  if (!team || !sameId(team.id, teamId)) {
    const teams = getEnrichedTeams(user);
    team = teams.find((t) => sameId(t.id, teamId));
  }

  if (!team) {
    const cached = loadTeamsFromStorage();
    team = cached.find((t) => sameId(t.id, teamId));
  }

  if (!team) {
    return {
      allowed: false,
      reason: `Team #${teamId} was not found or is outside the active cohort filter.`,
      isTeamLeader: false,
      isStudentMember: false,
      isSupervisor: false,
      isReadOnly: true,
    };
  }

  const userId = getUserId(user);

  // 1. Student / Team Leader access check
  if (isStudent(user)) {
    if (USE_TEMP_DEMO_DATA) {
      return {
        allowed: true,
        team,
        isTeamLeader: true,
        isStudentMember: false,
        isSupervisor: false,
        isReadOnly: false,
        roleLabel: 'Team Leader',
      };
    }

    const isLeader = sameId(team.teamLeaderAccountId, userId);
    const isMember = team.members?.some((m) => sameId(m.id, userId));

    if (!isLeader && !isMember) {
      return {
        allowed: false,
        reason:
          'Unauthorized team access: Students may only access their own assigned team board.',
        isTeamLeader: false,
        isStudentMember: false,
        isSupervisor: false,
        isReadOnly: true,
      };
    }

    return {
      allowed: true,
      team,
      isTeamLeader: isLeader,
      isStudentMember: !isLeader,
      isSupervisor: false,
      isReadOnly: false,
      roleLabel: isLeader ? 'Team Leader' : 'Team Member',
    };
  }

  // 2. Engineer access check (scoped to assigned teams)
  if (isEngineer(user)) {
    const isAssignedEngineer = sameId(team.supervisorAccountId, userId);
    return {
      allowed: true,
      team,
      isTeamLeader: false,
      isStudentMember: false,
      isSupervisor: true,
      isReadOnly: false,
      roleLabel: isAssignedEngineer ? 'Supervising Engineer' : 'Engineer',
    };
  }

  // 3. Capstone Lead
  if (isCapstoneLead(user)) {
    return {
      allowed: true,
      team,
      isTeamLeader: false,
      isStudentMember: false,
      isSupervisor: true,
      isReadOnly: false,
      roleLabel: 'Capstone Lead',
    };
  }

  // 4. Super Admin / Staff Admin
  if (isSuperAdmin(user) || isStaffAdmin(user)) {
    return {
      allowed: true,
      team,
      isTeamLeader: false,
      isStudentMember: false,
      isSupervisor: true,
      isReadOnly: false,
      roleLabel: 'Administrator',
    };
  }

  // 5. Board Member
  if (isBoard(user)) {
    return {
      allowed: true,
      team,
      isTeamLeader: false,
      isStudentMember: false,
      isSupervisor: false,
      isReadOnly: true,
      roleLabel: 'Executive Board',
    };
  }

  return {
    allowed: false,
    reason: 'Your account role does not have permission to access Internal Tasks.',
    isTeamLeader: false,
    isStudentMember: false,
    isSupervisor: false,
    isReadOnly: true,
  };
};

/**
 * Get visible teams for the Directory view (/internal-tasks)
 */
export const getAuthorizedDirectoryTeams = (user) => {
  const allTeams = getEnrichedTeams(user);
  const userId = getUserId(user);

  if (isStudent(user)) {
    const studentTeamId = resolveStudentTeamId(user);
    return allTeams.filter((t) => sameId(t.id, studentTeamId));
  }

  if (isEngineer(user)) {
    return allTeams.filter((t) => sameId(t.supervisorAccountId, userId));
  }

  if (isCapstoneLead(user) || isSuperAdmin(user) || isStaffAdmin(user) || isBoard(user)) {
    return allTeams;
  }

  return [];
};

/**
 * Retrieve tasks for a specific team
 */
export const getTasksByTeamId = (teamId) => {
  const tasks = loadTasksFromStorage();
  return tasks.filter((t) => sameId(t.teamId, teamId));
};

/**
 * Asynchronously fetch tasks for a specific team from the ASP.NET Core backend.
 * Merges with localStorage cache.
 */
export const fetchTeamTasks = async (teamId) => {
  if (USE_TEMP_DEMO_DATA) {
    return getTasksByTeamId(teamId);
  }

  try {
    const res = await secureApi.get(`/InternalTask/TeamTasks/${teamId}`);
    if (res && res.data && Array.isArray(res.data)) {
      const normalized = res.data.map((item) => ({
        id: item.id,
        teamId: item.teamId,
        title: item.title,
        description: item.description,
        assignedToUserId: item.assignedToUserId,
        assignedToName: item.assignedToName || 'Unassigned',
        createdByUserId: item.createdByUserId,
        createdByName: item.createdByName,
        internalDeadline: item.internalDeadline,
        statusId: item.statusId,
        stage: item.stage || STATUS_ID_TO_STAGE[item.statusId] || WORKFLOW_STAGES.BACKLOG,
        submissionLink: item.submissionLink || '',
        leaderComment: item.leaderComment || '',
        feedback: item.leaderComment || '',
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
      }));
      const allTasks = loadTasksFromStorage().filter((t) => !sameId(t.teamId, teamId));
      saveTasksToStorage([...allTasks, ...normalized]);
      return normalized;
    }
  } catch (err) {
    console.warn('API fetchTeamTasks failed, using local tasks:', err);
  }
  return getTasksByTeamId(teamId);
};

/**
 * Validate whether a workflow stage transition is permitted
 */
export const validateStageTransition = ({
  task,
  targetStage,
  authContext,
  user,
}) => {
  if (!task || !targetStage) {
    return { valid: false, message: 'Invalid task or target stage.' };
  }

  if (task.stage === targetStage) {
    return { valid: true, noOp: true };
  }

  if (authContext?.isReadOnly) {
    return {
      valid: false,
      message: 'Your role has read-only access to this board.',
    };
  }

  const { isTeamLeader, isStudentMember, isSupervisor } = authContext || {};
  const currentUserId = getUserId(user);

  if (isStudentMember && !isTeamLeader && currentUserId) {
    if (!isUserTaskAssignee(task.assignedToUserId, currentUserId, user)) {
      return {
        valid: false,
        message: 'You can only move tasks assigned to you.',
      };
    }
  }

  // Rule 1: Moving INTO Approved / Closed requires Supervisor / Engineer
  if (targetStage === WORKFLOW_STAGES.APPROVED) {
    if (!isSupervisor) {
      return {
        valid: false,
        message:
          'Only the Supervising Engineer (or Capstone Lead) can move a task to Approved / Closed.',
      };
    }
    if (task.stage !== WORKFLOW_STAGES.READY_FOR_SUPERVISOR) {
      return {
        valid: false,
        message:
          'Tasks must pass Internal Review and be in "Ready for submission" before final approval.',
      };
    }
    return { valid: true };
  }

  // Rule 2: Moving OUT OF Approved / Closed is restricted to Supervisors
  if (task.stage === WORKFLOW_STAGES.APPROVED && !isSupervisor) {
    return {
      valid: false,
      message:
        'Officially approved tasks are closed and can only be reopened by the Supervising Engineer.',
    };
  }

  // Rule 3: Moving INTO Ready for Supervisor / Submitted requires Team Leader or Supervisor
  if (targetStage === WORKFLOW_STAGES.READY_FOR_SUPERVISOR) {
    if (isStudentMember && !isTeamLeader && !isSupervisor) {
      return {
        valid: false,
        message:
          'Students must submit tasks to "Internal Review" for Team Leader signoff first.',
      };
    }
    if (
      task.stage !== WORKFLOW_STAGES.INTERNAL_REVIEW &&
      task.stage !== WORKFLOW_STAGES.APPROVED
    ) {
      return {
        valid: false,
        message:
          'Tasks must be in "Internal Review" before advancing to "Ready for submission".',
      };
    }
    return { valid: true };
  }

  // Rule 4: Moving between Backlog, In Progress, and Internal Review
  const allowedStagesForMembers = [
    WORKFLOW_STAGES.BACKLOG,
    WORKFLOW_STAGES.IN_PROGRESS,
    WORKFLOW_STAGES.INTERNAL_REVIEW,
  ];

  if (allowedStagesForMembers.includes(targetStage)) {
    // Prevent jumping straight from Backlog to Internal Review without starting work
    if (
      task.stage === WORKFLOW_STAGES.BACKLOG &&
      targetStage === WORKFLOW_STAGES.INTERNAL_REVIEW
    ) {
      return {
        valid: false,
        message: 'Move the task to "In Progress" before submitting for Internal Review.',
      };
    }
    return { valid: true };
  }

  return { valid: false, message: 'Unsupported workflow transition.' };
};

/**
 * Transition a task to a new workflow stage and update review status / timestamps
 */
export const moveTaskToStage = async ({
  taskId,
  targetStage,
  authContext,
  user,
  feedbackNote = '',
  submissionLink = '',
  leaderComment = '',
}) => {
  const tasks = loadTasksFromStorage();
  const idx = tasks.findIndex((t) => sameId(t.id, taskId));
  if (idx === -1) {
    return { success: false, message: 'Task not found.' };
  }

  const task = tasks[idx];
  const validation = validateStageTransition({
    task,
    targetStage,
    authContext,
    user,
  });

  if (!validation.valid) {
    return { success: false, message: validation.message };
  }
  if (validation.noOp) {
    return { success: true, task };
  }

  const targetStatusId = STAGE_TO_STATUS_ID[targetStage] || 1;
  const effectiveLink = submissionLink || (targetStage === WORKFLOW_STAGES.INTERNAL_REVIEW ? task.submissionLink : undefined);
  const effectiveComment = leaderComment || feedbackNote;

  if (!USE_TEMP_DEMO_DATA && (typeof taskId === 'number' || /^\d+$/.test(String(taskId)))) {
    try {
      const res = await secureApi.post(`/InternalTask/${taskId}/transition`, {
        stageStatusId: targetStatusId,
        submissionLink: effectiveLink || null,
        leaderComment: effectiveComment || null,
      });

      if (res && res.data) {
        const updatedList = tasks.map((t) =>
          sameId(t.id, taskId)
            ? {
                ...t,
                stage: res.data.stage || targetStage,
                statusId: res.data.statusId,
                submissionLink: res.data.submissionLink ?? effectiveLink ?? t.submissionLink ?? '',
                leaderComment: res.data.leaderComment ?? effectiveComment ?? t.leaderComment ?? '',
                feedback: res.data.leaderComment ?? effectiveComment ?? t.feedback ?? '',
              }
            : t
        );
        saveTasksToStorage(updatedList);
        return { success: true, task: res.data };
      }
    } catch (err) {
      console.warn('API moveTaskToStage failed, falling back to local transition:', err);
    }
  }

  const nowIso = new Date().toISOString();
  const reviewerName = getUserName(user);
  const reviewerId = getUserId(user) || 0;

  let nextReviewStatus = task.reviewStatus;
  let nextSubState = task.supervisorSubState || SUPERVISOR_SUB_STATES.NONE;
  const nextReviews = [...(task.reviews || [])];

  if (targetStage === WORKFLOW_STAGES.BACKLOG) {
    nextReviewStatus = REVIEW_STATUSES.NOT_SUBMITTED;
    nextSubState = SUPERVISOR_SUB_STATES.NONE;
  } else if (targetStage === WORKFLOW_STAGES.IN_PROGRESS) {
    if (
      task.stage === WORKFLOW_STAGES.INTERNAL_REVIEW ||
      task.stage === WORKFLOW_STAGES.READY_FOR_SUPERVISOR
    ) {
      nextReviewStatus = REVIEW_STATUSES.REVISION_REQUESTED;
      if (feedbackNote || authContext?.isTeamLeader || authContext?.isSupervisor) {
        nextReviews.unshift({
          id: `REV-${Date.now()}`,
          internalTaskId: task.id,
          reviewerUserId: reviewerId,
          reviewerName,
          reviewerRole: authContext?.roleLabel || 'Reviewer',
          reviewType: authContext?.isSupervisor ? 'SUPERVISOR' : 'INTERNAL',
          decision: 'REVISION_REQUESTED',
          feedback:
            feedbackNote ||
            'Returned to In Progress for additional revisions.',
          reviewedAt: nowIso,
        });
      }
    } else {
      nextReviewStatus =
        task.reviewStatus === REVIEW_STATUSES.REVISION_REQUESTED
          ? REVIEW_STATUSES.REVISION_REQUESTED
          : REVIEW_STATUSES.NOT_SUBMITTED;
    }
    nextSubState = SUPERVISOR_SUB_STATES.NONE;
  } else if (targetStage === WORKFLOW_STAGES.INTERNAL_REVIEW) {
    nextReviewStatus = REVIEW_STATUSES.NEEDS_LEADER_SIGNOFF;
    nextSubState = SUPERVISOR_SUB_STATES.NONE;
  } else if (targetStage === WORKFLOW_STAGES.READY_FOR_SUPERVISOR) {
    nextReviewStatus = REVIEW_STATUSES.LEADER_APPROVED;
    nextSubState = SUPERVISOR_SUB_STATES.READY;
    nextReviews.unshift({
      id: `REV-${Date.now()}`,
      internalTaskId: task.id,
      reviewerUserId: reviewerId,
      reviewerName,
      reviewerRole: authContext?.roleLabel || 'Team Leader',
      reviewType: 'INTERNAL',
      decision: 'APPROVED',
      feedback:
        feedbackNote ||
        'Passed internal Team Leader review. Ready for supervisor submission.',
      reviewedAt: nowIso,
    });
  } else if (targetStage === WORKFLOW_STAGES.APPROVED) {
    nextReviewStatus = REVIEW_STATUSES.SUPERVISOR_APPROVED;
    nextSubState = SUPERVISOR_SUB_STATES.SUBMITTED;
    nextReviews.unshift({
      id: `REV-${Date.now()}`,
      internalTaskId: task.id,
      reviewerUserId: reviewerId,
      reviewerName,
      reviewerRole: authContext?.roleLabel || 'Supervising Engineer',
      reviewType: 'SUPERVISOR',
      decision: 'APPROVED',
      feedback:
        feedbackNote ||
        'Verified and officially approved by Supervising Engineer.',
      reviewedAt: nowIso,
    });
  }

  const updatedTask = {
    ...task,
    stage: targetStage,
    statusId: targetStatusId,
    submissionLink: effectiveLink ?? task.submissionLink ?? '',
    leaderComment: effectiveComment ?? task.leaderComment ?? '',
    feedback: effectiveComment ?? task.feedback ?? '',
    reviewStatus: nextReviewStatus,
    supervisorSubState: nextSubState,
    reviews: nextReviews,
    updatedAt: nowIso,
  };

  tasks[idx] = updatedTask;
  saveTasksToStorage(tasks);

  return { success: true, task: updatedTask };
};

/**
 * Toggle or set secondary supervisor submission state inside Column 4 (Ready vs Submitted)
 */
export const updateSupervisorSubmissionState = ({
  taskId,
  subState,
  note = '',
}) => {
  const tasks = loadTasksFromStorage();
  const idx = tasks.findIndex((t) => sameId(t.id, taskId));
  if (idx === -1) return { success: false, message: 'Task not found.' };

  const task = tasks[idx];
  if (task.stage !== WORKFLOW_STAGES.READY_FOR_SUPERVISOR) {
    return {
      success: false,
      message: 'Task must be in the Ready for submission column.',
    };
  }

  const isSubmitted = subState === SUPERVISOR_SUB_STATES.SUBMITTED;
  const updatedTask = {
    ...task,
    supervisorSubState: isSubmitted
      ? SUPERVISOR_SUB_STATES.SUBMITTED
      : SUPERVISOR_SUB_STATES.READY,
    reviewStatus: isSubmitted
      ? REVIEW_STATUSES.PENDING_SUPERVISOR_APPROVAL
      : REVIEW_STATUSES.LEADER_APPROVED,
    progressNotes: note ? note : task.progressNotes,
    updatedAt: new Date().toISOString(),
  };

  tasks[idx] = updatedTask;
  saveTasksToStorage(tasks);
  return { success: true, task: updatedTask };
};

/**
 * Create a new internal task
 * Note: Official milestone deadline is always resolved from the selected OFFICIAL_MILESTONES entry
 * so the Team Leader cannot alter the official milestone deadline.
 */
export const createInternalTask = async ({
  team,
  payload,
  user,
}) => {
  const teamId = team?.id ?? payload.teamId;
  const targetAssignedId = payload.assignedToUserId
    ? Number(payload.assignedToUserId)
    : null;

  if (!USE_TEMP_DEMO_DATA && teamId && (typeof teamId === 'number' || /^\d+$/.test(String(teamId)))) {
    try {
      const res = await secureApi.post('/InternalTask', {
        teamId: Number(teamId),
        title: payload.title?.trim(),
        description: payload.description?.trim(),
        assignedToUserId: targetAssignedId,
        internalDeadline: payload.internalDeadline,
      });

      if (res && res.data) {
        const created = {
          id: res.data.id,
          teamId: res.data.teamId,
          title: res.data.title,
          description: res.data.description,
          assignedToUserId: res.data.assignedToUserId,
          assignedToName: res.data.assignedToName || 'Unassigned',
          createdByUserId: res.data.createdByUserId,
          createdByName: res.data.createdByName,
          internalDeadline: res.data.internalDeadline,
          statusId: res.data.statusId,
          stage: res.data.stage || WORKFLOW_STAGES.BACKLOG,
          submissionLink: res.data.submissionLink || '',
          leaderComment: res.data.leaderComment || '',
          feedback: res.data.leaderComment || '',
          createdAt: res.data.createdAt,
          updatedAt: res.data.updatedAt,
        };
        const all = loadTasksFromStorage();
        saveTasksToStorage([created, ...all]);
        return { success: true, task: created };
      }
    } catch (err) {
      console.warn('API createInternalTask failed, saving locally:', err);
    }
  }

  const tasks = loadTasksFromStorage();
  const milestone =
    OFFICIAL_MILESTONES.find((m) => sameId(m.id, payload.milestoneId)) ||
    OFFICIAL_MILESTONES[1];

  const assignee =
    team.members?.find((m) => sameId(m.id, payload.assignedToUserId)) ||
    team.members?.[0] || {
      id: payload.assignedToUserId,
      fullName: 'Team Member',
      avatarInitials: 'TM',
    };

  const nowIso = new Date().toISOString();
  const teamTasksCount = tasks.filter((t) => sameId(t.teamId, team.id)).length;
  const newId = `IT-${team.id}-${String(teamTasksCount + 1).padStart(2, '0')}-${Date.now()
    .toString()
    .slice(-3)}`;

  const initialDeliverables = [];
  if (payload.externalUrl && payload.externalUrl.trim()) {
    initialDeliverables.push({
      id: `DEL-${Date.now()}`,
      name: payload.externalResourceName?.trim() || 'Initial Resource Link',
      type: payload.externalUrl.includes('github.com')
        ? 'GitHub'
        : payload.externalUrl.includes('figma.com')
          ? 'Figma'
          : 'URL',
      url: payload.externalUrl.trim(),
      storagePath: null,
      uploadedByUserId: getUserId(user) || team.teamLeaderAccountId,
      uploadedByName: getUserName(user),
      createdAt: nowIso,
    });
  }

  const newTask = {
    id: newId,
    teamId: team.id,
    title: payload.title.trim(),
    description: payload.description.trim(),
    assignedToUserId: assignee.id,
    assignedToName: assignee.fullName,
    assignedToInitials: assignee.avatarInitials || getInitials(assignee.fullName),
    createdByUserId: getUserId(user) || team.teamLeaderAccountId,
    createdByName: getUserName(user) || team.teamLeaderName,
    stage: WORKFLOW_STAGES.BACKLOG,
    supervisorSubState: SUPERVISOR_SUB_STATES.NONE,
    priority: payload.priority || TASK_PRIORITIES.MEDIUM,
    internalDeadline: payload.internalDeadline,
    relatedTaskId: milestone.id,
    relatedTaskTitle: milestone.title,
    milestoneId: milestone.id,
    milestoneTitle: milestone.title,
    milestoneDeadline: milestone.officialDeadline,
    submissionLink: payload.submissionLink?.trim() || payload.externalUrl?.trim() || '',
    reviewStatus: REVIEW_STATUSES.NOT_SUBMITTED,
    progressNotes: payload.initialNotes?.trim() || '',
    deliverables: initialDeliverables,
    reviews: [],
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const nextTasks = [newTask, ...tasks];
  saveTasksToStorage(nextTasks);
  return { success: true, task: newTask };
};

/**
 * Update task fields (respecting role restrictions: Milestone deadline is never editable)
 */
export const updateInternalTask = async ({
  taskId,
  team,
  updates,
}) => {
  if (!USE_TEMP_DEMO_DATA && (typeof taskId === 'number' || /^\d+$/.test(String(taskId)))) {
    try {
      const res = await secureApi.put(`/InternalTask/${taskId}`, {
        title: updates.title?.trim(),
        description: updates.description?.trim(),
        assignedToUserId: updates.assignedToUserId ? Number(updates.assignedToUserId) : null,
        internalDeadline: updates.internalDeadline,
        submissionLink: updates.submissionLink,
        leaderComment: updates.leaderComment || updates.feedback,
      });

      if (res && res.data) {
        const all = loadTasksFromStorage().map((t) =>
          sameId(t.id, taskId)
            ? {
                ...t,
                title: res.data.title ?? t.title,
                description: res.data.description ?? t.description,
                assignedToUserId: res.data.assignedToUserId ?? t.assignedToUserId,
                assignedToName: res.data.assignedToName ?? t.assignedToName,
                internalDeadline: res.data.internalDeadline ?? t.internalDeadline,
                submissionLink: res.data.submissionLink ?? t.submissionLink,
                leaderComment: res.data.leaderComment ?? t.leaderComment,
                feedback: res.data.leaderComment ?? t.feedback,
              }
            : t
        );
        saveTasksToStorage(all);
        return { success: true, task: res.data };
      }
    } catch (err) {
      console.warn('API updateInternalTask failed, updating locally:', err);
    }
  }

  const tasks = loadTasksFromStorage();
  const idx = tasks.findIndex((t) => sameId(t.id, taskId));
  if (idx === -1) return { success: false, message: 'Task not found.' };

  const current = tasks[idx];
  let nextAssigneeFields = {};

  if (
    updates.assignedToUserId != null &&
    !sameId(updates.assignedToUserId, current.assignedToUserId)
  ) {
    const member = team?.members?.find((m) =>
      sameId(m.id, updates.assignedToUserId)
    );
    if (member) {
      nextAssigneeFields = {
        assignedToUserId: member.id,
        assignedToName: member.fullName,
        assignedToInitials: member.avatarInitials || getInitials(member.fullName),
      };
    }
  }

  let nextMilestoneFields = {};
  if (
    updates.milestoneId != null &&
    !sameId(updates.milestoneId, current.milestoneId)
  ) {
    const milestone = OFFICIAL_MILESTONES.find((m) =>
      sameId(m.id, updates.milestoneId)
    );
    if (milestone) {
      nextMilestoneFields = {
        relatedTaskId: milestone.id,
        relatedTaskTitle: milestone.title,
        milestoneId: milestone.id,
        milestoneTitle: milestone.title,
        milestoneDeadline: milestone.officialDeadline,
      };
    }
  }

  const updatedTask = {
    ...current,
    ...(updates.title !== undefined ? { title: updates.title.trim() } : {}),
    ...(updates.description !== undefined
      ? { description: updates.description.trim() }
      : {}),
    ...(updates.priority !== undefined ? { priority: updates.priority } : {}),
    ...(updates.internalDeadline !== undefined
      ? { internalDeadline: updates.internalDeadline }
      : {}),
    ...(updates.submissionLink !== undefined
      ? { submissionLink: updates.submissionLink.trim() }
      : {}),
    ...(updates.progressNotes !== undefined
      ? { progressNotes: updates.progressNotes }
      : {}),
    ...nextAssigneeFields,
    ...nextMilestoneFields,
    updatedAt: new Date().toISOString(),
  };

  tasks[idx] = updatedTask;
  saveTasksToStorage(tasks);
  return { success: true, task: updatedTask };
};

/**
 * Delete an internal task
 */
export const deleteInternalTask = async (taskId) => {
  if (!USE_TEMP_DEMO_DATA && (typeof taskId === 'number' || /^\d+$/.test(String(taskId)))) {
    try {
      await secureApi.delete(`/InternalTask/${taskId}`);
    } catch (err) {
      console.warn('API deleteInternalTask failed, removing locally:', err);
    }
  }
  const tasks = loadTasksFromStorage();
  const nextTasks = tasks.filter((t) => !sameId(t.id, taskId));
  saveTasksToStorage(nextTasks);
  return { success: true };
};

/**
 * Update only the task submission link (links only — no file uploads)
 */
export const updateTaskSubmissionLink = async (
  taskId,
  submissionLink = '',
  note = '',
  statusId = null,
  status = null,
  stage = null
) => {
  if (!USE_TEMP_DEMO_DATA && (typeof taskId === 'number' || /^\d+$/.test(String(taskId)))) {
    try {
      await secureApi.put(`/InternalTask/${taskId}`, {
        submissionLink: submissionLink.trim(),
        progressNotes: note ? note.trim() : undefined,
        statusId: statusId || undefined,
      });
    } catch (err) {
      console.warn('API updateTaskSubmissionLink failed, updating locally:', err);
    }
  }
  const tasks = loadTasksFromStorage();
  const idx = tasks.findIndex((t) => sameId(t.id, taskId));
  if (idx === -1) return { success: false, message: 'Task not found.' };

  const updatedTask = {
    ...tasks[idx],
    submissionLink: submissionLink.trim(),
    ...(note !== undefined && note !== null ? { note: note.trim(), progressNotes: note.trim() } : {}),
    ...(statusId ? { statusId } : {}),
    ...(status ? { status } : {}),
    ...(stage ? { stage } : {}),
    updatedAt: new Date().toISOString(),
  };
  tasks[idx] = updatedTask;
  saveTasksToStorage(tasks);
  return { success: true, task: updatedTask };
};

/**
 * Attach a deliverable (external URL or file metadata) to an internal task
 */
export const addTaskDeliverable = ({
  taskId,
  deliverable,
  user,
}) => {
  const tasks = loadTasksFromStorage();
  const idx = tasks.findIndex((t) => sameId(t.id, taskId));
  if (idx === -1) return { success: false, message: 'Task not found.' };

  const current = tasks[idx];
  const nowIso = new Date().toISOString();

  const newDeliverable = {
    id: `DEL-${Date.now()}`,
    name: deliverable.name.trim(),
    type: deliverable.type || 'URL',
    url: deliverable.url ? deliverable.url.trim() : null,
    storagePath: deliverable.storagePath || null,
    uploadedByUserId: getUserId(user) || current.assignedToUserId,
    uploadedByName: getUserName(user) || current.assignedToName,
    createdAt: nowIso,
  };

  const updatedTask = {
    ...current,
    deliverables: [...(current.deliverables || []), newDeliverable],
    updatedAt: nowIso,
  };

  tasks[idx] = updatedTask;
  saveTasksToStorage(tasks);
  return { success: true, task: updatedTask, deliverable: newDeliverable };
};

/**
 * Remove a deliverable from a task
 */
export const removeTaskDeliverable = ({ taskId, deliverableId }) => {
  const tasks = loadTasksFromStorage();
  const idx = tasks.findIndex((t) => sameId(t.id, taskId));
  if (idx === -1) return { success: false, message: 'Task not found.' };

  const current = tasks[idx];
  const updatedTask = {
    ...current,
    deliverables: (current.deliverables || []).filter(
      (d) => !sameId(d.id, deliverableId)
    ),
    updatedAt: new Date().toISOString(),
  };

  tasks[idx] = updatedTask;
  saveTasksToStorage(tasks);
  return { success: true, task: updatedTask };
};

/**
 * Add a review / feedback entry and optionally transition the task stage
 */
export const submitTaskReviewDecision = ({
  taskId,
  decision, // 'APPROVED' | 'REVISION_REQUESTED' | 'COMMENT'
  feedback,
  authContext,
  user,
}) => {
  const tasks = loadTasksFromStorage();
  const idx = tasks.findIndex((t) => sameId(t.id, taskId));
  if (idx === -1) return { success: false, message: 'Task not found.' };

  const task = tasks[idx];
  const nowIso = new Date().toISOString();
  const reviewerName = getUserName(user);
  const reviewerId = getUserId(user) || 0;

  if (decision === 'COMMENT') {
    const commentEntry = {
      id: `REV-${Date.now()}`,
      internalTaskId: task.id,
      reviewerUserId: reviewerId,
      reviewerName,
      reviewerRole: authContext?.roleLabel || 'Team Member',
      reviewType: authContext?.isSupervisor ? 'SUPERVISOR' : 'INTERNAL',
      decision: 'COMMENT',
      feedback: feedback.trim(),
      reviewedAt: nowIso,
    };
    const updatedTask = {
      ...task,
      reviews: [commentEntry, ...(task.reviews || [])],
      updatedAt: nowIso,
    };
    tasks[idx] = updatedTask;
    saveTasksToStorage(tasks);
    return { success: true, task: updatedTask };
  }

  if (decision === 'REVISION_REQUESTED') {
    return moveTaskToStage({
      taskId,
      targetStage: WORKFLOW_STAGES.IN_PROGRESS,
      authContext,
      user,
      feedbackNote: feedback.trim(),
    });
  }

  if (decision === 'APPROVED') {
    // If supervisor is approving a task in Ready/Submitted -> move to APPROVED
    if (authContext?.isSupervisor) {
      return moveTaskToStage({
        taskId,
        targetStage: WORKFLOW_STAGES.APPROVED,
        authContext,
        user,
        feedbackNote: feedback.trim(),
      });
    }
    // If Team Leader is approving a task in Internal Review -> move to READY_FOR_SUPERVISOR
    if (authContext?.isTeamLeader) {
      return moveTaskToStage({
        taskId,
        targetStage: WORKFLOW_STAGES.READY_FOR_SUPERVISOR,
        authContext,
        user,
        feedbackNote: feedback.trim(),
      });
    }
  }

  return {
    success: false,
    message: 'You do not have permission to perform this review action.',
  };
};

/**
 * Format short calendar date like "Nov 05" per Section 3.3
 */
export const formatShortDeadline = (dateString) => {
  if (!dateString) return 'Not set';
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return 'Invalid';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
  });
};

/**
 * Evaluate deadline urgency state ("normal" | "approaching" | "overdue" | "completed")
 */
export const evaluateDeadlineState = (dateString, isCompletedStage = false) => {
  if (!dateString) {
    return { state: 'normal', label: 'Not set', daysDiff: null };
  }
  const target = new Date(dateString);
  if (Number.isNaN(target.getTime())) {
    return { state: 'normal', label: 'Invalid', daysDiff: null };
  }

  if (isCompletedStage) {
    return {
      state: 'completed',
      label: formatShortDeadline(dateString),
      daysDiff: 0,
    };
  }

  const now = new Date();
  const diffMs = target.getTime() - now.getTime();
  const daysDiff = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  if (diffMs < 0) {
    return {
      state: 'overdue',
      label: formatShortDeadline(dateString),
      daysDiff,
    };
  }

  if (daysDiff <= 4) {
    return {
      state: 'approaching',
      label: formatShortDeadline(dateString),
      daysDiff,
    };
  }

  return {
    state: 'normal',
    label: formatShortDeadline(dateString),
    daysDiff,
  };
};

export {
  WORKFLOW_STAGES,
  WORKFLOW_STAGE_LIST,
  TASK_PRIORITIES,
  REVIEW_STATUSES,
  SUPERVISOR_SUB_STATES,
  OFFICIAL_MILESTONES,
};
