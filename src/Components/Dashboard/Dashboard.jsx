import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Sidebar from "../Sidebar/Sidebar";
import MainContent from "../MainContent/MainContent";
import ViewTasks from "../TeamsOverviewPage/ViewTasks";
import AdminTasksPage from "../AdminTasksPage/AdminTasksPage";
import SuperAdminPage from "../SuperAdminPage/SuperAdminPage";
import TeamProfile from "../TeamProfilePage/TeamProfile";
import UserReportsPage from "../UserReportsPage/UserReportsPage";
import MyAssignedTasksPage from "../MyAssignedTasksPage/MyAssignedTasksPage";
import TeamSubmissionsPage from "../TeamSubmissionsPage/TeamSubmissionsPage";
import { isDevelopment } from "../../config/apiConfig";
import "./Dashboard.css";

const TEAM_DETAILS_TABS = ["profile", "reports", "tasks", "progress"];
const ORDERED_TEAMS_STORAGE_KEY = "teamsOverviewOrderedTeams";
const ENGINEER_PAGES = new Set([
  "dashboard",
  "view-tasks",
  "team-profile",
  "my-assigned-tasks",
  "user-reports",
  "team-submissions",
  "admin-tasks",
  "super-admin",
]);

const parseTeamDetailsPath = (pathname = "") => {
  const match = pathname.match(/^\/teams\/([^/?#]+)\/details(?:\/([^/?#]+))?/i);
  if (!match) return null;
  const teamId = decodeURIComponent(match[1]);
  const rawTab = (match[2] || "profile").toLowerCase();
  const tab = TEAM_DETAILS_TABS.includes(rawTab) ? rawTab : "profile";
  return { teamId, tab };
};

const Dashboard = ({ onLogout, user }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const initialTeamDetails = parseTeamDetailsPath(window.location.pathname);

  const [currentPage, setCurrentPage] = React.useState(() =>
    initialTeamDetails ? "team-profile" : "dashboard"
  );
  const [teamIdFilter, setTeamIdFilter] = React.useState(null);
  const [selectedTeamId, setSelectedTeamId] = React.useState(
    () => initialTeamDetails?.teamId ?? null
  );
  const [teamDetailsTab, setTeamDetailsTab] = React.useState(
    () => initialTeamDetails?.tab ?? "profile"
  );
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
  const currentPageRef = React.useRef(currentPage);
  const teamProfileReturnPageRef = React.useRef(teamProfileReturnPage);
  currentPageRef.current = currentPage;
  teamProfileReturnPageRef.current = teamProfileReturnPage;

  React.useEffect(() => {
    const prevPath = prevPathnameRef.current;
    const pathChanged = prevPath !== location.pathname;
    prevPathnameRef.current = location.pathname;

    if (!pathChanged) return;

    const parsedTeamDetails = parseTeamDetailsPath(location.pathname);
    if (parsedTeamDetails) {
      setSelectedTeamId(parsedTeamDetails.teamId);
      setTeamDetailsTab(parsedTeamDetails.tab);
      setCurrentPage("team-profile");
      return;
    }

    if (
      prevPath &&
      parseTeamDetailsPath(prevPath) &&
      !parsedTeamDetails &&
      currentPageRef.current === "team-profile"
    ) {
      const fallbackPage = ENGINEER_PAGES.has(teamProfileReturnPageRef.current)
        ? teamProfileReturnPageRef.current
        : "view-tasks";
      setTeamIdFilter(null);
      setCurrentPage(fallbackPage);
    }
  }, [location.pathname]);

  const currentUserId = user?.id || user?.Id || user?.accountId || user?.AccountId || null;

  const handlePageChange = (newPage, teamId = null, options = {}) => {
    if (!ENGINEER_PAGES.has(newPage)) {
      if (isDevelopment()) {
        console.log("Page restricted in Engineer demo:", newPage);
      }
      return;
    }

    setCurrentPage(newPage);
    if (newPage === "team-profile") {
      const targetTeamId = teamId ?? selectedTeamId;
      const targetTab = TEAM_DETAILS_TABS.includes(options.tab) ? options.tab : "profile";
      if (currentPage !== "team-profile") {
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
    if (parseTeamDetailsPath(location.pathname)) {
      navigate("/", { replace: true });
    }
  };

  const handleSidebarPageChange = (newPage) => {
    if (!ENGINEER_PAGES.has(newPage)) return;
    setCurrentPage(newPage);
    setTeamIdFilter(null);
    if (parseTeamDetailsPath(location.pathname)) {
      navigate("/", { replace: true });
    }
  };

  const renderCurrentPage = () => {
    if (currentPage === "view-tasks") {
      return (
        <ViewTasks
          teamIdFilter={teamIdFilter}
          currentUserId={currentUserId}
          user={user}
          openTeamProfile={(teamId, teamsList) =>
            handlePageChange("team-profile", teamId, { orderedTeams: teamsList })
          }
          setCurrentPage={handlePageChange}
        />
      );
    }

    if (currentPage === "team-profile") {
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
            const fallbackPage = ENGINEER_PAGES.has(teamProfileReturnPage)
              ? teamProfileReturnPage
              : "view-tasks";
            setTeamIdFilter(null);
            setCurrentPage(fallbackPage);
            navigate("/");
          }}
        />
      );
    }

    if (currentPage === "admin-tasks") {
      return (
        <AdminTasksPage
          currentUserId={currentUserId}
          user={user}
          setCurrentPage={handlePageChange}
        />
      );
    }

    if (currentPage === "super-admin") {
      return <SuperAdminPage user={user} />;
    }

    if (currentPage === "user-reports") {
      return <UserReportsPage user={user} currentUserId={currentUserId} />;
    }

    if (currentPage === "my-assigned-tasks") {
      return (
        <MyAssignedTasksPage
          user={user}
          currentUserId={currentUserId}
          setCurrentPage={handlePageChange}
        />
      );
    }

    if (currentPage === "team-submissions") {
      return (
        <TeamSubmissionsPage
          user={user}
          currentUserId={currentUserId}
          setCurrentPage={handlePageChange}
        />
      );
    }

    return (
      <MainContent
        currentStudentId={currentUserId}
        setCurrentPage={handlePageChange}
        user={user}
      />
    );
  };

  return (
    <div className="dashboard">
      <Sidebar
        currentPage={currentPage}
        setCurrentPage={handleSidebarPageChange}
        isOpen={isSidebarOpen}
        setIsOpen={setIsSidebarOpen}
        onLogout={onLogout}
      />
      {renderCurrentPage()}
    </div>
  );
};

export default Dashboard;
