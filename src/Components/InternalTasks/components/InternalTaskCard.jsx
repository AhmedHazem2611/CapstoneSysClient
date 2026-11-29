import React from 'react';
import { useDraggable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { Calendar, User, Link2, Edit, Trash2, UserCheck, FileText } from 'lucide-react';
import { format } from 'date-fns';
import { WORKFLOW_STAGES } from '../../../services/internalTasksService';

const formatTaskDeadline = (dateString) => {
  if (!dateString) return 'No deadline';
  try {
    return format(new Date(dateString), 'MMM dd, yyyy, h:mm a');
  } catch {
    return dateString;
  }
};

const InternalTaskCard = ({
  task,
  onEditTask,
  onDeleteTask,
  onMoveToNextStage,
  onViewDetails,
  isOverlay = false,
  disabledDrag = false,
  isAssignedToUser = false,
  isTeamLeader = false,
  isSupervisor = false,
}) => {
  const { attributes, listeners, setNodeRef, isDragging } =
    useDraggable({
      id: task.id,
      data: { task },
      disabled: isOverlay || disabledDrag,
    });

  // When using DragOverlay, do NOT translate the original card.
  // Instead, the original card stays in place as a clean placeholder slot.
  const style = isDragging
    ? {
        opacity: 0.35,
      }
    : undefined;

  const canAdvanceStage = Boolean(
    onMoveToNextStage &&
      ((task.stage === WORKFLOW_STAGES.BACKLOG && (isAssignedToUser || isTeamLeader || isSupervisor)) ||
        (task.stage === WORKFLOW_STAGES.IN_PROGRESS && (isAssignedToUser || isTeamLeader || isSupervisor)) ||
        (task.stage === WORKFLOW_STAGES.INTERNAL_REVIEW && (isTeamLeader || isSupervisor)))
  );

  const hasManagementActions = Boolean(onEditTask || onDeleteTask);

  return (
    <div
      ref={isOverlay ? undefined : setNodeRef}
      style={{
        ...style,
        cursor: isOverlay ? 'grabbing' : (disabledDrag ? 'default' : 'grab'),
        pointerEvents: isOverlay ? 'none' : 'auto',
      }}
      {...(isOverlay ? {} : attributes)}
      {...(isOverlay || disabledDrag ? {} : listeners)}
      className={`admin-tasks-week-task-item it-simple-task-card ${
        isOverlay
          ? 'it-task-card-overlay'
          : isDragging
            ? 'it-task-card-placeholder'
            : isAssignedToUser
              ? 'it-task-card-assigned-to-me'
              : 'it-task-card-other-member'
      } ${
        disabledDrag ? 'it-card-drag-disabled cursor-default' : 'cursor-grab'
      }`}
    >
      <div className="admin-tasks-week-task-content">
        <div className="admin-tasks-week-task-info">
          {/* 1. Title & "Your Task" Badge */}
          <div className="admin-tasks-week-task-header">
            <h4 className="admin-tasks-week-task-title">{task.title}</h4>
            {isAssignedToUser && (
              <span
                className="it-assigned-to-me-badge"
                title="This task is assigned to you"
              >
                <UserCheck size={12} />
                <span>Your Task</span>
              </span>
            )}
          </div>

          {/* 2. Description */}
          <p className="admin-tasks-week-task-description">
            {task.description && task.description.length > 110
              ? `${task.description.substring(0, 110)}...`
              : task.description}
          </p>

          {/* 3. Assigned Team Member & Internal Deadline */}
          <div className="admin-tasks-week-task-meta">
            <div
              className={`admin-tasks-week-task-grade ${
                isAssignedToUser ? 'it-assignee-highlight' : ''
              }`}
            >
              <User
                size={14}
                className={isAssignedToUser ? 'text-blue-600' : ''}
              />
              <span>
                {isAssignedToUser
                  ? `You (${task.assignedToName})`
                  : task.assignedToName}
              </span>
            </div>
            <div className="admin-tasks-week-task-deadline">
              <Calendar size={14} />
              <span>{formatTaskDeadline(task.internalDeadline)}</span>
            </div>
          </div>

          {/* 4. Task Link Submission */}
          <div
            className="it-task-link-row"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <Link2 size={14} className="it-task-link-icon" />
            {task.submissionLink ? (
              <a
                href={task.submissionLink}
                target="_blank"
                rel="noreferrer"
                className="it-task-link-anchor"
                onClick={(e) => e.stopPropagation()}
              >
                {task.submissionLink}
              </a>
            ) : (
              <span className="it-task-link-empty">No link submitted</span>
            )}
          </div>

          {/* 5. Leader Note / Changes Made (if present) */}
          {(task.feedback || task.leaderComment) && (
            <div
              className="mt-2 text-xs bg-amber-50 text-amber-900 border border-amber-200 rounded p-2"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <span className="font-semibold text-amber-800">Leader Note:</span>{' '}
              {task.feedback || task.leaderComment}
            </div>
          )}
        </div>

        {/* Actions (Details, Move to Next Stage, Edit, Delete) */}
        <div
          className="admin-tasks-week-task-actions it-card-actions-wrapper"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {/* Primary Row: Details and Stage Advancement */}
          {(onViewDetails || canAdvanceStage) && (
            <div className="it-card-actions-row it-card-actions-row-primary">
              {onViewDetails && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onViewDetails(task);
                  }}
                  className={`week-task-action admin-tasks-details-btn ${
                    !canAdvanceStage ? 'it-btn-full' : ''
                  }`}
                  title="View Task Details"
                >
                  <span>Details</span>
                </button>
              )}

              {/* Move to Next Stage Button (directly next to Details) */}
              {canAdvanceStage && (
                <>
                  {task.stage === WORKFLOW_STAGES.BACKLOG && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onMoveToNextStage(task);
                      }}
                      className="it-stage-advance-btn it-advance-in-progress"
                      title="Move to In Progress"
                    >
                      <span>In Progress &rarr;</span>
                    </button>
                  )}

                  {task.stage === WORKFLOW_STAGES.IN_PROGRESS && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onMoveToNextStage(task);
                      }}
                      className="it-stage-advance-btn it-advance-review"
                      title={
                        task.submissionLink
                          ? "Submit to Internal Review"
                          : "Submit deliverable in Details page before moving to Review"
                      }
                    >
                      <span>To Review &rarr;</span>
                    </button>
                  )}

                  {task.stage === WORKFLOW_STAGES.INTERNAL_REVIEW && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onMoveToNextStage(task);
                      }}
                      className="it-stage-advance-btn it-advance-ready"
                      title="Approve & Ready for submission"
                    >
                      <span>Approve &rarr;</span>
                    </button>
                  )}
                </>
              )}
            </div>
          )}

          {/* Secondary Row: Edit and Delete buttons */}
          {hasManagementActions && (
            <div className="it-card-actions-row it-card-actions-row-secondary">
              {onEditTask && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onEditTask(task);
                  }}
                  className={`admin-tasks-task-action-btn admin-tasks-edit-btn it-card-action-btn ${
                    !onDeleteTask ? 'it-btn-full' : ''
                  }`}
                  title="Edit Task"
                >
                  <Edit size={14} />
                  <span>Edit</span>
                </button>
              )}
              {onDeleteTask && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteTask(task.id);
                  }}
                  className={`admin-tasks-task-action-btn admin-tasks-delete-btn it-card-action-btn ${
                    !onEditTask ? 'it-btn-full' : ''
                  }`}
                  title="Delete Task"
                >
                  <Trash2 size={14} />
                  <span>Delete</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default InternalTaskCard;
