import React, { useState } from "react"
import { ArrowLeft, CheckCircle, Eye, FileText, Loader2 } from "lucide-react"
import { STATUS_CONSTANTS } from "../../utils/statusConstants"
import { formatCairoDateOnly } from "../../utils/dateTime"
import { isBoard } from "../../utils/roleUtils"

const TeamReportsTab = ({
  team,
  members = [],
  reviewers = [],
  supervisors = [],
  reports = [],
  loading = false,
  confirmingReportId = null,
  onConfirmReport,
  selectedStudent: controlledSelectedStudent,
  onSelectStudent,
  user = null,
}) => {
  const [localSelectedStudent, setLocalSelectedStudent] = useState(null)
  const [reportStatusFilter, setReportStatusFilter] = useState("all")

  const selectedStudent =
    controlledSelectedStudent !== undefined ? controlledSelectedStudent : localSelectedStudent
  const setSelectedStudent = onSelectStudent || setLocalSelectedStudent

  const readOnly = isBoard(user)

  const getStudentReports = (studentId) => {
    return reports.filter((r) => String(r.submitterAccountId) === String(studentId))
  }

  const getMemberPendingCount = (memberId) => {
    return reports.filter(
      (r) =>
        String(r.submitterAccountId) === String(memberId) &&
        r.statusId !== STATUS_CONSTANTS.REPORT_CONFIRMED
    ).length
  }

  if (loading) {
    return (
      <div className="loading-container">
        <Loader2 size={24} className="animate-spin" />
        <p>Loading team reports...</p>
      </div>
    )
  }

  if (!team) {
    return (
      <div className="no-results">
        <p>No team selected</p>
      </div>
    )
  }

  if (selectedStudent) {
    const studentReports = getStudentReports(selectedStudent.id)
    const filtered = studentReports.filter((r) => {
      if (reportStatusFilter === "all") return true
      if (reportStatusFilter === "submitted") return r.statusId === STATUS_CONSTANTS.REPORT_SUBMITTED
      if (reportStatusFilter === "reviewed") return r.statusId === STATUS_CONSTANTS.REPORT_CONFIRMED
      return true
    })

    return (
      <div className="student-reports-view">
        <div className="student-reports-container">
          <div className="student-reports-header" style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap", marginBottom: "16px" }}>
            <button
              type="button"
              className="tab-back-btn"
              onClick={() => setSelectedStudent(null)}
            >
              <ArrowLeft size={16} /> Back to Members
            </button>
            <h2 style={{ margin: 0 }}>{selectedStudent.fullName || "Student"} Reports</h2>
          </div>

          <div className="reports-list">
            <div className="filters-row" style={{ marginBottom: 12 }}>
              <select
                value={reportStatusFilter}
                onChange={(e) => setReportStatusFilter(e.target.value)}
                className="filter-select"
                aria-label="Filter student reports by status"
              >
                <option value="all">All</option>
                <option value="submitted">Submitted</option>
                <option value="reviewed">Reviewed</option>
              </select>
            </div>

            {filtered.length === 0 ? (
              <div className="no-reports">
                <p>No reports found for {selectedStudent.fullName || "this student"}.</p>
              </div>
            ) : (
              filtered.map((report) => (
                <div key={report.id} className="report-item">
                  <div className="report-header">
                    <h4>{report.reportTitle}</h4>
                    <div className="report-status">
                      <span className="status-text">
                        {report.statusId === STATUS_CONSTANTS.REPORT_CONFIRMED ? "Reviewed" : "Submitted"}
                      </span>
                      <span className="status-icon">
                        <CheckCircle size={12} />
                      </span>
                    </div>
                  </div>
                  <div className="report-content">
                    <p>{report.reportContent}</p>
                    <div className="report-meta">
                      <span className="report-date">
                        Submitted on {report.submittedDate ? formatCairoDateOnly(report.submittedDate) : "N/A"}
                      </span>
                      {!readOnly &&
                        onConfirmReport &&
                        report.statusId !== STATUS_CONSTANTS.REPORT_CONFIRMED && (
                          <button
                            type="button"
                            className="confirm-report-btn"
                            onClick={() => onConfirmReport(report.id)}
                            title="Mark as reviewed"
                            disabled={confirmingReportId === report.id}
                          >
                            {confirmingReportId === report.id ? (
                              <Loader2 size={14} className="animate-spin" />
                            ) : (
                              <CheckCircle size={14} />
                            )}
                            {confirmingReportId === report.id ? "Marking as Reviewed..." : "Mark as Reviewed"}
                          </button>
                        )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="team-info-view">
      <div className="team-info-container">
        <div className="team-info-header">
          <h2>{team.teamName}</h2>
          <p className="project-name">Project: {team.projectName || `${team.teamName} Capstone Project`}</p>
        </div>

        <div className="team-info-sections">
          <div className="team-section">
            <h3>Team Members</h3>
            <div className="team-members-list">
              {members.length > 0 ? (
                members.map((member, index) => {
                  const count =
                    member.reportsCount !== undefined
                      ? member.reportsCount
                      : getMemberPendingCount(member.id)
                  return (
                    <div key={member.id || index} className="team-member-item">
                      <div className="member-avatar">{member.fullName?.charAt(0) || "M"}</div>
                      <div className="member-info">
                        <span className="member-name">{member.fullName || `Member ${index + 1}`}</span>
                        <span className="member-role">{member.role || "Team Member"}</span>
                        <span className="member-reports-count">
                          <FileText size={14} />
                          {count} New Reports
                        </span>
                      </div>
                      <div className="member-actions">
                        <button
                          type="button"
                          className="view-reports-btn"
                          onClick={() => setSelectedStudent(member)}
                        >
                          <Eye size={14} />
                          View Reports
                        </button>
                      </div>
                    </div>
                  )
                })
              ) : (
                <p className="no-members">No team members found</p>
              )}
            </div>
          </div>

          <div className="team-section">
            <h3>Engineers</h3>
            <div className="reviewers-list">
              {reviewers.length > 0 ? (
                reviewers.map((reviewer, index) => (
                  <div key={reviewer.id || index} className="reviewer-item">
                    <div className="reviewer-avatar">{reviewer.fullName?.charAt(0) || "E"}</div>
                    <div className="reviewer-info">
                      <span className="reviewer-name">{reviewer.fullName || `Engineer ${index + 1}`}</span>
                      <span className="reviewer-role">{reviewer.role || "Engineer"}</span>
                    </div>
                  </div>
                ))
              ) : (
                <p className="no-reviewers">No engineers assigned</p>
              )}
            </div>
          </div>

          <div className="team-section">
            <h3>Supervisors</h3>
            <div className="supervisors-list">
              {supervisors.length > 0 ? (
                supervisors.map((supervisor, index) => (
                  <div key={supervisor.id || index} className="supervisor-item">
                    <div className="supervisor-avatar">
                      {supervisor?.fullName?.charAt(0) || "S"}
                    </div>
                    <div className="supervisor-details">
                      <span className="supervisor-name">
                        {supervisor?.fullName || `Supervisor ${index + 1}`}
                      </span>
                      <span className="supervisor-role">{supervisor?.role || "Capstone Supervisor"}</span>
                    </div>
                  </div>
                ))
              ) : (
                <p className="no-supervisor">No supervisors assigned</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default TeamReportsTab
