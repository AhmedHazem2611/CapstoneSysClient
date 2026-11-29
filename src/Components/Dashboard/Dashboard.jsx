import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Sidebar from "../Sidebar/Sidebar";
import MainContent from "../MainContent/MainContent";
import PhasesPage from "../PhasesPage/PhasesPage";
import TaskDetailsPage from "../TaskDetailsPage/TaskDetailsPage";
import ReportsPage from "../ReportsPage/ReportsPage";
import TeamReportsPage from "../TeamReportsPage/TeamReportsPage";
import TeamsProgress from "../TeamsProgress/TeamsProgress";
import ViewTasks from "../TeamsOverviewPage/ViewTasks";
import AdminTasksPage from "../AdminTasksPage/AdminTasksPage";
import SuperAdminPage from "../SuperAdminPage/SuperAdminPage";
import StaffAdminPage from "../StaffAdminPage/StaffAdminPage";
import MyProjectPage from "../MyProjectPage/MyProjectPage";
import TeamProfile from "../TeamProfilePage/TeamProfile";
import UserReportsPage from "../UserReportsPage/UserReportsPage";
import MyAssignedTasksPage from "../MyAssignedTasksPage/MyAssignedTasksPage";
import EngineersTasksPage from "../EngineersTasksPage/EngineersTasksPage";
import BoardDashboard from "../BoardDashboard/BoardDashboard";
import TeamSubmissionsPage from "../TeamSubmissionsPage/TeamSubmissionsPage";
import InternalTasksPage from "../InternalTasks/InternalTasksPage";
import { canAccessPage, isStudent, isBoard, isCapstoneLead, isSuperAdmin } from "../../utils/roleUtils";
import { isDevelopment } from "../../config/apiConfig";
import "./Dashboard.css";

const TEAM_DETAILS_TABS = ["profile", "reports", "tasks", "progress", "internal-tasks"];
const ORDERED_TEAMS_STORAGE_KEY = "teamsOverviewOrderedTeams";

