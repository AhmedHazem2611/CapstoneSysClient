import React, { useState, useEffect, useMemo } from 'react';
import {
  DndContext, DragOverlay, PointerSensor, MouseSensor, TouchSensor,
  useSensor, useSensors, useDraggable, useDroppable,
} from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import {
  UserCheck, Users, Search, X, ArrowLeft, ArrowRight, CheckCircle, AlertCircle,
} from 'lucide-react';
import { showSuccess, showError, showWarning } from '../../utils/toast';
import { axiosInstance } from '../../utils/authService';
import './StepPages.css';

/* ── StudentChip — draggable chip ───────────── */
function StudentChip({ person, inCard, assignedTo, onRemove, overlay, sourceId }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: sourceId ?? `student-${person.id}`,
    data: { person },
    disabled: overlay,
  });
  const style = transform ? { transform: CSS.Translate.toString(transform) } : undefined;

  if (overlay) {
    return (
      <div style={{
        display: 'inline-flex', alignItems: 'center', gap: 8,
        padding: '8px 14px', borderRadius: 8, background: '#2563eb',
        color: '#fff', fontSize: 12, fontWeight: 700,
        boxShadow: '0 8px 24px rgba(0,0,0,0.18)', cursor: 'grabbing', pointerEvents: 'none',
      }}>
        <UserCheck size={13} />
        <span>{person.name}</span>
      </div>
    );
  }

  const chipStyle = {
    display: 'inline-flex', alignItems: 'center', gap: 6,
    padding: '6px 12px', borderRadius: 8, fontSize: 12, fontWeight: 600,
    border: '1px solid', userSelect: 'none', cursor: isDragging ? 'grabbing' : 'grab',
    opacity: isDragging ? 0.2 : 1,
    transform: isDragging ? 'scale(0.9)' : 'scale(1)',
    transition: 'all 0.15s',
    ...(inCard
      ? { background: '#eff6ff', color: '#1d4ed8', borderColor: '#bfdbfe' }
      : assignedTo
        ? { background: '#fffbeb', color: '#b45309', borderColor: '#fde68a' }
        : { background: '#fff', color: '#374151', borderColor: '#e2e8f0' }),
  };

  return (
    <div className="leader-student-chip" ref={setNodeRef} style={{ ...chipStyle, ...style }} {...listeners} {...attributes}>
      <UserCheck size={12} style={{ opacity: 0.6 }} />
      <span>{person.name}</span>
      {assignedTo && !inCard && (
        <span style={{
          padding: '2px 6px', borderRadius: 4, fontSize: 9, fontWeight: 700,
          background: '#fef3c7', color: '#d97706',
        }}>{assignedTo}</span>
      )}
      {inCard && onRemove && (
        <button
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => { e.stopPropagation(); onRemove(); }}
          style={{
            width: 16, height: 16, display: 'flex', alignItems: 'center',
            justifyContent: 'center', borderRadius: 4, border: 'none',
            background: 'transparent', cursor: 'pointer', color: '#93c5fd',
          }}
        >
          <X size={10} />
        </button>
      )}
    </div>
  );
}

