import React, { useState, useEffect } from 'react';
import {
  DndContext, DragOverlay, PointerSensor, MouseSensor, TouchSensor,
  useSensor, useSensors, useDraggable, useDroppable,
} from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import {
  Users, Search, X, ArrowLeft, ArrowRight, AlertCircle, CheckCircle,
} from 'lucide-react';
import { isEngineer, isBoard } from '../../utils/roleUtils';
import { showSuccess, showError, showWarning } from '../../utils/toast';
import ConfirmationDialog from '../ConfirmationDialog/ConfirmationDialog';
import { axiosInstance } from '../../utils/authService';
import './StepPages.css';

/* ── EngineerChip ── draggable chip ─────────── */
function EngineerChip({ person, inCard, assignedTo, onRemove, overlay, sourceId }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: sourceId ?? `eng-${person.id}`,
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
        <Users size={13} />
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
    <div ref={setNodeRef} style={{ ...chipStyle, ...style }} {...listeners} {...attributes}>
      <Users size={12} style={{ opacity: 0.6 }} />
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

/* ── ClassCard ── droppable target ───────────── */
function ClassCard({ id, label, gradeName, people, onRemove }) {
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
            <span style={{
              fontSize: 12, fontWeight: 800,
              color: isOver ? '#fff' : '#1e293b',
            }}>{label}</span>
            {gradeName && (
              <span style={{
                marginLeft: 6, fontSize: 10,
                color: isOver ? '#bfdbfe' : '#94a3b8',
              }}>({gradeName})</span>
            )}
          </div>
        </div>
        <span style={{
          fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 999,
          background: isOver ? 'rgba(255,255,255,0.2)' : '#f1f5f9',
          color: isOver ? '#fff' : '#94a3b8',
        }}>{people.length}</span>
      </div>

      {/* Body */}
      <div style={{
        flex: 1, padding: 12, transition: 'all 0.15s',
        background: isOver ? 'rgba(239,246,255,0.6)' : '#fff',
      }}>
        {people.length > 0 ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {people.map((p) => (
              <EngineerChip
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
              {isOver ? 'Drop to assign' : 'Drop engineer here'}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Main Step Component ─────────────────────── */
const Step2AssignEngineers = ({ onNext, onPrev, currentStep, user }) => {
  if (isEngineer(user) && !isBoard(user)) {
    return (
      <div className="step-page">
        <div className="step-header">
          <div className="step-title">
            <Users className="step-title-icon" />
            <div>
              <h2>Access Denied</h2>
              <p>This page is only accessible to Super Administrators and Board members.</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const [engineers, setEngineers] = useState([]);
  const [classes, setClasses] = useState([]);
  const [assignments, setAssignments] = useState({}); // classId(str) -> engineerId(num)[]
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [activePerson, setActivePerson] = useState(null);
  const [confirmationDialog, setConfirmationDialog] = useState({
    isOpen: false, title: '', message: '', onConfirm: null, type: 'warning',
  });

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(MouseSensor,   { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor,   { activationConstraint: { delay: 150, tolerance: 8 } }),
  );

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [engineersRes, classesRes, assignmentsRes] = await Promise.all([
        axiosInstance.get('/Account/ByRoleName/Engineer'),
        axiosInstance.get('/Class'),
        axiosInstance.get('/Teams/Assignments'),
      ]);

      const norm = (r) => (Array.isArray(r.data) ? r.data : (r.data?.$values || []));

      const engineersData = norm(engineersRes).map((e) => ({
        id: e.id,
        name: e.fullNameEn || e.name || `Engineer ${e.id}`,
        email: e.email || '',
      }));

      const classesData = norm(classesRes).map((c) => ({
        id: String(c.id),
        className: c.className,
        gradeName: c.gradeName || '',
      }));

      // classId -> [engineerId, engineerId, ...]  (multiple engineers per class)
      const assignmentMap = {};
      norm(assignmentsRes).forEach((a) => {
        const cid = String(a.assignedClassId);
        const eid = Number(a.accountId);
        if (!assignmentMap[cid]) assignmentMap[cid] = [];
        if (!assignmentMap[cid].includes(eid)) assignmentMap[cid].push(eid);
      });

      setEngineers(engineersData);
      setClasses(classesData);
      setAssignments(assignmentMap);
    } catch (err) {
      console.error('Step2AssignEngineers - fetch error:', err);
      showError('Error loading data: ' + (err.response?.data?.error || err.message));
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

    const targetClassId = String(over.id);
    if (!/^\d+$/.test(targetClassId)) return;

    // Already on this exact class — no-op
    if ((assignments[targetClassId] || []).includes(person.id)) return;

    try {
      setLoading(true);
      await axiosInstance.post('/Account/AssignEngineerToClass', {
        AccountId: person.id,
        ClassId: parseInt(targetClassId),
      });

      setAssignments((prev) => {
        const next = { ...prev };
        next[targetClassId] = [...new Set([...(next[targetClassId] || []), person.id])];
        return next;
      });

      showSuccess(`${person.name} assigned to ${classLabelMap[targetClassId] || 'class'}! Existing class assignments were preserved.`);
    } catch (err) {
      showError('Error assigning engineer: ' + (err.response?.data?.error || err.message));
    } finally {
      setLoading(false);
    }
  };

  const handleRemove = (classId, engineerId) => {
    const eng = engineers.find((e) => e.id === engineerId);
    setConfirmationDialog({
      isOpen: true,
      title: 'Remove Assignment',
      message: `Remove ${eng?.name ?? 'this engineer'} from the class? This cannot be undone.`,
      onConfirm: () => confirmRemove(engineerId, classId),
      type: 'danger',
    });
  };
  const confirmRemove = async (engineerId, classId) => {
    try {
      await axiosInstance.delete(`/Account/RemoveAssignment/${engineerId}?classId=${classId}`);
      setAssignments((prev) => {
        const next = { ...prev };
        next[classId] = (next[classId] || []).filter((id) => id !== engineerId);
        if (next[classId].length === 0) delete next[classId];
        return next;
      });
      showSuccess('Assignment removed successfully!');
    } catch (err) {
      showError('Error removing assignment: ' + (err.response?.data?.error || err.message));
    } finally {
      setConfirmationDialog({ isOpen: false, title: '', message: '', onConfirm: null, type: 'warning' });
    }
  };

  // Flatten all assigned engineer IDs across all classes
  const assignedEngineers = new Set(Object.values(assignments).flat());
  const classLabelMap = Object.fromEntries(classes.map((c) => [c.id, c.className]));

  // For the amber badge: find all classes an engineer is assigned to
  const getAssignedClassLabels = (engineerId) =>
    Object.entries(assignments)
      .filter(([, ids]) => ids.includes(engineerId))
      .map(([cid]) => classLabelMap[cid])
      .filter(Boolean)
      .join(', ');

  const filteredEngineers = engineers.filter((e) =>
    e.name.toLowerCase().includes(search.toLowerCase()) ||
    e.email.toLowerCase().includes(search.toLowerCase())
  );
  const unassigned = filteredEngineers.filter((e) => !assignedEngineers.has(e.id));
  const assigned   = filteredEngineers.filter((e) =>  assignedEngineers.has(e.id));
  const isStepComplete = Object.keys(assignments).length > 0;

  return (
    <div className="step-page step2-assign-engineers">
      <div className="step-header">
        <div className="step-title">
          <Users className="step-title-icon" />
          <div>
            <h2>Assign Engineers to Classes</h2>
            <p>Drag an engineer chip onto a class card to assign them</p>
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

          {/* ── Engineer Roster Panel ── */}
          <div style={{
            background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12,
            padding: 20, boxShadow: '0 1px 4px rgba(0,0,0,0.05)',
          }}>
            {/* Search */}
            <div style={{ position: 'relative', marginBottom: 16 }}>
              <Search size={15} style={{
                position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8',
              }} />
              <input
                type="text"
                placeholder="Search engineers…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{
                  width: '100%', paddingLeft: 36, paddingRight: 16, paddingTop: 10, paddingBottom: 10,
                  fontSize: 14, borderRadius: 8, border: '1px solid #e2e8f0',
                  background: '#f8fafc', outline: 'none', boxSizing: 'border-box',
                }}
              />
            </div>

            {unassigned.length === 0 && assigned.length === 0 && (
              <p style={{ fontSize: 12, color: '#94a3b8', textAlign: 'center', padding: '16px 0' }}>
                No engineers found.
              </p>
            )}

            {/* Unassigned chips */}
            {unassigned.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {unassigned.map((e) => (
                  <EngineerChip key={e.id} person={e} sourceId={`search-${e.id}`} />
                ))}
              </div>
            )}

            {/* Assigned chips (amber) */}
            {assigned.length > 0 && (
              <div style={{ marginTop: 12, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {assigned.map((e) => (
                  <EngineerChip
                    key={e.id}
                    person={e}
                    assignedTo={getAssignedClassLabels(e.id)}
                    sourceId={`search-${e.id}`}
                  />
                ))}
              </div>
            )}
          </div>

          {/* ── Class Cards Grid ── */}
          {classes.length === 0 && !loading ? (
            <div className="no-assignments enhanced">
              <div className="no-assignments-icon"><Users className="empty-icon" /></div>
              <h4>No Classes Available</h4>
              <p>No classes have been created yet.</p>
            </div>
          ) : (
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
              gap: 16,
            }}>
              {classes.map((cls) => {
                // Multiple engineers per class
                const engineerIds = assignments[cls.id] || [];
                const engPeople = engineerIds
                  .map((eid) => engineers.find((e) => e.id === eid))
                  .filter(Boolean);
                return (
                  <ClassCard
                    key={cls.id}
                    id={cls.id}
                    label={cls.className}
                    gradeName={cls.gradeName}
                    people={engPeople}
                    onRemove={(engineerId) => handleRemove(cls.id, engineerId)}
                  />
                );
              })}
            </div>
          )}
        </div>

        <DragOverlay>
          {activePerson && <EngineerChip person={activePerson} overlay />}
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
            {assignedEngineers.size} engineer{assignedEngineers.size !== 1 ? 's' : ''} assigned across {Object.keys(assignments).length} class{Object.keys(assignments).length !== 1 ? 'es' : ''}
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
          Next Step <ArrowRight className="nav-icon" />
        </button>
      </div>

      <ConfirmationDialog
        isOpen={confirmationDialog.isOpen}
        title={confirmationDialog.title}
        message={confirmationDialog.message}
        onConfirm={confirmationDialog.onConfirm}
        onCancel={() => setConfirmationDialog({ isOpen: false, title: '', message: '', onConfirm: null, type: 'warning' })}
        confirmText="Remove"
        cancelText="Cancel"
        type={confirmationDialog.type}
      />
    </div>
  );
};

export default Step2AssignEngineers;
