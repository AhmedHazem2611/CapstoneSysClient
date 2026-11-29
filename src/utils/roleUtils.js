/**
 * Role utility functions for checking user roles by name instead of ID
 * Handles variations in casing, spaces, and claim names consistently
 */

/**
 * Normalizes any role string to a canonical lowercase token without spaces or underscores
 */
const normalizeRoleString = (roleStr) => {
  if (!roleStr || typeof roleStr !== 'string') return '';
  const cleaned = roleStr.toLowerCase().replace(/[\s_]/g, '');
  if (cleaned === 'capstonesupervisor') return 'capstonelead';
  return cleaned;
};

/**
 * Checks if a user has a specific role by role name
 * @param {Object|string} user - The user object or role string
 * @param {string} roleName - The role name to check for (case-insensitive)
 * @returns {boolean} - True if user has the role, false otherwise
 */
export const hasRole = (user, roleName) => {
  if (!user || !roleName) return false;

  const targetNorm = normalizeRoleString(roleName);
  if (!targetNorm) return false;

  // If user is passed directly as a string
  if (typeof user === 'string') {
    return normalizeRoleString(user) === targetNorm;
  }

  // Check role properties from user object
  const userRole = user.role || user.roleName || user.Role || user.userRole || user.role_name;
  if (userRole) {
    const userNorm = normalizeRoleString(userRole);
    return userNorm === targetNorm;
  }

  return false;
};

/**
 * Checks if a user is a student
 * @param {Object} user - The user object
 * @returns {boolean} - True if user is a student
 */
export const isStudent = (user) => {
  return hasRole(user, "student");
};

/**
 * Checks if a user is an engineer
 * @param {Object} user - The user object
 * @returns {boolean} - True if user is an engineer
 */
export const isEngineer = (user) => {
  return hasRole(user, "engineer");
};

/**
 * Checks if a user is a reviewer
 * @param {Object} user - The user object
 * @returns {boolean} - True if user is a reviewer
 */
export const isReviewer = (user) => {
  return hasRole(user, "reviewer");
};

/**
 * Checks if a user is a super admin
 * @param {Object} user - The user object
 * @returns {boolean} - True if user is a super admin
 */
export const isSuperAdmin = (user) => {
  return hasRole(user, "superadmin") || hasRole(user, "super admin");
};

/**
 * Checks if a user is a staff admin
 * @param {Object} user - The user object
 * @returns {boolean} - True if user is a staff admin
 */
export const isStaffAdmin = (user) => {
  return hasRole(user, "staffadmin") || hasRole(user, "staff admin");
};

/**
 * Checks if a user is a board member
 * @param {Object} user - The user object
 * @returns {boolean} - True if user is a board member
 */
export const isBoard = (user) => {
  return hasRole(user, "board");
};

/**
 * Checks if a user is a capstone lead
 * @param {Object} user - The user object
 * @returns {boolean} - True if user is a capstone lead
 */
export const isCapstoneLead = (user) => {
  return hasRole(user, "capstonelead") || hasRole(user, "capstone lead") || hasRole(user, "capstonesupervisor");
};

/**
 * Gets the user's role name
 * @param {Object} user - The user object
 * @returns {string} - The role name or "Unknown"
 */
export const getUserRole = (user) => {
  if (!user) {
    return "Unknown";
  }

  if (typeof user === 'string') {
    return user;
  }

  const role = user.role || user.roleName || user.Role || user.userRole || user.role_name;
  if (role) {
    return role;
  }

  return "Unknown";
};

/**
 * Checks if a user can access a specific page based on their role
 * @param {Object} user - The user object
 * @param {string} pageName - The page name to check access for
 * @returns {boolean} - True if user can access the page
 */
