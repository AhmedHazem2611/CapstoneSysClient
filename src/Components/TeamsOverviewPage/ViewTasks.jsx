import React from "react"
import {
  Search,
  Eye,
  X,
  Loader2,
  AlertTriangle,
  ArrowLeft,
} from "lucide-react"
import { isEngineer } from "../../utils/roleUtils"
import SubmissionLinkModal from "../SubmissionLinkModal/SubmissionLinkModal"
import TeamTasksTab from "../TeamProfilePage/TeamTasksTab"
import TeamReportsTab from "../TeamProfilePage/TeamReportsTab"
import { useViewTasks } from "./useViewTasks"
import "./ViewTasks.css"

const ViewTasks = ({
  teamIdFilter: initialTeamIdFilter = null,
  currentUserId = null,
  user = null,
  openTeamProfile = null,
}) => {
  const {
    searchTerm,
    setSearchTerm,
    grades,
    classes,
    loading,
    selectedTeam,
    selectedStudent,
    setSelectedStudent,
    reports,
    viewMode,
    confirmingReportId,
    submissionLinkModal,
    statusFilter,
    setStatusFilter,
    gradeFilter,
    setGradeFilter,
    classFilter,
    setClassFilter,
    sortBy,
    setSortBy,
    splitByReview,
    setSplitByReview,
    assignedClasses,
    getTeamStats,
    filteredTeams,
    teamTasks,
    handleMarkCompleted,
    handleRejectTask,
    handleTeamClick,
    handleBackToTeamInfo,
    handleBackToTeams,
    handleCloseSubmissionLinkModal,
    handleConfirmSingleReport,
  } = useViewTasks({ initialTeamIdFilter, currentUserId, user })

  const handleOpenDetails = (team) => {
    const orderedTeams = filteredTeams.map((t) => ({
      id: t.id,
      teamName: t.projectName || t.teamName || `Team ${t.id}`,
    }))
    if (openTeamProfile) {
      openTeamProfile(team.id, orderedTeams)
      return
    }
    handleTeamClick(team)
  }

  return (
    <div className="view-tasks">
      <div className="view-tasks-hero">
        <div className="view-tasks-hero-content">
          {viewMode !== "teams" && (
            <button
              className="back-btn"
              onClick={viewMode === "student-reports" ? handleBackToTeamInfo : handleBackToTeams}
            >
              <ArrowLeft size={16} /> {viewMode === "student-reports" ? "Back to Team Info" : "Back to Teams"}
            </button>
          )}
          <h1 className="view-tasks-hero-title">
            {viewMode === "tasks"
              ? "My Weekly Tasks"
              : viewMode === "team-info"
                ? "Team Reports"
                : viewMode === "student-reports"
                  ? `${selectedStudent?.fullName || "Student"} - Reports`
                  : "Teams Overview"}
          </h1>
          <p className="view-tasks-hero-subtitle">
            {selectedTeam
              ? `Team: ${selectedTeam.teamName || selectedTeam.projectName || "Team"}`
              : "All Teams"}
          </p>
        </div>
      </div>

      <div className="view-tasks-content">
        {viewMode === "teams" ? (() => {
          const isEngineerUser = isEngineer(user)
          const gradeOptions = grades.map((g) => g.gradeName)
          const classOptions = classes.map((c) => `${c.className}||${c.gradeName}`)

          return (
            <div className={`filters-row${isEngineerUser ? " filters-row-centered" : ""}`}>
              <div className="search-input-wrapper">
                <Search className="search-icon" size={18} />
                <input
                  type="text"
                  placeholder={isEngineerUser ? "Search teams..." : "Search teams, classes, or grades..."}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="search-input"
                />
                {searchTerm && (
                  <button
                    className="clear-search-btn"
                    onClick={() => setSearchTerm("")}
                    aria-label="Clear search"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
              {!isEngineerUser && (
                <>
                  <select value={gradeFilter} onChange={(e) => setGradeFilter(e.target.value)} className="filter-select">
                    <option value="">All Grades</option>
                    {gradeOptions.map((gName, idx) => (
                      <option key={`g-${idx}`} value={gName}>
                        {gName}
                      </option>
                    ))}
                  </select>
                  <select value={classFilter} onChange={(e) => setClassFilter(e.target.value)} className="filter-select">
                    <option value="">All Classes</option>
                    {classOptions.map((entry, idx) => {
                      const [cName, gName] = entry.split("||");
                      return (
                        <option key={`c-${idx}`} value={cName}>
                          {cName}{gName ? ` (${gName})` : ""}
                        </option>
                      );
                    })}
                  </select>
                </>
              )}
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="filter-select"
                aria-label="Sort teams"
              >
                <option value="default">Sort: Review Priority</option>
                <option value="missing-desc">Missing Tasks: High to Low</option>
                <option value="missing-asc">Missing Tasks: Low to High</option>
              </select>
              <button
                type="button"
                role="switch"
                aria-checked={splitByReview}
                className={`split-review-toggle${splitByReview ? " is-active" : ""}`}
                onClick={() => setSplitByReview((prev) => !prev)}
                title="Split teams needing task review into a separate section"
              >
                <span className="split-review-track" aria-hidden="true">
                  <span className="split-review-thumb" />
                </span>
                <span>Split by Review</span>
              </button>
            </div>
          )
        })() : null}

        {viewMode === "teams" && (() => {
          if (loading) {
            return (
              <div className="teams-list">
                <div className="loading-container">
                  <Loader2 size={24} className="animate-spin" />
                  <p>Loading teams...</p>
                </div>
              </div>
            )
          }

          if (filteredTeams.length === 0) {
            const engineerUser = isEngineer(user)
            const classMatch = String(classFilter || "").trim().length > 0 && assignedClasses.some(c => (c.className || "").toLowerCase().includes(String(classFilter || "").toLowerCase()))
            const gradeMatch = String(gradeFilter || "").trim().length > 0 && assignedClasses.some(c => (c.gradeName || "").toLowerCase().includes(String(gradeFilter || "").toLowerCase()))
            const engineerHasAccessToSelected = engineerUser && (classMatch || gradeMatch)

            return (
              <div className="teams-list">
                <div className="no-results">
                  {engineerHasAccessToSelected ? (
                    <div style={{ textAlign: 'center', padding: '20px' }}>
                      <AlertTriangle size={48} style={{ color: '#f59e0b', marginBottom: '16px' }} />
                      <h3 style={{ color: '#111827', marginBottom: '8px' }}>No Teams Found</h3>
                      <p style={{ color: '#6b7280' }}>
                        You have access to this class/grade, but no teams exist yet.
                      </p>
                    </div>
                  ) : engineerUser ? (
                    <div style={{ textAlign: 'center', padding: '20px' }}>
                      <AlertTriangle size={48} style={{ color: '#f59e0b', marginBottom: '16px' }} />
                      <h3 style={{ color: '#dc2626', marginBottom: '8px' }}>Access Restricted</h3>
                      <p style={{ color: '#6b7280', marginBottom: '12px' }}>
                        You don't have access to teams matching the selected filters.
                      </p>
                      <p style={{ color: '#9ca3af', fontSize: '14px' }}>
                        Please contact your administrator to assign you to the appropriate classes.
                      </p>
                    </div>
                  ) : (
                    <p>No teams found matching your filters.</p>
                  )}
                </div>
              </div>
            )
          }

          const teamsWithStats = filteredTeams.map((team) => ({
            team,
            stats: getTeamStats(team.id),
          }))
          const teamsNeedingReview = teamsWithStats.filter(({ stats }) => stats.submitted > 0)
          const otherTeams = teamsWithStats.filter(({ stats }) => stats.submitted === 0)

          const renderTeamCard = ({ team, stats }) => {
            const needsReview = stats.submitted > 0
            return (
              <div
                key={team.id}
                className={`team-card${needsReview ? " needs-review" : ""}`}
                onClick={() => handleOpenDetails(team)}
              >
                <div className="team-info">
                  {needsReview && (
                    <div className="team-review-badge">
                      <span className="team-review-dot" />
                      {stats.submitted} {stats.submitted === 1 ? "Task" : "Tasks"} Needs Review
                    </div>
                  )}
                  <h1 className="team-name">
                    {team.projectName || team.teamName}
                  </h1>

                  <div className="team-details">
                    <span className="team-class">Class: {team.className || "N/A"}</span>
                    <span className="team-grade">Grade: {team.gradeName || "N/A"}</span>
                  </div>
                  <div className="team-stats">
                    <div className="stat-item">
                      <span className="stat-label">Completed:</span>
                      <span className="stat-value completed">{stats.completed}</span>
                    </div>
                    <div className={`stat-item${needsReview ? " stat-highlight" : ""}`}>
                      <span className="stat-label">Submitted:</span>
                      <span className="stat-value submitted">{stats.submitted}</span>
                    </div>
                    <div className="stat-item">
                      <span className="stat-label">Rejected:</span>
                      <span className="stat-value rejected">{stats.rejected}</span>
                    </div>
                    <div className="stat-item">
                      <span className="stat-label">Missing:</span>
                      <span className="stat-value overdue">{stats.missing}</span>
                    </div>
                  </div>
                </div>
                <div className="team-actions">
                  <button
                    type="button"
                    className="team-details-btn"
                    onClick={(e) => {
                      e.stopPropagation()
                      handleOpenDetails(team)
                    }}
                  >
                    <Eye size={16} />
                    Details
                  </button>
                </div>
              </div>
            )
          }

          if (!splitByReview || teamsNeedingReview.length === 0) {
            return (
              <div className="teams-list teams-section-grid">
                {teamsWithStats.map(renderTeamCard)}
              </div>
            )
          }

          return (
            <div className="teams-sections">
              <section className="teams-section teams-section-priority">
                <div className="teams-section-header">
                  <span className="team-review-dot" />
                  <h2 className="teams-section-title">Needs Task Review</h2>
                  <span className="teams-section-count priority">{teamsNeedingReview.length}</span>
                </div>
                <div className="teams-list teams-section-grid">
                  {teamsNeedingReview.map(renderTeamCard)}
                </div>
              </section>

              {otherTeams.length > 0 && (
                <section className="teams-section">
                  <div className="teams-section-header">
                    <h2 className="teams-section-title">Other Teams</h2>
                    <span className="teams-section-count">{otherTeams.length}</span>
                  </div>
                  <div className="teams-list teams-section-grid">
                    {otherTeams.map(renderTeamCard)}
                  </div>
                </section>
              )}
            </div>
          )
        })()}

      {viewMode === "tasks" && (
        <TeamTasksTab
          team={selectedTeam}
          tasks={teamTasks}
          loading={loading}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          onMarkCompleted={handleMarkCompleted}
          onRejectTask={handleRejectTask}
          user={user}
        />
      )}

      {(viewMode === "team-info" || viewMode === "student-reports") && (
        <TeamReportsTab
          team={selectedTeam}
          members={selectedTeam?.teamMembers || []}
          reviewers={selectedTeam?.reviewers || []}
          supervisors={selectedTeam?.supervisor || []}
          reports={reports}
          loading={loading}
          confirmingReportId={confirmingReportId}
          onConfirmReport={handleConfirmSingleReport}
          selectedStudent={viewMode === "student-reports" ? selectedStudent : null}
          onSelectStudent={(student) => {
            if (!student) {
              handleBackToTeamInfo()
            } else {
              setSelectedStudent(student)
            }
          }}
          user={user}
        />
      )}
      </div>

      {/* Submission Link Modal */}
      <SubmissionLinkModal
        isOpen={submissionLinkModal.isOpen}
        onClose={handleCloseSubmissionLinkModal}
        submissionData={submissionLinkModal.submissionData}
      />
    </div>
  )
}

export default ViewTasks