const parseTeamDetailsPath = (pathname = "") => {
  const match = pathname.match(/^\/teams\/([^/?#]+)\/details(?:\/([^/?#]+))?/i);
  if (!match) return null;
  const teamId = decodeURIComponent(match[1]);
  const rawTab = (match[2] || "profile").toLowerCase();
  const tab = TEAM_DETAILS_TABS.includes(rawTab) ? rawTab : "profile";
  return { teamId, tab };
};

const Dashboard = ({ onLogout, user, onUserUpdated }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const initialTeamDetails = parseTeamDetailsPath(window.location.pathname);
  const [currentPage, setCurrentPage] = React.useState(() => {
    if (window.location.pathname.toLowerCase().startsWith("/internal-tasks")) {
      return "internal-tasks";
    }
    if (initialTeamDetails) {
      return "team-profile";
    }
    return "dashboard";
  });
  const [selectedPhase, setSelectedPhase] = React.useState(null);
  const [selectedTask, setSelectedTask] = React.useState(null);
  const [previousPage, setPreviousPage] = React.useState("dashboard");
  const [teamIdFilter, setTeamIdFilter] = React.useState(null);
  const [selectedTeamId, setSelectedTeamId] = React.useState(() => initialTeamDetails?.teamId ?? null);
  const [teamDetailsTab, setTeamDetailsTab] = React.useState(() => initialTeamDetails?.tab ?? "profile");
  const [teamProfileReturnPage, setTeamProfileReturnPage] = React.useState("view-tasks");
  const [orderedTeams, setOrderedTeams] = React.useState(() => {
    try {
      const raw = sessionStorage.getItem(ORDERED_TEAMS_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [isSidebarOpen, setIsSidebarOpen] = React.useState(false);
  const prevPathnameRef = React.useRef(null);
  const hasSyncedUserRef = React.useRef(false);
  const currentPageRef = React.useRef(currentPage);
  const teamProfileReturnPageRef = React.useRef(teamProfileReturnPage);
  currentPageRef.current = currentPage;
  teamProfileReturnPageRef.current = teamProfileReturnPage;

  // Sync URL changes (direct navigation, refresh, browser Back/Forward) with Dashboard state
  React.useEffect(() => {
    const prevPath = prevPathnameRef.current;
    const pathChanged = prevPath !== location.pathname;
    const userJustBecameAvailable = !hasSyncedUserRef.current && Boolean(user);
    prevPathnameRef.current = location.pathname;
    if (user) {
      hasSyncedUserRef.current = true;
    }

    if (!pathChanged && !userJustBecameAvailable) {
      return;
    }

    if (
      location.pathname.toLowerCase().startsWith("/internal-tasks") &&
      canAccessPage(user, "internal-tasks")
    ) {
      setCurrentPage("internal-tasks");
      return;
    }

    const parsedTeamDetails = parseTeamDetailsPath(location.pathname);
    if (parsedTeamDetails && canAccessPage(user, "team-profile")) {
      setSelectedTeamId(parsedTeamDetails.teamId);
      setTeamDetailsTab(parsedTeamDetails.tab);
      setCurrentPage("team-profile");
      return;
    }

    // Handle browser Back navigation from `/teams/:id/details/...` back to `/`
    if (
      prevPath &&
      parseTeamDetailsPath(prevPath) &&
      !parsedTeamDetails &&
      currentPageRef.current === "team-profile"
    ) {
      const fallbackPage = canAccessPage(user, teamProfileReturnPageRef.current)
        ? teamProfileReturnPageRef.current
        : canAccessPage(user, "view-tasks")
          ? "view-tasks"
          : "dashboard";
      setTeamIdFilter(null);
      setCurrentPage(fallbackPage);
      return;
    }

    // Handle browser Back navigation from `/internal-tasks` back to `/`
    if (
      prevPath &&
      prevPath.toLowerCase().startsWith("/internal-tasks") &&
      !location.pathname.toLowerCase().startsWith("/internal-tasks") &&
      currentPageRef.current === "internal-tasks"
    ) {
      setCurrentPage("dashboard");
    }
  }, [location.pathname, user]);

  // Get the current user's ID from the user object
  const currentUserId = user?.id || user?.Id || user?.accountId || user?.AccountId || null;

  const handlePageChange = (newPage, teamId = null, options = {}) => {
    // Check if user can access the requested page based on their role
    if (!canAccessPage(user, newPage)) {
      if (isDevelopment()) {
        console.log("Access denied to:", newPage, "for role:", user?.role || "Unknown");
      }
      return; // Don't allow access to restricted pages
    }

    setPreviousPage(currentPage);
    setCurrentPage(newPage);
    if (newPage === "team-profile") {
      const targetTeamId = teamId ?? selectedTeamId;
      const targetTab = options.tab || (currentPage === "task-details" ? teamDetailsTab : "profile");
      if (currentPage !== "team-profile" && currentPage !== "task-details") {
        setTeamProfileReturnPage(currentPage);
      }
      if (Array.isArray(options.orderedTeams) && options.orderedTeams.length > 0) {
        setOrderedTeams(options.orderedTeams);
        try {
          sessionStorage.setItem(ORDERED_TEAMS_STORAGE_KEY, JSON.stringify(options.orderedTeams));
        } catch {
          // Ignore storage quota errors
        }
      }
      setTeamIdFilter(null);
      setSelectedTeamId(targetTeamId);
      setTeamDetailsTab(targetTab);
      if (targetTeamId != null) {
        navigate(`/teams/${targetTeamId}/details/${targetTab}`);
      }
      return;
    }
    setTeamIdFilter(teamId);
    if (newPage === "internal-tasks") {
      navigate(teamId ? `/internal-tasks/${teamId}` : "/internal-tasks");
    } else if (
      newPage !== "task-details" &&
      (location.pathname.toLowerCase().startsWith("/internal-tasks") ||
        parseTeamDetailsPath(location.pathname))
    ) {
      navigate("/", { replace: true });
    }
  };

  const handleSidebarPageChange = (newPage) => {
    // Check if user can access the requested page based on their role
    if (!canAccessPage(user, newPage)) {
      if (isDevelopment()) {
        console.log("Access denied to:", newPage, "for role:", user?.role || "Unknown");
      }
      return; // Don't allow access to restricted pages
    }

    setPreviousPage(currentPage);
    setCurrentPage(newPage);
    setTeamIdFilter(null); // Clear team filter when navigating from sidebar
    if (newPage === "internal-tasks") {
      navigate("/internal-tasks");
    } else if (
      location.pathname.toLowerCase().startsWith("/internal-tasks") ||
      parseTeamDetailsPath(location.pathname)
    ) {
      navigate("/", { replace: true });
    }
  };

  const renderCurrentPage = () => {
    if (currentPage === "team-reports" && canAccessPage(user, "team-reports")) {
      return <TeamReportsPage user={user} />;
    }
    // For students, only allow access to specific pages
    if (isStudent(user)) {
      if (currentPage === "task-details" && (selectedPhase || selectedTask)) {
        return (
          <TaskDetailsPage
            task={selectedTask}
            phase={selectedPhase}
            selectedTask={selectedTask}
            setCurrentPage={handlePageChange}
            previousPage={previousPage}
            currentUserId={currentUserId}
            user={user}
          />
        );
      } else if (currentPage === "phase-details" && selectedPhase) {
        return (
          <PhasesPage
            setCurrentPage={handlePageChange}
            setSelectedPhase={setSelectedPhase}
            currentUserId={currentUserId}
            user={user}
          />
        );
      } else if (currentPage === "my-project") {
        return <MyProjectPage user={user} />
      } else if (currentPage === "phases") {
        return (
          <PhasesPage
            setCurrentPage={handlePageChange}
            setSelectedPhase={setSelectedPhase}
            setSelectedTask={setSelectedTask}
            currentUserId={currentUserId}
            user={user}
            previousPage={previousPage}
          />
        );
      } else if (currentPage === "reports") {
        return <ReportsPage currentUserId={currentUserId} user={user} />;
      } else if (currentPage === "teams-progress") {
        return <TeamsProgress setCurrentPage={handlePageChange} currentUserId={currentUserId} user={user} />;
      } else if (currentPage === "internal-tasks") {
        return (
          <InternalTasksPage
            user={user}
            initialTeamId={teamIdFilter}
            setCurrentPage={handlePageChange}
            setSelectedTask={setSelectedTask}
            setSelectedPhase={setSelectedPhase}
          />
        );
      } else {
        // Default to dashboard for students
        return (
          <MainContent
            currentStudentId={currentUserId}
            setCurrentPage={handlePageChange}
            setSelectedPhase={setSelectedPhase}
            setSelectedTask={setSelectedTask}
            user={user}
            onUserUpdated={onUserUpdated}
          />
        );
      }
    }

    // For other roles, allow access to all pages
    if (currentPage === "task-details" && (selectedPhase || selectedTask)) {
      return (
        <TaskDetailsPage
          task={selectedTask}
          phase={selectedPhase}
          selectedTask={selectedTask}
          setCurrentPage={handlePageChange}
          previousPage={previousPage}
          currentUserId={currentUserId}
          user={user}
        />
      );
    } else if (currentPage === "phase-details" && selectedPhase) {
      return (
        <PhasesPage
          setCurrentPage={handlePageChange}
          setSelectedPhase={setSelectedPhase}
          currentUserId={currentUserId}
          user={user}
        />
      );
    } else if (currentPage === "phases") {
      return (
        <PhasesPage
          setCurrentPage={handlePageChange}
          setSelectedPhase={setSelectedPhase}
          setSelectedTask={setSelectedTask}
          currentUserId={currentUserId}
          user={user}
          previousPage={previousPage}
        />
      );
    } else if (currentPage === "reports") {
      return <ReportsPage currentUserId={currentUserId} user={user} />;
    } else if (currentPage === "teams-progress") {
      return <TeamsProgress setCurrentPage={handlePageChange} currentUserId={currentUserId} user={user} />;
    } else if (currentPage === "internal-tasks") {
      return (
        <InternalTasksPage
          user={user}
          initialTeamId={teamIdFilter}
          setCurrentPage={handlePageChange}
          setSelectedTask={setSelectedTask}
          setSelectedPhase={setSelectedPhase}
        />
      );
    } else if (currentPage === "view-tasks") {
      return <ViewTasks
        teamIdFilter={teamIdFilter}
        currentUserId={currentUserId}
        user={user}
        openTeamProfile={(teamId, teamsList) =>
          handlePageChange("team-profile", teamId, { orderedTeams: teamsList })
        }
        setCurrentPage={handlePageChange}
      />;
    } else if (currentPage === "team-profile") {
      return (
        <TeamProfile
          teamId={selectedTeamId}
          user={user}
          setCurrentPage={handlePageChange}
          activeTab={teamDetailsTab}
          orderedTeams={orderedTeams}
          onNavigateTeam={(nextTeamId) =>
            handlePageChange("team-profile", nextTeamId, { tab: teamDetailsTab })
          }
          onTabChange={(nextTab, options = {}) => {
            setTeamDetailsTab(nextTab);
            if (selectedTeamId != null) {
              navigate(`/teams/${selectedTeamId}/details/${nextTab}`, {
                replace: Boolean(options.replace),
              });
            }
          }}
          onBack={() => {
            const fallbackPage = canAccessPage(user, teamProfileReturnPage)
              ? teamProfileReturnPage
              : canAccessPage(user, "view-tasks")
                ? "view-tasks"
                : "dashboard";
            setTeamIdFilter(null);
            setCurrentPage(fallbackPage);
            navigate("/");
          }}
          setSelectedTask={setSelectedTask}
          setSelectedPhase={setSelectedPhase}
        />
      );
    } else if (currentPage === "admin-tasks") {
      return <AdminTasksPage
        currentUserId={currentUserId}
        user={user}
        setCurrentPage={handlePageChange}
        setSelectedTask={setSelectedTask}
      />;
    } else if (currentPage === "super-admin") {
      return <SuperAdminPage user={user} setCurrentPage={handlePageChange} />;
    } else if (currentPage === "staff-admin") {
      return <StaffAdminPage user={user} />;
    } else if (currentPage === "user-reports") {
      return <UserReportsPage user={user} currentUserId={currentUserId} />;
    } else if (currentPage === "my-assigned-tasks") {
      return <MyAssignedTasksPage user={user} currentUserId={currentUserId} setCurrentPage={handlePageChange} setSelectedTask={setSelectedTask} />;
    } else if (currentPage === "engineers-tasks") {
      return <EngineersTasksPage user={user} currentUserId={currentUserId} setCurrentPage={handlePageChange} />;
    } else if (currentPage === "team-submissions") {
      return <TeamSubmissionsPage user={user} currentUserId={currentUserId} setCurrentPage={handlePageChange} />;
    } else if (currentPage === "dashboard" && (isBoard(user) || isSuperAdmin(user) || isCapstoneLead(user))) {
      // Board, SuperAdmin, and CapstoneLead roles see the Board Dashboard with charts
      return <BoardDashboard user={user} setCurrentPage={handlePageChange} />;
    } else {
      // Use the logged-in user's ID (no more hardcoded ID 9)
      return <MainContent
        currentStudentId={currentUserId}
        setCurrentPage={handlePageChange}
        setSelectedPhase={setSelectedPhase}
        user={user}
        onUserUpdated={onUserUpdated}
      />;
    }
  };

  return (
    <div className="dashboard">
      <Sidebar
        currentPage={currentPage}
        setCurrentPage={handleSidebarPageChange}
        isOpen={isSidebarOpen}
        setIsOpen={setIsSidebarOpen}
        onLogout={onLogout}
        user={user}
      />
      {renderCurrentPage()}
    </div>
  );
};

export default Dashboard;

// Note: This component now passes dynamic user data to all child components
// No more hardcoded IDs, uses user.id from login instead

