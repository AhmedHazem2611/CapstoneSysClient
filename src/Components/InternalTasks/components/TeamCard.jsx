import React from 'react';
import { Building, Grid } from 'lucide-react';

/**
 * TeamCard Component for the Internal Tasks Teams Directory Grid
 * Matches the clean layout from Teams Progress cards:
 * - Red icon and Team Name ONLY (no Team Code or ID badges)
 * - Class & Grade info
 * - Progress bar with completion percentage and tasks done count
 * - Centered View Board action button
 */
const TeamCard = ({ team, onSelectTeam }) => {
  const stats = team.stats || {
    total: 0,
    completionPercentage: 0,
    approvedCount: 0,
    readyOrSubmittedCount: 0,
  };

  const done = (stats.approvedCount || 0) + (stats.readyOrSubmittedCount || 0);
  const total = stats.total || 0;
  const pct = stats.completionPercentage ?? (total > 0 ? Math.round((done / total) * 100) : 0);
  const progressColor =
    pct === 100
      ? '#10b981'
      : pct >= 60
      ? '#3b82f6'
      : pct >= 30
      ? '#f59e0b'
      : '#e53e3e';

  return (
    <div
      className="it-team-card"
      onClick={() => onSelectTeam(team.id)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelectTeam(team.id);
        }
      }}
    >
      {/* Header: Red Icon + Team Name Only */}
      <div className="it-team-card__header">
        <Building size={24} />
        <h3 className="it-team-card__title">{team.name}</h3>
      </div>

      {/* Info: Class and Grade */}
      <div className="it-team-card__info">
        <p>
          <strong>Class:</strong> {team.className || 'N/A'}
        </p>
        <p>
          <strong>Grade:</strong> {team.gradeName || 'Senior'}
        </p>
      </div>

      {/* Progress section */}
      <div className="it-team-card__progress-wrap">
        <div className="it-team-card__progress-row">
          <span className="it-team-card__progress-label">Progress</span>
          <span className="it-team-card__progress-pct" style={{ color: progressColor }}>
            {pct}%
          </span>
        </div>
        <div className="it-team-card__progress-track">
          <div
            className="it-team-card__progress-fill"
            style={{
              width: `${pct}%`,
              backgroundColor: progressColor,
            }}
          />
        </div>
        <div className="it-team-card__progress-sub">
          {done} of {total} tasks done
        </div>
      </div>

      {/* Action: Centered View Board button */}
      <div className="it-team-card__actions">
        <button
          type="button"
          className="it-team-card__btn"
          onClick={(e) => {
            e.stopPropagation();
            onSelectTeam(team.id);
          }}
        >
          <Grid size={16} />
          <span>View Board</span>
        </button>
      </div>
    </div>
  );
};

export default TeamCard;
