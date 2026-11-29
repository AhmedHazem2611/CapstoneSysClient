import React from 'react';
import {
  Search,
  User,
  Filter,
  Calendar,
  ArrowUpDown,
  X,
} from 'lucide-react';
import { REVIEW_STATUSES } from '../../../services/internalTasksService';

const BoardToolbar = ({
  searchQuery,
  onSearchChange,
  assigneeFilter,
  onAssigneeFilterChange,
  reviewStatusFilter,
  onReviewStatusFilterChange,
  deadlineFilter,
  onDeadlineFilterChange,
  sortBy,
  onSortByChange,
  members = [],
  currentUserId,
  onClearFilters,
  totalTasksCount,
  filteredTasksCount,
}) => {
  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    assigneeFilter !== 'all' ||
    reviewStatusFilter !== 'all' ||
    deadlineFilter !== 'all' ||
    sortBy !== 'internal_asc';

  return (
    <div className="it-toolbar">
      <div className="it-toolbar__left">
        {/* Search Input */}
        <div className="it-toolbar__search">
          <Search size={15} className="it-toolbar__search-icon" />
          <input
            type="text"
            placeholder="Search tasks by title, ID, or keyword..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            aria-label="Search internal tasks"
          />
          {searchQuery && (
            <button
              type="button"
              className="it-toolbar__clear-search"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
            >
              <X size={13} />
            </button>
          )}
        </div>

        {/* Filter by Assignee */}
        <div className="it-toolbar__select-wrap">
          <User size={14} className="it-toolbar__select-icon" />
          <select
            value={assigneeFilter}
            onChange={(e) => onAssigneeFilterChange(e.target.value)}
            className="it-toolbar__select"
            aria-label="Filter by assignee"
          >
            <option value="all">All Assignees</option>
            {currentUserId && <option value="mine">Assigned to Me</option>}
            {members.map((m) => (
              <option key={m.id} value={String(m.id)}>
                {m.fullName} {m.isLeader ? '(Leader)' : ''}
              </option>
            ))}
          </select>
        </div>

        {/* Filter by Review Status */}
        <div className="it-toolbar__select-wrap">
          <Filter size={14} className="it-toolbar__select-icon" />
          <select
            value={reviewStatusFilter}
            onChange={(e) => onReviewStatusFilterChange(e.target.value)}
            className="it-toolbar__select"
            aria-label="Filter by review status"
          >
            <option value="all">All Review States</option>
            <option value={REVIEW_STATUSES.NEEDS_LEADER_SIGNOFF}>
              Needs Leader Signoff
            </option>
            <option value={REVIEW_STATUSES.REVISION_REQUESTED}>
              Revision Requested
            </option>
            <option value={REVIEW_STATUSES.LEADER_APPROVED}>
              Leader Approved
            </option>
            <option value={REVIEW_STATUSES.PENDING_SUPERVISOR_APPROVAL}>
              Pending Supervisor Approval
            </option>
            <option value={REVIEW_STATUSES.SUPERVISOR_APPROVED}>
              Supervisor Approved
            </option>
            <option value={REVIEW_STATUSES.NOT_SUBMITTED}>
              Not Submitted Yet
            </option>
          </select>
        </div>

        {/* Filter by Deadline State */}
        <div className="it-toolbar__select-wrap">
          <Calendar size={14} className="it-toolbar__select-icon" />
          <select
            value={deadlineFilter}
            onChange={(e) => onDeadlineFilterChange(e.target.value)}
            className="it-toolbar__select"
            aria-label="Filter by deadline urgency"
          >
            <option value="all">All Deadlines</option>
            <option value="overdue">Overdue Internal Deadline</option>
            <option value="approaching">Approaching (≤ 4 Days)</option>
            <option value="upcoming">Upcoming (&gt; 4 Days)</option>
          </select>
        </div>
      </div>

      <div className="it-toolbar__right">
        {/* Sort By */}
        <div className="it-toolbar__select-wrap">
          <ArrowUpDown size={14} className="it-toolbar__select-icon" />
          <select
            value={sortBy}
            onChange={(e) => onSortByChange(e.target.value)}
            className="it-toolbar__select"
            aria-label="Sort tasks"
          >
            <option value="internal_asc">Sort: Internal Deadline (Earliest)</option>
            <option value="internal_desc">Sort: Internal Deadline (Latest)</option>
            <option value="milestone_asc">Sort: Milestone Deadline</option>
            <option value="priority_desc">Sort: Priority (High → Low)</option>
            <option value="updated_desc">Sort: Recently Updated</option>
          </select>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            className="it-toolbar__reset-btn"
            onClick={onClearFilters}
            title="Clear all active filters"
          >
            <X size={13} />
            <span>Clear ({filteredTasksCount}/{totalTasksCount})</span>
          </button>
        )}
      </div>
    </div>
  );
};

export default BoardToolbar;

