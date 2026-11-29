import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import InternalTasksDirectory from './InternalTasksDirectory';
import InternalTasksBoard from './InternalTasksBoard';
import LoadingSpinner from '../LoadingSpinner/LoadingSpinner';
import {
  fetchStudentAssignedTeam,
  fetchTeamDetails,
} from '../../services/internalTasksService';
import { isStudent } from '../../utils/roleUtils';
import './InternalTasks.css';

/**
 * Extract `:teamId` from `/internal-tasks/:teamId` pathname if present,
 * ignoring invalid placeholders like 'null' or 'undefined'.
 */
const parseTeamIdFromPath = (pathname = '') => {
  const match = pathname.match(/^\/internal-tasks\/([^/?#]+)/i);
  if (!match) return null;
  const raw = match[1]?.trim();
  if (!raw || raw.toLowerCase() === 'null' || raw.toLowerCase() === 'undefined') {
    return null;
  }
  return raw;
};

const InternalTasksPage = ({
  user,
  initialTeamId = null,
  setCurrentPage,
  setSelectedTask,
  setSelectedPhase,
}) => {
  const location = useLocation();
  const navigate = useNavigate();

  const urlTeamId = parseTeamIdFromPath(location.pathname);
  const [activeTeamId, setActiveTeamId] = useState(
    urlTeamId || (initialTeamId && String(initialTeamId) !== 'null' ? String(initialTeamId) : null)
  );
  const [isResolvingStudentTeam, setIsResolvingStudentTeam] = useState(isStudent(user));
  const [resolvedTeam, setResolvedTeam] = useState(null);
  const [resolutionError, setResolutionError] = useState(null);

  // Sync URL -> state and asynchronously resolve student's real team from backend
  useEffect(() => {
    let isMounted = true;
    const parsedFromUrl = parseTeamIdFromPath(location.pathname);

    if (isStudent(user)) {
      const resolveTeam = async () => {
        setIsResolvingStudentTeam(true);
        setResolutionError(null);

        // If URL explicitly points to a valid team ID
        if (parsedFromUrl) {
          try {
            const team = await fetchTeamDetails(parsedFromUrl, user);
            if (!isMounted) return;
            if (team) {
              setResolvedTeam(team);
              setActiveTeamId(String(team.id));
              setIsResolvingStudentTeam(false);
              return;
            }
          } catch (err) {
            console.warn('Failed to load team by URL param:', err);
          }
        }

        // Student visited /internal-tasks or had /internal-tasks/null -> resolve real team from API
        try {
          const assignedTeam = await fetchStudentAssignedTeam(user);
          if (!isMounted) return;

          if (assignedTeam && assignedTeam.id) {
            setResolvedTeam(assignedTeam);
            setActiveTeamId(String(assignedTeam.id));
            const currentPathLower = location.pathname.toLowerCase();
            if (
              currentPathLower.startsWith('/internal-tasks') &&
              (!parsedFromUrl ||
                currentPathLower.endsWith('/null') ||
                currentPathLower === '/internal-tasks')
            ) {
              navigate(`/internal-tasks/${assignedTeam.id}`, { replace: true });
            }
          } else {
            setResolutionError('You are not currently assigned to any Capstone project team.');
          }
        } catch {
          if (isMounted) {
            setResolutionError('Unable to load your team. Please check your connection and try again.');
          }
        } finally {
          if (isMounted) {
            setIsResolvingStudentTeam(false);
          }
        }
      };

      resolveTeam();
      return () => {
        isMounted = false;
      };
    }

    // Non-student roles (Engineer, Capstone Lead, Super Admin, Reviewer, Board, Staff Admin)
    setIsResolvingStudentTeam(false);
    if (parsedFromUrl) {
      setActiveTeamId(parsedFromUrl);
    } else if (initialTeamId && String(initialTeamId) !== 'null') {
      setActiveTeamId(String(initialTeamId));
      if (location.pathname.toLowerCase().startsWith('/internal-tasks')) {
        navigate(`/internal-tasks/${initialTeamId}`, { replace: true });
      }
    } else {
      setActiveTeamId(null);
    }

    return () => {
      isMounted = false;
    };
  }, [location.pathname, user, initialTeamId, navigate]);

  const handleSelectTeam = (teamId) => {
    setActiveTeamId(String(teamId));
    navigate(`/internal-tasks/${teamId}`);
  };

  const handleBackToDirectory = () => {
    setActiveTeamId(null);
    navigate('/internal-tasks');
  };

  // 1. Loading state while resolving student's team from backend
  if (isStudent(user) && isResolvingStudentTeam) {
    return (
      <div
        className="internal-tasks-loading-container"
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '60vh',
        }}
      >
        <LoadingSpinner />
        <p style={{ marginTop: '1.25rem', color: '#64748b', fontWeight: 500 }}>
          Loading your Capstone team tasks...
        </p>
      </div>
    );
  }

  // 2. Student has no team registered in the system
  if (isStudent(user) && resolutionError) {
    return (
      <div
        className="admin-tasks-page"
        style={{ padding: '2rem', display: 'flex', justifyContent: 'center' }}
      >
        <div
          className="it-unauthorized-card"
          style={{ maxWidth: '520px', textAlign: 'center', margin: '3rem auto' }}
        >
          <div className="it-unauthorized-icon" style={{ margin: '0 auto 1.25rem' }}>
            <ShieldAlert size={36} />
          </div>
          <h2>No Assigned Team Found</h2>
          <p>{resolutionError}</p>
          <div className="it-unauthorized-actions" style={{ justifyContent: 'center', marginTop: '1.5rem' }}>
            <button
              type="button"
              className="admin-tasks-add-task-button"
              onClick={() => {
                if (setCurrentPage) setCurrentPage('dashboard');
                else navigate('/');
              }}
            >
              <span>Return to Dashboard</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 3. Student board view
  if (isStudent(user)) {
    const targetTeamId = activeTeamId || (resolvedTeam ? String(resolvedTeam.id) : null);
    return (
      <InternalTasksBoard
        user={user}
        teamId={targetTeamId}
        initialTeam={resolvedTeam}
        onNavigateToTeam={handleSelectTeam}
        setCurrentPage={setCurrentPage}
        setSelectedTask={setSelectedTask}
        setSelectedPhase={setSelectedPhase}
      />
    );
  }

  // 4. Supervisors / Leads / Admins viewing a specific team board
  if (activeTeamId) {
    return (
      <InternalTasksBoard
        user={user}
        teamId={activeTeamId}
        onBackToDirectory={handleBackToDirectory}
        onNavigateToTeam={handleSelectTeam}
        setCurrentPage={setCurrentPage}
        setSelectedTask={setSelectedTask}
        setSelectedPhase={setSelectedPhase}
      />
    );
  }

  // 5. Supervisors / Leads / Admins viewing the Teams Directory Grid
  return (
    <InternalTasksDirectory
      user={user}
      onSelectTeam={handleSelectTeam}
    />
  );
};

export default InternalTasksPage;