export const canAccessPage = (user, pageName) => {
  if (!user || !pageName) return false;

  if (pageName.toLowerCase() === 'team-reports') {
    return ['capstonelead', 'engineer', 'student'].includes(normalizeRoleString(getUserRole(user)));
  }

  const accessRules = {
    student: [
      "dashboard",
      "my-project",
      "phases",
      "reports",
      "task-details",
      "phase-details",
      "teams-progress",
      "team-profile",
      "internal-tasks",
    ],
    engineer: [
      "dashboard",
      "phases",
      "reports",
      "task-details",
      "phase-details",
      "teams-progress",
      "view-tasks",
      "admin-tasks",
      "super-admin",
      "team-profile",
      "user-reports",
      "my-assigned-tasks",
      "team-submissions",
      "internal-tasks",
    ],
    reviewer: [
      "dashboard",
      "phases",
      "reports",
      "task-details",
      "phase-details",
      "teams-progress",
      "view-tasks",
      "admin-tasks",
      "super-admin",
      "team-profile",
    ],
    superadmin: [
      "dashboard",
      "phases",
      "reports",
      "task-details",
      "phase-details",
      "teams-progress",
      "view-tasks",
      "admin-tasks",
      "super-admin",
      "team-profile",
      "user-reports",
      "my-assigned-tasks",
      "engineers-tasks",
      "team-submissions",
    ],
    capstonelead: [
      "dashboard",
      "phases",
      "reports",
      "task-details",
      "phase-details",
      "teams-progress",
      "view-tasks",
      "admin-tasks",
      "super-admin",
      "team-profile",
      "user-reports",
      "my-assigned-tasks",
      "engineers-tasks",
      "team-submissions",
    ],
    staffadmin: [
      "dashboard",
      "phases",
      "reports",
      "task-details",
      "phase-details",
      "teams-progress",
      "view-tasks",
      "admin-tasks",
      "super-admin",
      "staff-admin",
      "team-profile",
      "user-reports",
      "my-assigned-tasks",
    ],
    board: [
      "dashboard",
      "phases",
      "reports",
      "task-details",
      "phase-details",
      "teams-progress",
      "view-tasks",
      "admin-tasks",
      "team-profile",
      "user-reports",
    ]
  };

  const rawRole = getUserRole(user);
  const normalizedUserRole = normalizeRoleString(rawRole);
  const allowedPages = accessRules[normalizedUserRole] || [];

  return allowedPages.includes(pageName.toLowerCase());
};

/**
 * Returns formatted role metadata for dashboards (dashboard title, uppercase tag, subtitle)
 * NO emojis are used.
 * @param {Object|string} user - The user object or role string
 * @returns {Object} Metadata including roleName, dashboardTitle, tagText, iconType, subtitle
 */
export const getRoleDashboardMeta = (user) => {
  const rawRole = getUserRole(user);
  const normalized = normalizeRoleString(rawRole);

  switch (normalized) {
    case 'student':
      return {
        roleName: 'Student',
        dashboardTitle: 'Student Dashboard',
        tagText: 'STUDENT DASHBOARD',
        iconType: 'student',
        subtitle: 'Track your capstone progress, deliverables, and upcoming phases'
      };
    case 'engineer':
      return {
        roleName: 'Engineer',
        dashboardTitle: 'Engineer Dashboard',
        tagText: 'ENGINEER DASHBOARD',
        iconType: 'engineer',
        subtitle: 'Manage your teams, review deliverables, and monitor project progress'
      };
    case 'reviewer':
      return {
        roleName: 'Reviewer',
        dashboardTitle: 'Reviewer Dashboard',
        tagText: 'REVIEWER DASHBOARD',
        iconType: 'reviewer',
        subtitle: 'Review assigned team submissions and project deliverables'
      };
    case 'capstonelead':
      return {
        roleName: 'Capstone Lead',
        dashboardTitle: 'Capstone Lead Dashboard',
        tagText: 'CAPSTONE LEAD DASHBOARD',
        iconType: 'capstonelead',
        subtitle: 'Comprehensive overview of the Capstone Project System'
      };
    case 'board':
      return {
        roleName: 'Board Member',
        dashboardTitle: 'Board Member Dashboard',
        tagText: 'BOARD MEMBER DASHBOARD',
        iconType: 'board',
        subtitle: 'Comprehensive overview of the Capstone Project System'
      };
    case 'staffadmin':
      return {
        roleName: 'Staff Admin',
        dashboardTitle: 'Staff Admin Dashboard',
        tagText: 'STAFF ADMIN DASHBOARD',
        iconType: 'staffadmin',
        subtitle: 'Manage teams, tasks, accounts, and system operations'
      };
    case 'superadmin':
      return {
        roleName: 'Super Admin',
        dashboardTitle: 'Super Admin Dashboard',
        tagText: 'SUPER ADMIN DASHBOARD',
        iconType: 'superadmin',
        subtitle: 'Full system administration, analytics, and platform oversight'
      };
    default:
      return {
        roleName: rawRole && rawRole !== 'Unknown' ? rawRole : 'User',
        dashboardTitle: `${rawRole && rawRole !== 'Unknown' ? rawRole : 'User'} Dashboard`,
        tagText: `${(rawRole && rawRole !== 'Unknown' ? rawRole : 'USER').toUpperCase()} DASHBOARD`,
        iconType: 'default',
        subtitle: 'Comprehensive overview of the Capstone Project System'
      };
  }
};
