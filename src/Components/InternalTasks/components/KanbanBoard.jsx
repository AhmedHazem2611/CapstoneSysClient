import React, { useState } from 'react';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import KanbanColumn from './KanbanColumn';
import InternalTaskCard from './InternalTaskCard';
import { WORKFLOW_STAGE_LIST, sameId, getUserId, isUserTaskAssignee } from '../../../services/internalTasksService';

const KanbanBoard = ({
  tasks = [],
  onMoveTaskStage,
  onEditTask,
  onDeleteTask,
  onMoveToNextStage,
  onViewDetails,
  authContext,
  user,
}) => {
  const [activeTask, setActiveTask] = useState(null);
  const currentUserId = getUserId(user);
  const isStudentMember = authContext?.isStudentMember && !authContext?.isTeamLeader;

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 150, tolerance: 5 },
    })
  );

  const handleDragStart = (event) => {
    const draggedTask = event.active?.data?.current?.task;
    if (draggedTask) {
      if (isStudentMember && !isUserTaskAssignee(draggedTask.assignedToUserId, currentUserId, user)) {
        return;
      }
      setActiveTask(draggedTask);
    }
  };

  const handleDragEnd = (event) => {
    const { active, over } = event;
    setActiveTask(null);

    if (!active || !over) return;

    const draggedTask = active.data?.current?.task;
    const targetStageId = over.data?.current?.stageId || over.id;

    if (!draggedTask || !targetStageId) return;
    if (draggedTask.stage === targetStageId) return;

    if (isStudentMember && !isUserTaskAssignee(draggedTask.assignedToUserId, currentUserId, user)) {
      return;
    }

    onMoveTaskStage(draggedTask.id, targetStageId, draggedTask);
  };

  const handleDragCancel = () => {
    setActiveTask(null);
  };

  return (
    <DndContext
      sensors={sensors}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      <div className="admin-tasks-weeks-grid it-five-columns-row">
        {WORKFLOW_STAGE_LIST.map((stageConfig) => {
          const stageTasks = tasks.filter(
            (task) => task.stage === stageConfig.id
          );

          return (
            <KanbanColumn
              key={stageConfig.id}
              stageConfig={stageConfig}
              tasks={stageTasks}
              onEditTask={onEditTask}
              onDeleteTask={onDeleteTask}
              onMoveToNextStage={onMoveToNextStage}
              onViewDetails={onViewDetails}
              isReadOnly={authContext?.isReadOnly}
              authContext={authContext}
              user={user}
            />
          );
        })}
      </div>

      <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(0.18, 0.67, 0.6, 1.22)' }}>
        {activeTask ? (
          <InternalTaskCard
            task={activeTask}
            isOverlay
            isAssignedToUser={isUserTaskAssignee(activeTask.assignedToUserId, currentUserId, user)}
            onViewDetails={onViewDetails}
            onMoveToNextStage={onMoveToNextStage}
            onEditTask={onEditTask}
            onDeleteTask={onDeleteTask}
            isTeamLeader={authContext?.isTeamLeader}
            isSupervisor={authContext?.isSupervisor}
          />
        ) : null}
      </DragOverlay>
    </DndContext>
  );
};

export default KanbanBoard;