/* ── TeamCard — droppable target (1 leader) ─── */
function TeamCard({ id, label, teamClassName, people, onRemove }) {
  const { setNodeRef, isOver } = useDroppable({ id });

  return (
    <div ref={setNodeRef} style={{
      display: 'flex', flexDirection: 'column', borderRadius: 12,
      border: `1.5px solid ${isOver ? '#3b82f6' : '#e2e8f0'}`,
      minHeight: 160, overflow: 'hidden', transition: 'all 0.15s',
      boxShadow: isOver ? '0 0 0 3px rgba(59,130,246,0.15), 0 4px 12px rgba(0,0,0,0.08)' : undefined,
      transform: isOver ? 'scale(1.02)' : 'scale(1)',
    }}>
      {/* Header */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '10px 16px', borderBottom: `1px solid ${isOver ? '#3b82f6' : '#f1f5f9'}`,
        background: isOver ? '#2563eb' : '#f8fafc', transition: 'all 0.15s',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Users size={13} style={{ color: isOver ? '#bfdbfe' : '#94a3b8' }} />
          <div>
            <span style={{ fontSize: 12, fontWeight: 800, color: isOver ? '#fff' : '#1e293b' }}>
              {label}
            </span>
            {teamClassName && (
              <span style={{ marginLeft: 6, fontSize: 10, color: isOver ? '#bfdbfe' : '#94a3b8' }}>
                {teamClassName}
              </span>
            )}
          </div>
        </div>
        <span style={{
          fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 999,
          background: people.length > 0 ? '#dcfce7' : isOver ? 'rgba(255,255,255,0.2)' : '#f1f5f9',
          color: people.length > 0 ? '#16a34a' : isOver ? '#fff' : '#94a3b8',
        }}>
          {people.length > 0 ? 'Leader set' : 'No leader'}
        </span>
      </div>

      {/* Body */}
      <div style={{
        flex: 1, padding: 12, transition: 'all 0.15s',
        background: isOver ? 'rgba(239,246,255,0.6)' : '#fff',
      }}>
        {people.length > 0 ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {people.map((p) => (
              <StudentChip
                key={p.id}
                person={p}
                inCard
                sourceId={`card-${id}-${p.id}`}
                onRemove={() => onRemove(p.id)}
              />
            ))}
          </div>
        ) : (
          <div style={{
            flex: 1, display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center',
            border: `1.5px dashed ${isOver ? '#60a5fa' : '#e2e8f0'}`,
            borderRadius: 8, minHeight: 80,
            background: isOver ? 'rgba(239,246,255,0.8)' : 'transparent',
          }}>
            <span style={{
              fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 1,
              color: isOver ? '#3b82f6' : '#cbd5e1',
            }}>
              {isOver ? 'Drop to set leader' : 'Drop a member here'}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Main Step Component ─────────────────────── */
const Step4AssignLeaders = ({ onNext, onPrev, currentStep, user }) => {
  const [teams, setTeams] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedGradeId, setSelectedGradeId] = useState('');
  const [selectedClassId, setSelectedClassId] = useState('');
  const [activePerson, setActivePerson] = useState(null);
  const [leaderMap, setLeaderMap] = useState({}); // teamId(str) -> { id, name }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(MouseSensor,   { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor,   { activationConstraint: { delay: 150, tolerance: 8 } }),
  );

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const userRole = (user?.roleName || user?.role || '').toLowerCase();
      const isEngineerUser = userRole === 'engineer';

      const teamsEndpoint = isEngineerUser ? `/Teams/ByEngineer/${user.id}` : `/Teams`;

      const [teamsRes, membersRes] = await Promise.all([
        axiosInstance.get(teamsEndpoint),
        axiosInstance.get('/TeamMembers'),
      ]);

      const norm = (r) => (Array.isArray(r.data) ? r.data : (r.data?.$values || []));

      const teamsData = norm(teamsRes).map((t) => ({
        id: String(t.id),
        teamName: t.teamName || `Team ${t.id}`,
        className: t.className || '',
        classId: t.classId ?? null,
        gradeId: t.gradeId ?? null,
        gradeName: t.gradeName || '',
        teamLeaderAccountId: t.teamLeaderAccountId || null,
        teamLeaderName: t.teamLeaderName || null,
      }));

      const membersData = norm(membersRes).map((m) => ({
        membershipId: m.id,
        teamId: String(m.teamId || m.TeamId),
        accountId: m.teamMemberAccountId || m.TeamMemberAccountId,
        name: m.MemberName || m.memberName || `Member ${m.teamMemberAccountId || m.TeamMemberAccountId}`,
        email: m.MemberEmail || m.memberEmail || '',
      }));

      setTeams(teamsData);
      setMembers(membersData);

      // Seed existing leaders
      const initialLeaders = {};
      teamsData.forEach((t) => {
        if (t.teamLeaderAccountId) {
          const existing = membersData.find(
            (m) => m.teamId === t.id && m.accountId === t.teamLeaderAccountId
          );
          initialLeaders[t.id] = {
            id: t.teamLeaderAccountId,
            name: existing?.name || t.teamLeaderName || `Leader ${t.teamLeaderAccountId}`,
          };
        }
      });
      setLeaderMap(initialLeaders);
    } catch (err) {
      console.error('Step4AssignLeaders - fetch error:', err);
      showError('Error loading data: ' + (err.response?.data?.message || err.message));
    } finally {
      setLoading(false);
    }
  };

  const handleDragEnd = async (e) => {
    const { active, over } = e;
    setActivePerson(null);
    if (!over) return;

    const person = active.data.current?.person;
    if (!person) return;

    const targetTeamId = String(over.id);

    // Person must be a member of this team
    const isMember = members.some(
      (m) => m.teamId === targetTeamId && m.accountId === person.id
    );
    if (!isMember) {
      showWarning('This student is not a member of that team.');
      return;
    }

    if (leaderMap[targetTeamId]?.id === person.id) return; // already leader

    try {
      setLoading(true);
      await axiosInstance.put(`/Teams/${targetTeamId}/AssignLeader`, {
        teamLeaderId: person.id,
      });
      setLeaderMap((prev) => ({ ...prev, [targetTeamId]: { id: person.id, name: person.name } }));
      showSuccess(`${person.name} set as team leader!`);
    } catch (err) {
      console.error('Step4AssignLeaders - assign error:', err);
      showError('Error assigning leader: ' + (err.response?.data?.message || err.message));
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveLeader = async (teamId) => {
    try {
      setLoading(true);
      await axiosInstance.put(`/Teams/${teamId}/AssignLeader`, { teamLeaderId: 0 });
      setLeaderMap((prev) => {
        const next = { ...prev };
        delete next[teamId];
        return next;
      });
      showSuccess('Team leader removed.');
    } catch (err) {
      showError('Error removing leader: ' + (err.response?.data?.message || err.message));
    } finally {
      setLoading(false);
    }
  };

  const grades = useMemo(() => {
    const uniqueGrades = new Map();
    teams.forEach((team) => {
      if (team.gradeId != null) {
        uniqueGrades.set(String(team.gradeId), { id: String(team.gradeId), name: team.gradeName || `Grade ${team.gradeId}` });
      }
    });
    return [...uniqueGrades.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [teams]);

  const classes = useMemo(() => {
    const uniqueClasses = new Map();
    teams
      .filter((team) => !selectedGradeId || String(team.gradeId) === selectedGradeId)
      .forEach((team) => {
        if (team.classId != null) {
          uniqueClasses.set(String(team.classId), { id: String(team.classId), name: team.className || `Class ${team.classId}` });
        }
      });
    return [...uniqueClasses.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [teams, selectedGradeId]);

  const filteredTeams = teams.filter((team) =>
    (!selectedGradeId || String(team.gradeId) === selectedGradeId) &&
    (!selectedClassId || String(team.classId) === selectedClassId)
  );

  const filteredTeamIds = new Set(filteredTeams.map((team) => team.id));
  const visibleMembers = members.filter((member) => filteredTeamIds.has(member.teamId));

  // Build unique persons list from all members
  const uniquePersons = [];
  const seenIds = new Set();
  visibleMembers.forEach((m) => {
    if (!seenIds.has(m.accountId)) {
      seenIds.add(m.accountId);
      uniquePersons.push({ id: m.accountId, name: m.name, email: m.email });
    }
  });

  const assignedLeaderIds = new Set(Object.values(leaderMap).map((l) => l.id));
  const teamLabelMap = Object.fromEntries(filteredTeams.map((t) => [t.id, t.teamName]));

  const filteredPersons = uniquePersons.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.email.toLowerCase().includes(search.toLowerCase())
  );
  const unassigned = filteredPersons.filter((p) => !assignedLeaderIds.has(p.id));
  const assigned   = filteredPersons.filter((p) =>  assignedLeaderIds.has(p.id));

  const teamsWithLeaders    = filteredTeams.filter((t) =>  leaderMap[t.id]);
  const allTeamsWithLeaders = teams.filter((team) => leaderMap[team.id]);
  const allTeamsWithoutLeaders = teams.filter((team) => !leaderMap[team.id]);
  const isStepComplete = allTeamsWithLeaders.length > 0;

  return (
    <div className="step-page step4-assign-leaders">
      <div className="step-header">
        <div className="step-title">
          <UserCheck className="step-title-icon" />
          <div>
            <h2>Assign Team Leaders</h2>
            <p>Drag a team member chip onto a team card to set them as leader</p>
          </div>
        </div>
      </div>

      {loading && (
        <div className="loading-state">
          <div className="loading-spinner" />
          <p>Loading…</p>
        </div>
      )}

      <DndContext
        sensors={sensors}
        onDragStart={(e) => setActivePerson(e.active.data.current?.person ?? null)}
        onDragEnd={handleDragEnd}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>

          {/* ── Member Roster Panel ── */}
          <div className="leader-roster-panel" style={{
            background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12,
            padding: 20, boxShadow: '0 1px 4px rgba(0,0,0,0.05)',
          }}>
            {/* Search */}
            <div className="leader-filter-row">
              <label>
                Grade
                <select
                  value={selectedGradeId}
                  onChange={(e) => { setSelectedGradeId(e.target.value); setSelectedClassId(''); }}
                >
                  <option value="">All grades</option>
                  {grades.map((grade) => <option key={grade.id} value={grade.id}>{grade.name}</option>)}
                </select>
              </label>
              <label>
                Class
                <select value={selectedClassId} onChange={(e) => setSelectedClassId(e.target.value)}>
                  <option value="">All classes</option>
                  {classes.map((classItem) => <option key={classItem.id} value={classItem.id}>{classItem.name}</option>)}
                </select>
              </label>
            </div>

            <div style={{ position: 'relative', marginBottom: 16 }}>
              <Search size={15} style={{
                position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8',
              }} />
              <input
                type="text"
                placeholder="Search members…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{
                  width: '100%', paddingLeft: 36, paddingRight: 16, paddingTop: 10, paddingBottom: 10,
                  fontSize: 14, borderRadius: 8, border: '1px solid #e2e8f0',
                  background: '#f8fafc', outline: 'none', boxSizing: 'border-box',
                }}
              />
            </div>

            {uniquePersons.length === 0 && !loading && (
              <div style={{
                display: 'flex', alignItems: 'center', gap: 8, fontSize: 12,
                color: '#b45309', background: '#fffbeb', border: '1px solid #fde68a',
                borderRadius: 8, padding: '10px 16px',
              }}>
                <AlertCircle size={14} />
                <span>No team members found. Add members in the previous step first.</span>
              </div>
            )}

            {/* Unassigned chips */}
            {unassigned.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {unassigned.map((p) => (
                  <StudentChip key={p.id} person={p} sourceId={`search-${p.id}`} />
                ))}
              </div>
            )}

            {/* Already-leader chips (amber) */}
            {assigned.length > 0 && (
              <div style={{ marginTop: 12, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {assigned.map((p) => {
                  const teamId = Object.entries(leaderMap).find(([, l]) => l.id === p.id)?.[0];
                  return (
                    <StudentChip
                      key={p.id}
                      person={p}
                      assignedTo={teamId ? teamLabelMap[teamId] : undefined}
                      sourceId={`search-${p.id}`}
                    />
                  );
                })}
              </div>
            )}
          </div>

          {/* ── Team Cards Grid ── */}
          {teams.length === 0 && !loading ? (
            <div className="no-assignments enhanced">
              <div className="no-assignments-icon"><Users className="empty-icon" /></div>
              <h4>No Teams Available</h4>
              <p>No teams have been created yet. Complete the previous steps first.</p>
            </div>
          ) : (
            <>
              {/* Progress bar */}
              {filteredTeams.length > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 12, color: '#64748b' }}>
                  <span style={{ fontWeight: 600 }}>
                    {teamsWithLeaders.length}/{filteredTeams.length} teams have a leader
                  </span>
                  <div style={{ flex: 1, height: 6, borderRadius: 999, background: '#f1f5f9' }}>
                    <div style={{
                      height: 6, borderRadius: 999, background: '#3b82f6',
                      width: `${filteredTeams.length ? (teamsWithLeaders.length / filteredTeams.length) * 100 : 0}%`,
                      transition: 'width 0.3s',
                    }} />
                  </div>
                </div>
              )}

              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
                gap: 16,
              }}>
                {filteredTeams.map((team) => {
                  const leader = leaderMap[team.id];
                  return (
                    <TeamCard
                      key={team.id}
                      id={team.id}
                      label={team.teamName}
                      teamClassName={team.className}
                      people={leader ? [leader] : []}
                      onRemove={() => handleRemoveLeader(team.id)}
                    />
                  );
                })}
              </div>
              {filteredTeams.length === 0 && (
                <div className="no-assignments enhanced">
                  <div className="no-assignments-icon"><Search className="empty-icon" /></div>
                  <h4>No Matching Teams</h4>
                  <p>Try a different grade or class filter.</p>
                </div>
              )}
            </>
          )}
        </div>

        <DragOverlay>
          {activePerson && <StudentChip person={activePerson} overlay />}
        </DragOverlay>
      </DndContext>

      {/* ── Status ── */}
      {isStepComplete && (
        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: 8,
          padding: '8px 16px', borderRadius: 8, marginTop: 16,
          background: '#f0fdf4', color: '#16a34a', border: '1px solid #bbf7d0',
          fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap',
        }}>
          <CheckCircle size={15} style={{ flexShrink: 0 }} />
          <span>
            {allTeamsWithLeaders.length} team leader{allTeamsWithLeaders.length !== 1 ? 's' : ''} assigned
            {allTeamsWithoutLeaders.length > 0 && ` · ${allTeamsWithoutLeaders.length} remaining`}
          </span>
        </div>
      )}

      {/* ── Navigation ── */}
      <div className="step-navigation">
        <button className="nav-button prev" onClick={onPrev}>
          <ArrowLeft className="nav-icon" /> Previous
        </button>
        <button
          className={`nav-button next ${!isStepComplete ? 'disabled' : ''}`}
          onClick={onNext}
          disabled={!isStepComplete}
        >
          Finish <ArrowRight className="nav-icon" />
        </button>
      </div>
    </div>
  );
};

export default Step4AssignLeaders;
