import React from 'react';
import { useDroppable } from '@dnd-kit/core';
import { Calendar, Inbox, PlayCircle, Eye, CheckCircle2 } from 'lucide-react';
import InternalTaskCard from './InternalTaskCard';
import { sameId, getUserId, isUserTaskAssignee } from '../../../services/internalTasksService';

const STAGE_ICONS = {
  BACKLOG: Inbox,
  IN_PROGRESS: PlayCircle,
  INTERNAL_REVIEW: Eye,
  READY_FOR_SUPERVISOR: CheckCircle2,
};

const KanbanColumn = ({
  stageConfig,
  tasks = [],
  onEditTask,
  onDeleteTask,
  onMoveToNextStage,
  onViewDetails,
  isReadOnly,
  authContext,
  user,
}) => {
  const { setNodeRef, isOver } = useDroppable({
    id: stageConfig.id,
    data: { stageId: stageConfig.id },
  });

  const currentUserId = getUserId(user);
  const isStudentMember = authContext?.isStudentMember && !authContext?.isTeamLeader;
  const StageIcon = STAGE_ICONS[stageConfig.id] || Calendar;

  return (
    <div
      ref={setNodeRef}
      className={`admin-tasks-week-card it-kanban-col-${stageConfig.id.toLowerCase()} ${
        isOver ? 'it-week-card-drop-active' : ''
      }`}
    >
      {/* Column Header with Gradient & Themed Icon */}
      <div className="admin-tasks-week-header">
        <h3 className="admin-tasks-week-title">
          {StageIcon && <StageIcon size={18} className="opacity-90 flex-shrink-0" />}
          <span>{stageConfig.title}</span>
          {tasks.length > 0 && (
            <span className="tasks-count-badge">
              {tasks.length} {tasks.length === 1 ? 'task' : 'tasks'}
            </span>
          )}
        </h3>
        <div className="admin-tasks-week-dates">{stageConfig.description}</div>
      </div>

      {/* Column Tasks Body (Identical to Task Management tab) */}
      <div
        className={`admin-tasks-week-tasks ${
          tasks.length > 3 ? 'admin-tasks-week-tasks-scrollable' : ''
        }`}
      >
        {tasks.length === 0 ? (
          <div className="admin-tasks-no-tasks-week">
            <Calendar size={24} />
            <span>No tasks in this stage</span>
          </div>
        ) : (
          tasks.map((task) => {
            const isAssignedToUser = isUserTaskAssignee(task.assignedToUserId, currentUserId, user);
            const disabledDrag = isReadOnly || (isStudentMember && !isAssignedToUser);

            return (
              <InternalTaskCard
                key={task.id}
                task={task}
                onEditTask={onEditTask}
                onDeleteTask={onDeleteTask}
                onMoveToNextStage={onMoveToNextStage}
                onViewDetails={onViewDetails}
                disabledDrag={disabledDrag}
                isAssignedToUser={isAssignedToUser}
                isTeamLeader={authContext?.isTeamLeader}
                isSupervisor={authContext?.isSupervisor}
              />
            );
          })
        )}
      </div>
    </div>
  );
};

export default KanbanColumn;
