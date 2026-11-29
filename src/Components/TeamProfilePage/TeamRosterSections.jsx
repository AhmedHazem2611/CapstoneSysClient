import React from "react"
import { Users, FileText, Shield } from "lucide-react"
import "./TeamRosterSections.css"

export const MemberCard = ({
  fullName = "",
  role = "",
  email = "",
  isLeader = false,
  variant = "member",
}) => {
  const cleanName = fullName.trim() || (variant === "engineer" ? "Engineer" : variant === "supervisor" ? "Supervisor" : "Member")
  const initial = cleanName.charAt(0).toUpperCase() || "?"

  return (
    <div
      className={`member-grid-card ${isLeader ? "is-leader" : ""} variant-${variant}`}
      title={email ? `${cleanName} • ${email}` : cleanName}
    >
      <div className="member-card-avatar-wrap">
        <div className={`member-card-avatar ${variant}-avatar ${isLeader ? "leader-avatar" : ""}`}>
          {initial}
        </div>
        {isLeader && (
          <span className="member-card-badge leader-badge" title="Team Leader">
            Leader
          </span>
        )}
      </div>

      <div className="member-card-content">
        <div className="member-card-name" title={cleanName}>
          {cleanName}
        </div>
        <div className="member-card-role" title={role}>
          {role}
        </div>
        {email && (
          <div className="member-card-email" title={email}>
            {email}
          </div>
        )}
      </div>
    </div>
  )
}

const TeamRosterSections = ({
  members = [],
  reviewers = [],
  supervisors = [],
  teamLeaderAccountId = null,
  className = "",
  loading = false,
}) => {
  return (
    <div className={`team-roster-sections ${className}`.trim()}>
      {/* 1. Team Members */}
      <div className="card roster-section-card roster-members-card">
        <div className="roster-section-header">
          <h3 className="roster-section-title">
            <Users size={16} /> Team Members
          </h3>
          <span className="roster-count-badge">{loading ? "..." : members.length}</span>
        </div>
        {loading ? (
          <div className="roster-loading-state">
            <div className="roster-loading-spinner" />
            <span>Loading team members...</span>
          </div>
        ) : members.length === 0 ? (
          <div className="roster-empty-state">No team members assigned</div>
        ) : (
          <div className="member-cards-grid member-cards-grid-members">
            {members.map((m) => {
              const isLeader =
                m.isLeader ||
                (teamLeaderAccountId && (String(m.id) === String(teamLeaderAccountId) || String(m.accountId) === String(teamLeaderAccountId)))
              return (
                <MemberCard
                  key={m.id || m.accountId || m.fullName || m.name}
                  fullName={m.fullName || m.name}
                  role={m.role || (isLeader ? "Team Leader" : "Team Member")}
                  email={m.email}
                  isLeader={isLeader}
                  variant="member"
                />
              )
            })}
          </div>
        )}
      </div>

      {/* 2. Engineers */}
      <div className="card roster-section-card roster-engineers-card">
        <div className="roster-section-header">
          <h3 className="roster-section-title">
            <FileText size={16} /> Engineers
          </h3>
          <span className="roster-count-badge">{loading ? "..." : reviewers.length}</span>
        </div>
        {loading ? (
          <div className="roster-loading-state">
            <div className="roster-loading-spinner" />
            <span>Loading engineers...</span>
          </div>
        ) : reviewers.length === 0 ? (
          <div className="roster-empty-state">No engineers assigned</div>
        ) : (
          <div className="member-cards-grid member-cards-grid-engineers">
            {reviewers.map((r) => (
              <MemberCard
                key={r.id || r.accountId || r.fullName || r.name}
                fullName={r.fullName || r.name}
                role={r.role || "Engineer"}
                email={r.email}
                isLeader={false}
                variant="engineer"
              />
            ))}
          </div>
        )}
      </div>

      {/* 3. Supervisors */}
      <div className="card roster-section-card roster-supervisors-card">
        <div className="roster-section-header">
          <h3 className="roster-section-title">
            <Shield size={16} /> {supervisors.length > 1 ? "Capstone Supervisors" : "Capstone Supervisor"}
          </h3>
          <span className="roster-count-badge">{loading ? "..." : supervisors.length}</span>
        </div>
        {loading ? (
          <div className="roster-loading-state">
            <div className="roster-loading-spinner" />
            <span>Loading supervisor...</span>
          </div>
        ) : supervisors.length === 0 ? (
          <div className="roster-empty-state">No supervisor assigned</div>
        ) : (
          <div className="member-cards-grid member-cards-grid-supervisors">
            {supervisors.map((s) => (
              <MemberCard
                key={s.id || s.accountId || s.fullName || s.name}
                fullName={s.fullName || s.name}
                role={s.role || "Capstone Supervisor"}
                email={s.email}
                isLeader={false}
                variant="supervisor"
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default TeamRosterSections

