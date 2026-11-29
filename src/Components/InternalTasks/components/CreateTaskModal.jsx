import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { WORKFLOW_STAGE_LIST } from '../../../services/internalTasksService';

const toDateTimeLocalVal = (isoString) => {
  if (!isoString) return '2026-11-06T23:59';
  try {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return '2026-11-06T23:59';
    return d.toISOString().slice(0, 16);
  } catch {
    return '2026-11-06T23:59';
  }
};

const CreateTaskModal = ({
  isOpen,
  onClose,
  team,
  editingTask = null,
  onCreateTask,
  onUpdateTask,
  onMoveStage,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assignedToUserId, setAssignedToUserId] = useState('');
  const [internalDeadline, setInternalDeadline] = useState('2026-11-06T23:59');
  const [submissionLink, setSubmissionLink] = useState('');
  const [stage, setStage] = useState(WORKFLOW_STAGE_LIST[0].id);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!isOpen) return;
    if (editingTask) {
      setTitle(editingTask.title || '');
      setDescription(editingTask.description || '');
      setAssignedToUserId(String(editingTask.assignedToUserId || ''));
      setInternalDeadline(toDateTimeLocalVal(editingTask.internalDeadline));
      setSubmissionLink(editingTask.submissionLink || '');
      setStage(editingTask.stage || WORKFLOW_STAGE_LIST[0].id);
      setErrors({});
    } else {
      setTitle('');
      setDescription('');
      setAssignedToUserId(
        team?.members?.[0] ? String(team.members[0].id) : ''
      );
      setInternalDeadline('2026-11-06T23:59');
      setSubmissionLink('');
      setStage(WORKFLOW_STAGE_LIST[0].id);
      setErrors({});
    }
  }, [isOpen, editingTask, team]);

  if (!isOpen) return null;

  const validate = () => {
    const nextErrors = {};
    if (!title.trim()) {
      nextErrors.title = 'Task title is required.';
    }
    if (!description.trim()) {
      nextErrors.description = 'Task description is required.';
    }
    if (!assignedToUserId) {
      nextErrors.assignedToUserId = 'Please select an assigned team member.';
    }
    if (!internalDeadline) {
      nextErrors.internalDeadline = 'Internal deadline is required.';
    }
    if (editingTask && submissionLink.trim()) {
      try {
        new URL(submissionLink.trim());
      } catch {
        nextErrors.submissionLink =
          'Please enter a valid URL starting with http:// or https://';
      }
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;

    const internalIso = new Date(internalDeadline).toISOString();

    if (editingTask) {
      onUpdateTask(editingTask.id, {
        title: title.trim(),
        description: description.trim(),
        assignedToUserId: Number(assignedToUserId) || assignedToUserId,
        internalDeadline: internalIso,
        submissionLink: submissionLink.trim(),
      });
      if (onMoveStage && stage && stage !== editingTask.stage) {
        onMoveStage(editingTask.id, stage);
      }
    } else {
      onCreateTask({
        title: title.trim(),
        description: description.trim(),
        assignedToUserId: Number(assignedToUserId) || assignedToUserId,
        internalDeadline: internalIso,
      });
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-800">
            {editingTask ? 'Edit Internal Task' : 'Create New Internal Task'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5" noValidate>
          {/* 1. Title */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Task Title <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
              placeholder="Enter internal task title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            {errors.title && (
              <p className="text-xs text-red-500 mt-1">{errors.title}</p>
            )}
          </div>

          {/* 2. Description */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Task Description <span className="text-red-500">*</span>
            </label>
            <textarea
              rows={3}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
              placeholder="Enter task description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            {errors.description && (
              <p className="text-xs text-red-500 mt-1">{errors.description}</p>
            )}
          </div>

          {/* 3. Assigned Team Member */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Assigned Team Member <span className="text-red-500">*</span>
            </label>
            <select
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
              value={assignedToUserId}
              onChange={(e) => setAssignedToUserId(e.target.value)}
            >
              <option value="">Select a team member</option>
              {(team?.members || []).map((member) => (
                <option key={member.id} value={String(member.id)}>
                  {member.fullName}
                </option>
              ))}
            </select>
            {errors.assignedToUserId && (
              <p className="text-xs text-red-500 mt-1">
                {errors.assignedToUserId}
              </p>
            )}
          </div>

          {/* 4. Internal Deadline */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Internal Deadline <span className="text-red-500">*</span>
            </label>
            <input
              type="datetime-local"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
              value={internalDeadline}
              onChange={(e) => setInternalDeadline(e.target.value)}
            />
            {errors.internalDeadline && (
              <p className="text-xs text-red-500 mt-1">
                {errors.internalDeadline}
              </p>
            )}
          </div>

          {/* 5. Optional Link edit when editing existing task */}
          {editingTask && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Task Submission Link{' '}
                <span className="text-gray-400 font-normal text-xs">
                  (Links only — no file uploads)
                </span>
              </label>
              <input
                type="url"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                placeholder="https://github.com/... or https://drive.google.com/..."
                value={submissionLink}
                onChange={(e) => setSubmissionLink(e.target.value)}
              />
              {errors.submissionLink && (
                <p className="text-xs text-red-500 mt-1">
                  {errors.submissionLink}
                </p>
              )}
            </div>
          )}

          {editingTask && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Kanban Stage
              </label>
              <select
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                value={stage}
                onChange={(e) => setStage(e.target.value)}
              >
                {WORKFLOW_STAGE_LIST.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
            >
              {editingTask ? 'Update Task' : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateTaskModal;
