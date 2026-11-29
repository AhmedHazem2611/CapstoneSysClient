import { Plus, Edit, Trash2, Calendar, BookOpen, Loader2, X, ChevronDown } from "lucide-react"
import ConfirmationDialog from "../ConfirmationDialog/ConfirmationDialog"
import { format, parseISO } from "date-fns"
import { isEngineer, isReviewer, isSuperAdmin, isBoard, isCapstoneLead } from "../../utils/roleUtils"
import { getTaskAssignmentType } from "../../utils/taskFiltering"
import { useAdminTasks } from "./useAdminTasks"
import "./AdminTasksPage.css"

const AdminTasksPage = ({ currentUserId = null, user = null, setCurrentPage, setSelectedTask }) => {
  const {
    grades,
    weeks,
    assignedClasses,
    capstoneLeads,
    loading,
    submitting,
    expandedWeekId,
    setExpandedWeekId,
    showAddForm,
    setShowAddForm,
    editingTask,
    showDeleteConfirm,
    selectedGradeFilter,
    setSelectedGradeFilter,
    selectedStatusFilter,
    setSelectedStatusFilter,
    formData,
    selectedGrades,
    TASK_NAME_MAX_LENGTH,
    TASK_DESCRIPTION_MAX_LENGTH,
    CURRENT_USER_ID,
    handleInputChange,
    getAvailableGrades,
    handleGradeMultiSelect,
    handleSelectAllGrades,
    resetForm,
    getClassesForGrade,
    getTeamsForClass,
    getFilteredTasks,
    handleSubmit,
    handleDelete,
    confirmDelete,
    cancelDelete,
    formatDate,
    getGradeName,
    getTaskDeadline,
    handleEdit,
  } = useAdminTasks({ currentUserId, user })

  return (
    <div className="admin-tasks-page">
      <div className="admin-tasks-header">
        <div className="admin-tasks-header-content">
          <h1 className="admin-tasks-title">Task Management</h1>
          <p className="admin-tasks-subtitle">
            {isEngineer(user) || isReviewer(user)
              ? "Create and manage tasks for your assigned classes Grades"
              : isSuperAdmin(user) || isBoard(user) || isCapstoneLead(user)
              ? "Create and manage tasks for all grades. Use the filter above to view specific grades."
              : "Create and manage tasks for all grades"}
          </p>
        </div>
        <div className="admin-tasks-header-buttons">
          {(isSuperAdmin(user) || isBoard(user) || isCapstoneLead(user)) && (
            <div className="admin-tasks-grade-filter">
              <label className="admin-tasks-filter-label">Filter by Grade:</label>
              <select
                className="admin-tasks-filter-select"
                value={selectedGradeFilter}
                onChange={(e) => setSelectedGradeFilter(e.target.value)}
              >
                <option value="">All Grades</option>
                {grades.map((grade) => (
                  <option key={grade.id} value={grade.id}>
                    {grade.gradeName}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="admin-tasks-grade-filter">
            <label className="admin-tasks-filter-label">Filter by Status:</label>
            <select className="admin-tasks-filter-select" value={selectedStatusFilter} onChange={(e) => setSelectedStatusFilter(e.target.value)}>
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="submitted">Submitted</option>
              <option value="completed">Completed</option>
              <option value="rejected">Rejected</option>
              <option value="resubmitted">Resubmitted</option>
              <option value="resubmitted-late">Resubmitted Late</option>
            </select>
          </div>

          {!isBoard(user) && (
            <button
              className="admin-tasks-add-task-button"
              onClick={() => {
                resetForm(true)
                setShowAddForm(true)
              }}
            >
              <Plus size={20} />
              Add New Task
            </button>
          )}
        </div>
      </div>

      {showAddForm && !isBoard(user) && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <h2 className="text-xl font-semibold text-gray-800">
                {editingTask ? "Edit Task" : "Create New Task"}
              </h2>
              <button
                onClick={() => {
                  setShowAddForm(false)
                  resetForm()
                }}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Task Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="taskName"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                  placeholder="Enter task name"
                  value={formData.taskName}
                  onChange={handleInputChange}
                  required
                  disabled={submitting}
                  maxLength={TASK_NAME_MAX_LENGTH}
                />
                <p className="text-xs text-gray-500 mt-1">
                  {formData.taskName.length}/{TASK_NAME_MAX_LENGTH} characters
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Task Description <span className="text-red-500">*</span>
                </label>
                <textarea
                  name="taskDescription"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                  placeholder="Enter task description"
                  rows={4}
                  value={formData.taskDescription}
                  onChange={handleInputChange}
                  required
                  disabled={submitting}
                  maxLength={TASK_DESCRIPTION_MAX_LENGTH}
                />
                <p className="text-xs text-gray-500 mt-1">
                  {formData.taskDescription.length}/{TASK_DESCRIPTION_MAX_LENGTH} characters
                </p>
              </div>

              {isEngineer(user) || isReviewer(user) ? (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
                  <div className="text-sm text-blue-800">
                    <p className="font-medium">Your Assigned Class:</p>
                    <p className="mt-1">
                      {assignedClasses.length > 0
                        ? `${assignedClasses[0].className} (${assignedClasses[0].gradeName})`
                        : "No class assigned"}
                    </p>
                  </div>
                  <div className="mt-4">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Team{" "}
                      <span className="text-gray-400 text-xs">
                        (Optional - leave empty for all teams in your class)
                      </span>
                    </label>
                    <select
                      name="teamId"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                      value={formData.teamId}
                      onChange={handleInputChange}
                      disabled={submitting}
                    >
                      <option value="">All Teams in My Class</option>
                      {getTeamsForClass(formData.classId).map((team) => (
                        <option key={team.id} value={team.id}>
                          {team.teamName}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : (
                <>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Grade <span className="text-red-500">*</span>
                      {editingTask && (
                        <span className="text-gray-400 font-normal ml-2">
                          (Select grade for editing)
                        </span>
                      )}
                      {!editingTask && (
                        <span className="text-gray-400 font-normal ml-2">
                          (Select one or more grades)
                        </span>
                      )}
                    </label>

                    {editingTask ? (
                      <select
                        name="gradeId"
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                        value={formData.gradeId}
                        onChange={handleInputChange}
                        required
                        disabled={submitting}
                      >
                        <option value="">Select a grade</option>
                        {getAvailableGrades().map((grade) => (
                          <option key={grade.id} value={grade.id}>
                            {grade.gradeName}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div>
                        <div className="flex items-center gap-2 mb-3">
                          <button
                            type="button"
                            onClick={handleSelectAllGrades}
                            className="px-3 py-1 text-xs bg-gray-100 hover:bg-gray-200 border border-gray-300 rounded-md transition-colors"
                          >
                            {selectedGrades.length === getAvailableGrades().length
                              ? "Deselect All"
                              : "Select All"}
                          </button>
                          {selectedGrades.length > 0 && (
                            <span className="text-xs text-green-600">
                              {selectedGrades.length} selected
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-2 max-h-32 overflow-y-auto border border-gray-200 rounded-lg p-2">
                          {getAvailableGrades().map((grade) => (
                            <label
                              key={grade.id}
                              className={`flex items-center gap-2 p-2 rounded-md cursor-pointer transition-colors ${
                                selectedGrades.includes(grade.id)
                                  ? "bg-blue-50 border border-blue-300"
                                  : "bg-white hover:bg-gray-50 border border-gray-200"
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={selectedGrades.includes(grade.id)}
                                onChange={() => handleGradeMultiSelect(grade.id)}
                                disabled={submitting}
                                className="w-4 h-4 text-blue-600"
                              />
                              <span className="text-sm text-gray-700">{grade.gradeName}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    )}
                    {!editingTask &&
                      (isEngineer(user) || isReviewer(user)) &&
                      getAvailableGrades().length === 0 && (
                        <p className="text-xs text-red-500 mt-1">
                          No grades available. You need to be assigned to classes first.
                        </p>
                      )}
                  </div>

                  {!(isEngineer(user) || isReviewer(user)) && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Class{" "}
                        {selectedGrades.length > 1 && (
                          <span className="text-orange-500 text-xs">
                            (Disabled - select single grade first)
                          </span>
                        )}
                      </label>
                      <select
                        name="classId"
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                        value={formData.classId}
                        onChange={handleInputChange}
                        disabled={submitting || selectedGrades.length > 1}
                      >
                        <option value="">Select a class (optional)</option>
                        {(selectedGrades.length === 1
                          ? getClassesForGrade(selectedGrades[0])
                          : formData.gradeId
                          ? getClassesForGrade(formData.gradeId)
                          : []
                        ).map((cls) => (
                          <option key={cls.id} value={cls.id}>
                            {cls.className}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {!(isEngineer(user) || isReviewer(user)) && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Team <span className="text-gray-400 text-xs">(Optional)</span>
                      </label>
                      <select
                        name="teamId"
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                        value={formData.teamId}
                        onChange={handleInputChange}
                        disabled={submitting || selectedGrades.length > 1 || !formData.classId}
                      >
                        <option value="">Select a team (optional)</option>
                        {(formData.classId ? getTeamsForClass(formData.classId) : []).map(
                          (team) => (
                            <option key={team.id} value={team.id}>
                              {team.teamName}
                            </option>
                          )
                        )}
                      </select>
                      {!formData.classId && selectedGrades.length <= 1 && (
                        <p className="text-xs text-gray-500 mt-1">
                          Select a class first to see available teams
                        </p>
                      )}
                    </div>
                  )}
                </>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Week <span className="text-red-500">*</span>
                </label>
                <select
                  name="weekId"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                  value={formData.weekId}
                  onChange={handleInputChange}
                  required
                  disabled={submitting}
                >
                  <option value="">Select a week</option>
                  {weeks.map((week) => (
                    <option key={week.id} value={week.id}>
                      {week.weekTitle || `Week ${week.weekNumber}`}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Deadline <span className="text-red-500">*</span>
                </label>
                <input
                  type="datetime-local"
                  name="taskDeadline"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                  value={formData.taskDeadline}
                  onChange={handleInputChange}
                  required
                  disabled={submitting}
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddForm(false)
                    resetForm()
                  }}
                  className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors flex items-center gap-2"
                  disabled={submitting || (editingTask && selectedGrades.length > 1)}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {editingTask ? "Updating..." : "Creating..."}
                    </>
                  ) : editingTask ? (
                    "Update Task"
                  ) : (
                    "Create Task"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="admin-tasks-calendar-content">
        {loading ? (
          <div className="admin-tasks-loading-container">
            <Loader2 size={32} className="admin-tasks-animate-spin" />
            <p>Loading tasks...</p>
          </div>
        ) : getFilteredTasks().length === 0 ? (
          <div className="admin-tasks-no-tasks">
            <BookOpen size={48} className="admin-tasks-no-tasks-icon" />
            {isEngineer(user) || isReviewer(user) ? (
              <div>
                <p>No tasks found for your assigned classes.</p>
                <p>Create your first task above!</p>
              </div>
            ) : (
              <p>No tasks found. Create your first task above!</p>
            )}
          </div>
        ) : (
          <div className="admin-tasks-calendar mobile-week-calendar">
            <div className="admin-tasks-calendar-header">
              <h2>Task Calendar - Weekly View</h2>
              <div className="admin-tasks-current-week"></div>
            </div>

            <div className="admin-tasks-weeks-grid">
              {weeks.map((week) => {
                const weekTasks = getFilteredTasks().filter((t) => t.weekId === week.id)

                const now = new Date()
                const startDate = parseISO(week.startDate)
                const endDate = parseISO(week.endDate)
                const isCurrent = now >= startDate && now <= endDate

                return (
                  <div
                    key={week.id}
                    className={`admin-tasks-week-card ${isCurrent ? "current-week" : ""} ${
                      expandedWeekId === week.id ? "mobile-week-expanded" : ""
                    }`}
                  >
                    <div
                      className="admin-tasks-week-header"
                      role="button"
                      tabIndex={0}
                      aria-expanded={expandedWeekId === week.id}
                      onClick={() =>
                        setExpandedWeekId((current) => (current === week.id ? null : week.id))
                      }
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault()
                          setExpandedWeekId((current) => (current === week.id ? null : week.id))
                        }
                      }}
                    >
                      <h3 className="admin-tasks-week-title">
                        {week.weekTitle}
                        {isCurrent && (
                          <span
                            className="current-badge"
                            style={{
                              marginLeft: "8px",
                              fontSize: "12px",
                              padding: "2px 8px",
                              backgroundColor: "#3b82f6",
                              color: "white",
                              borderRadius: "4px",
                            }}
                          >
                            Current
                          </span>
                        )}
                        {weekTasks.length > 3 && (
                          <span className="tasks-count-badge">{weekTasks.length} tasks</span>
                        )}
                      </h3>
                      <div className="admin-tasks-week-dates">
                        {format(parseISO(week.startDate), "MMM dd")} -{" "}
                        {format(parseISO(week.endDate), "MMM dd, yyyy")}
                      </div>
                      <div className="mobile-week-summary">
                        <span>
                          {weekTasks.length} task{weekTasks.length === 1 ? "" : "s"}
                        </span>
                        <ChevronDown size={16} aria-hidden="true" />
                      </div>
                    </div>

                    <div
                      className={`admin-tasks-week-tasks ${
                        weekTasks.length > 3 ? "admin-tasks-week-tasks-scrollable" : ""
                      }`}
                    >
                      {weekTasks.length === 0 ? (
                        <div className="admin-tasks-no-tasks-week">
                          <Calendar size={24} />
                          <span>No tasks this week</span>
                        </div>
                      ) : (
                        weekTasks.map((task) => (
                          <div
                            key={task.id}
                            className={`admin-tasks-week-task-item ${
                              task.assignedToId === CURRENT_USER_ID ? "assigned-to-me" : ""
                            }`}
                            style={
                              task.assignedToId === CURRENT_USER_ID
                                ? { border: "2px solid #8b5cf6", backgroundColor: "#ffffff" }
                                : {}
                            }
                          >
                            <div className="admin-tasks-week-task-content">
                              <div className="admin-tasks-week-task-info">
                                <div className="admin-tasks-week-task-header">
                                  <h4 className="admin-tasks-week-task-title">
                                    {task.taskName}
                                    {task.assignedToId === CURRENT_USER_ID && (
                                      <span
                                        style={{
                                          fontSize: "0.7rem",
                                          backgroundColor: "#8b5cf6",
                                          color: "white",
                                          padding: "2px 6px",
                                          borderRadius: "4px",
                                          marginLeft: "8px",
                                          verticalAlign: "middle",
                                        }}
                                      >
                                        Assigned to You
                                      </span>
                                    )}
                                  </h4>
                                  <span className="admin-tasks-week-task-level">
                                    {getTaskAssignmentType(task)}
                                  </span>
                                </div>

                                <p className="admin-tasks-week-task-description">
                                  {task.taskDescription.length > 100
                                    ? `${task.taskDescription.substring(0, 100)}...`
                                    : task.taskDescription}
                                </p>

                                <div className="admin-tasks-week-task-meta">
                                  <div className="admin-tasks-week-task-grade">
                                    <BookOpen size={14} />
                                    {task.assignedToId ? (
                                      <span>
                                        {(() => {
                                          const lead = capstoneLeads.find(
                                            (l) => l.id === task.assignedToId
                                          )
                                          return lead
                                            ? `Lead: ${lead.fullNameEn.split(" ")[0]}`
                                            : "Assigned to Lead"
                                        })()}
                                      </span>
                                    ) : (
                                      <span>{getGradeName(task.gradeId)}</span>
                                    )}
                                  </div>
                                  <div className="admin-tasks-week-task-deadline">
                                    <Calendar size={14} />
                                    <span>{formatDate(getTaskDeadline(task))}</span>
                                  </div>
                                </div>
                              </div>

                              <div className="admin-tasks-week-task-actions">
                                {task.assignedToId === CURRENT_USER_ID ? (
                                  <button
                                    onClick={() => {
                                      if (setSelectedTask && setCurrentPage) {
                                        setSelectedTask(task)
                                        setCurrentPage("task-details")
                                      }
                                    }}
                                    className="admin-tasks-action-btn edit-btn"
                                    title="View Details"
                                    style={{
                                      padding: "4px 8px",
                                      backgroundColor: "#8b5cf6",
                                      color: "white",
                                      border: "none",
                                      borderRadius: "4px",
                                      cursor: "pointer",
                                      display: "flex",
                                      alignItems: "center",
                                      gap: "4px",
                                      flex: 1,
                                      justifyContent: "center",
                                    }}
                                  >
                                    <BookOpen size={16} />
                                    <span>Details</span>
                                  </button>
                                ) : (
                                  <>
                                    <button
                                      onClick={() => handleEdit(task)}
                                      className="admin-tasks-task-action-btn admin-tasks-edit-btn"
                                      title="Edit Task"
                                    >
                                      <Edit size={16} />
                                      <span>Edit</span>
                                    </button>
                                    <button
                                      onClick={() => handleDelete(task.id)}
                                      className="admin-tasks-task-action-btn admin-tasks-delete-btn"
                                      title="Delete Task"
                                    >
                                      <Trash2 size={16} />
                                      <span>Delete</span>
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>

      <ConfirmationDialog
        isOpen={showDeleteConfirm}
        title="Delete Task"
        message="Are you sure you want to delete this task? This will also delete all associated task submissions."
        onConfirm={confirmDelete}
        onCancel={cancelDelete}
        confirmText="Delete"
        cancelText="Cancel"
        type="danger"
      />
    </div>
  )
}

export default AdminTasksPage
