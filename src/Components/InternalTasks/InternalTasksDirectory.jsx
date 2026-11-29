import React, { useState, useEffect, useMemo } from 'react';
import { Users } from 'lucide-react';
import TeamCard from './components/TeamCard';
import LoadingSpinner from '../LoadingSpinner/LoadingSpinner';
import { fetchAuthorizedTeams } from '../../services/internalTasksService';
import '../AdminTasksPage/AdminTasksPage.css';

const InternalTasksDirectory = ({ user, onSelectTeam }) => {
  const [gradeFilter, setGradeFilter] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const [teams, setTeams] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    const loadTeams = async () => {
      setIsLoading(true);
      try {
        const list = await fetchAuthorizedTeams(user);
        if (isMounted) {
          setTeams(list || []);
        }
      } catch (err) {
        console.warn('Failed to load authorized teams for directory:', err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    loadTeams();
    return () => {
      isMounted = false;
    };
  }, [user]);

  const uniqueGrades = useMemo(() => {
    const map = new Map();
    teams.forEach((team) => {
      if (team.gradeId && team.gradeName) {
        map.set(String(team.gradeId), {
          id: team.gradeId,
          name: team.gradeName,
        });
      }
    });
    return Array.from(map.values());
  }, [teams]);

  const uniqueClasses = useMemo(() => {
    const map = new Map();
    teams.forEach((team) => {
      if (
        (!gradeFilter || String(team.gradeId) === String(gradeFilter)) &&
        team.classId &&
        team.className
      ) {
        map.set(String(team.classId), {
          id: team.classId,
          name: team.className,
        });
      }
    });
    return Array.from(map.values());
  }, [teams, gradeFilter]);

  const filteredTeams = useMemo(() => {
    return teams.filter((team) => {
      const matchesGrade =
        !gradeFilter || String(team.gradeId) === String(gradeFilter);
      const matchesClass =
        !classFilter || String(team.classId) === String(classFilter);
      return matchesGrade && matchesClass;
    });
  }, [teams, gradeFilter, classFilter]);

  if (isLoading) {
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
          Loading teams directory...
        </p>
      </div>
    );
  }

  return (
    <div className="admin-tasks-page">
      {/* Exact Top Section from Task Management Tab */}
      <div className="admin-tasks-header">
        <div className="admin-tasks-header-content">
          <h1 className="admin-tasks-title">Internal Tasks</h1>
          <p className="admin-tasks-subtitle">
            Select a team below to view and manage its internal Kanban tasks
          </p>
        </div>

        <div className="admin-tasks-header-buttons">
          <div className="admin-tasks-grade-filter">
            <label className="admin-tasks-filter-label">Filter by Grade:</label>
            <select
              className="admin-tasks-filter-select"
              value={gradeFilter}
              onChange={(e) => {
                setGradeFilter(e.target.value);
                setClassFilter('');
              }}
            >
              <option value="">All Grades</option>
              {uniqueGrades.map((g) => (
                <option key={g.id} value={String(g.id)}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>

          <div className="admin-tasks-grade-filter">
            <label className="admin-tasks-filter-label">Filter by Class:</label>
            <select
              className="admin-tasks-filter-select"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
            >
              <option value="">All Classes</option>
              {uniqueClasses.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Exact Red Banner from Task Management Tab */}
      <div className="admin-tasks-calendar-content">
        <div className="admin-tasks-calendar mobile-week-calendar">
          <div className="admin-tasks-calendar-header">
            <h2>Internal Tasks - Teams Overview</h2>
            <div className="admin-tasks-current-week"></div>
          </div>

          {filteredTeams.length > 0 ? (
            <div className="it-dir-grid">
              {filteredTeams.map((team) => (
                <TeamCard
                  key={team.id}
                  team={team}
                  onSelectTeam={onSelectTeam}
                />
              ))}
            </div>
          ) : (
            <div className="admin-tasks-no-tasks">
              <Users size={48} className="admin-tasks-no-tasks-icon" />
              <p>No teams found for the selected filters.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default InternalTasksDirectory;
