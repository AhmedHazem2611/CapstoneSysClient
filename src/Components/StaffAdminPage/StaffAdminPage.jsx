import { Eye, EyeOff } from "lucide-react"
import PasswordStrengthIndicator from "../PasswordStrengthIndicator/PasswordStrengthIndicator.jsx"
import LoadingSpinner from "../LoadingSpinner/LoadingSpinner"
import { useStaffAdminPage } from "./useStaffAdminPage"
import "./StaffAdminPage.css"

const StaffAdminPage = () => {
  const {
    activeSection,
    setActiveSection,
    searchTerm,
    setSearchTerm,
    roleFilter,
    setRoleFilter,
    editingAccount,
    setEditingAccount,
    editingTeam,
    setEditingTeam,
    showDeleteConfirm,
    setShowDeleteConfirm,
    roles,
    classes,
    teamGradeFilter,
    setTeamGradeFilter,
    teamMembers,
    loading,
    userRole,
    currentUserId,
    selectedAccounts,
    setSelectedAccounts,
    selectedTeams,
    showBulkDeleteConfirm,
    setShowBulkDeleteConfirm,
    showPassword,
    setShowPassword,
    selectAllAccountsRef,
    normalizeForCompare,
    filteredAccounts,
    filteredTeams,
    handleDeleteAccount,
    handleDeleteTeam,
    handleSelectAccount,
    handleSelectTeam,
    handleSelectAllTeams,
    handleBulkDeleteAccounts,
    handleBulkDeleteTeams,
    handleDeleteAllTeamsInGrade,
    handleSaveAccount,
    handleSaveTeam,
  } = useStaffAdminPage()

  if (userRole && userRole !== "StaffAdmin" && userRole !== "Super Admin") {
    return (
      <div className="staff-admin-page">
        <div className="header">
          <h1 className="page-title">Access Denied</h1>
          <p className="page-subtitle">You do not have permission to access this page</p>
        </div>
        <div
          className="error-message"
          style={{
            background: "#ffebee",
            color: "#c62828",
            padding: "20px",
            margin: "20px 0",
            borderRadius: "4px",
            border: "1px solid #ffcdd2",
            textAlign: "center",
          }}
        >
          Only Staff Admin and Super Admin can access this page.
        </div>
      </div>
    )
  }

  return (
    <div className="staff-admin-page">
      <div className="header">
        <h1 className="page-title">Staff Admin Dashboard</h1>
      </div>

      {loading && (
        <div className="page-loading">
          <LoadingSpinner />
        </div>
      )}

      <div className="nav-tabs">
        <button
          className={`nav-tab ${activeSection === "accounts" ? "active" : ""}`}
          onClick={() => setActiveSection("accounts")}
        >
          Account Management
        </button>
        <button
          className={`nav-tab ${activeSection === "teams" ? "active" : ""}`}
          onClick={() => setActiveSection("teams")}
        >
          Team Management
        </button>
      </div>

      <div className="filters-section">
        <div className="filters">
          {activeSection === "teams" && (
            <select
              value={teamGradeFilter}
              onChange={(e) => setTeamGradeFilter(e.target.value)}
              className="filter-select"
            >
              <option value="">All Grades</option>
              {Array.from(
                new Set((classes || []).map((c) => c.gradeName || c.GradeName).filter(Boolean))
              ).map((gn) => (
                <option key={gn} value={gn}>
                  {gn}
                </option>
              ))}
            </select>
          )}
          {activeSection === "accounts" && (
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="filter-select"
            >
              <option value="">All Roles</option>
              {roles &&
                roles.length > 0 &&
                roles.map((role) => (
                  <option key={role.id} value={role.roleName}>
                    {role.roleName}
                  </option>
                ))}
            </select>
          )}
        </div>
        <div className="search-bar">
          <input
            type="text"
            placeholder={`Search ${activeSection}...`}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="search-input"
          />
        </div>

        <div className="bulk-actions">
          {activeSection === "accounts" && selectedAccounts.size > 0 && (
            <button
              className="bulk-delete-btn"
              onClick={() =>
                setShowBulkDeleteConfirm({
                  type: "accounts",
                  count: selectedAccounts.size,
                  action: handleBulkDeleteAccounts,
                })
              }
            >
              Delete Selected ({selectedAccounts.size})
            </button>
          )}
          {activeSection === "teams" && selectedTeams.size > 0 && (
            <button
              className="bulk-delete-btn"
              onClick={() =>
                setShowBulkDeleteConfirm({
                  type: "teams",
                  count: selectedTeams.size,
                  action: handleBulkDeleteTeams,
                })
              }
            >
              Delete Selected ({selectedTeams.size})
            </button>
          )}
          {activeSection === "teams" && teamGradeFilter && (
            <button
              className="bulk-delete-grade-btn"
              onClick={() =>
                setShowBulkDeleteConfirm({
                  type: "teamsInGrade",
                  grade: teamGradeFilter,
                  count: filteredTeams.length,
                  action: () => handleDeleteAllTeamsInGrade(teamGradeFilter),
                })
              }
            >
              Delete All in {teamGradeFilter} ({filteredTeams.length})
            </button>
          )}
        </div>
      </div>

      <div className="content-area">
        {activeSection === "accounts" ? (
          <div className="accounts-section">
            {filteredAccounts.filter((acc) => acc.id !== currentUserId).length > 0 && (
              <div className="select-all-container">
                <label className="select-all-label">
                  <input
                    ref={selectAllAccountsRef}
                    type="checkbox"
                    checked={(() => {
                      const selectable = filteredAccounts.filter((acc) => acc.id !== currentUserId)
                      if (selectable.length === 0) return false
                      return selectable.every((acc) => selectedAccounts.has(acc.id))
                    })()}
                    onChange={() => {
                      const selectable = filteredAccounts.filter((acc) => acc.id !== currentUserId)
                      const isAllSelected =
                        selectable.length > 0 &&
                        selectable.every((acc) => selectedAccounts.has(acc.id))
                      if (isAllSelected) {
                        const newSet = new Set(selectedAccounts)
                        selectable.forEach((acc) => newSet.delete(acc.id))
                        setSelectedAccounts(newSet)
                      } else {
                        const newSet = new Set(selectedAccounts)
                        selectable.forEach((acc) => newSet.add(acc.id))
                        setSelectedAccounts(newSet)
                      }
                    }}
                    className="select-all-checkbox"
                  />
                  {(() => {
                    const selectableCount = filteredAccounts.filter(
                      (acc) => acc.id !== currentUserId
                    ).length
                    return `Select All (${selectableCount})`
                  })()}
                </label>
              </div>
            )}

            <div className="items-grid">
              {filteredAccounts.map((account) => (
                <div key={account.id} className="item-card">
                  <div className="item-header">
                    <div className="item-checkbox-container">
                      <input
                        type="checkbox"
                        checked={selectedAccounts.has(account.id)}
                        onChange={(e) => handleSelectAccount(account.id, e.target.checked)}
                        className="item-checkbox"
                        disabled={account.id === currentUserId}
                        title={
                          account.id === currentUserId
                            ? "You cannot delete your own account"
                            : ""
                        }
                      />
                    </div>
                    <div className="item-title-container">
                      <h3 className="item-title">
                        {account.fullNameEn}
                        {account.id === currentUserId && (
                          <span className="current-user-badge">(You)</span>
                        )}
                      </h3>
                      <span className="item-role">{account.roleName}</span>
                    </div>
                  </div>
                  <div className="item-details">
                    <p>
                      <strong>Email:</strong> {account.email}
                    </p>
                    <p>
                      <strong>Phone:</strong> {account.phone || "N/A"} | <strong>Status:</strong>{" "}
                      {account.statusName}
                    </p>
                    {account.roleName === "Student" && account.className && (
                      <p>
                        <strong>Class:</strong> {account.className}{" "}
                        {account.gradeName ? `(${account.gradeName})` : ""}
                      </p>
                    )}
                    {account.roleName === "Student" && !account.className && (
                      <p>
                        <strong>Class:</strong> <em>Not assigned</em>
                      </p>
                    )}
                  </div>
                  <div className="item-actions">
                    <button
                      className="edit-btn"
                      onClick={() => {
                        const targetKey = normalizeForCompare(account.roleName || "")
                        const matched = (roles || []).find(
                          (r) =>
                            normalizeForCompare(r.roleName || r.RoleName || "") === targetKey
                        )
                        const roleValue = matched
                          ? matched.roleName || matched.RoleName
                          : account.roleName || ""
                        setEditingAccount({
                          id: account.id,
                          name: account.fullNameEn,
                          email: account.email,
                          phone: account.phone,
                          role: roleValue,
                          classId: account.classId || null,
                        })
                      }}
                    >
                      Edit
                    </button>
                    <button
                      className="delete-btn"
                      onClick={() => setShowDeleteConfirm({ type: "account", id: account.id })}
                      disabled={account.id === currentUserId}
                      title={
                        account.id === currentUserId
                          ? "You cannot delete your own account"
                          : ""
                      }
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="teams-section">
            {filteredTeams.length > 0 && (
              <div className="select-all-container">
                <label className="select-all-label">
                  <input
                    type="checkbox"
                    checked={
                      selectedTeams.size === filteredTeams.length && filteredTeams.length > 0
                    }
                    onChange={(e) => handleSelectAllTeams(e.target.checked)}
                    className="select-all-checkbox"
                  />
                  Select All ({filteredTeams.length})
                </label>
              </div>
            )}

            <div className="items-grid">
              {filteredTeams.map((team) => (
                <div key={team.id} className="item-card">
                  <div className="item-header">
                    <div className="item-checkbox-container">
                      <input
                        type="checkbox"
                        checked={selectedTeams.has(team.id)}
                        onChange={(e) => handleSelectTeam(team.id, e.target.checked)}
                        className="item-checkbox"
                      />
                    </div>
                    <div className="item-title-container">
                      <h3 className="item-title">{team.teamName}</h3>
                      <span className="item-role">Team</span>
                    </div>
                  </div>
                  <div className="item-details">
                    <p>
                      <strong>Class:</strong> {team.className || "Not assigned"}
                    </p>
                    <p>
                      <strong>Team Leader:</strong> {team.teamLeaderName || "Not assigned"}
                    </p>
                  </div>
                  <div className="item-actions">
                    <button
                      className="edit-btn"
                      onClick={() =>
                        setEditingTeam({
                          id: team.id,
                          name: team.teamName,
                          classId: team.classId,
                          teamLeaderAccountId: team.teamLeaderAccountId,
                        })
                      }
                    >
                      Edit
                    </button>
                    <button
                      className="delete-btn"
                      onClick={() => setShowDeleteConfirm({ type: "team", id: team.id })}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {editingAccount && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <h2>{editingAccount.id ? "Edit Account" : "Add Account"}</h2>
              <button className="modal-close" onClick={() => setEditingAccount(null)}>
                ×
              </button>
            </div>
            <div className="modal-content" style={{ maxHeight: "70vh", overflowY: "auto" }}>
              <div className="form-group">
                <label>Name</label>
                <input
                  type="text"
                  value={editingAccount.name}
                  onChange={(e) => setEditingAccount({ ...editingAccount, name: e.target.value })}
                  className="form-input"
                />
              </div>
              <div className="form-group">
                <label>Email</label>
                <input
                  type="email"
                  value={editingAccount.email}
                  onChange={(e) => setEditingAccount({ ...editingAccount, email: e.target.value })}
                  className="form-input"
                />
              </div>
              <div className="form-group">
                <label>
                  Password {editingAccount.id ? "(Leave empty to keep current password)" : ""}
                </label>
                <div style={{ position: "relative" }}>
                  <input
                    type={showPassword ? "text" : "password"}
                    value={editingAccount.password || ""}
                    onChange={(e) =>
                      setEditingAccount({ ...editingAccount, password: e.target.value })
                    }
                    className="form-input"
                    placeholder={
                      editingAccount.id
                        ? "Enter new password (optional)"
                        : "Enter password for new account"
                    }
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    style={{
                      position: "absolute",
                      right: "10px",
                      top: "50%",
                      transform: "translateY(-50%)",
                      background: "transparent",
                      border: "none",
                      padding: 0,
                      cursor: "pointer",
                    }}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {editingAccount.password && (
                  <PasswordStrengthIndicator
                    password={editingAccount.password}
                    showRequirements={true}
                  />
                )}
              </div>
              <div className="form-group">
                <label>Phone</label>
                <input
                  type="text"
                  value={editingAccount.phone || ""}
                  onChange={(e) => setEditingAccount({ ...editingAccount, phone: e.target.value })}
                  className="form-input"
                  placeholder="Optional phone number"
                />
              </div>
              <div className="form-group">
                <label>Role</label>
                <select
                  value={editingAccount.role}
                  onChange={(e) =>
                    setEditingAccount({
                      ...editingAccount,
                      role: e.target.value,
                      classId: e.target.value === "Student" ? editingAccount.classId : null,
                    })
                  }
                  className="form-input"
                >
                  <option value="">Select Role</option>
                  {roles &&
                    roles.length > 0 &&
                    roles.map((role) => (
                      <option key={role.id} value={role.roleName}>
                        {role.roleName}
                      </option>
                    ))}
                </select>
              </div>
              {editingAccount.role === "Student" && (
                <div className="form-group">
                  <label>Class</label>
                  <select
                    value={editingAccount.classId || ""}
                    onChange={(e) =>
                      setEditingAccount({ ...editingAccount, classId: e.target.value })
                    }
                    className="form-input"
                  >
                    <option value="">Select Class</option>
                    {classes &&
                      classes.length > 0 &&
                      classes.map((cls) => (
                        <option key={cls.id} value={cls.id}>
                          {cls.className} {cls.gradeName ? `(${cls.gradeName})` : ""}
                        </option>
                      ))}
                  </select>
                </div>
              )}
              <div className="modal-actions">
                <button className="cancel-btn" onClick={() => setEditingAccount(null)}>
                  Cancel
                </button>
                <button className="save-btn" onClick={() => handleSaveAccount(editingAccount)}>
                  Save
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {editingTeam && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <h2>{editingTeam.id ? "Edit Team" : "Add Team"}</h2>
              <button className="modal-close" onClick={() => setEditingTeam(null)}>
                ×
              </button>
            </div>
            <div className="modal-content">
              <div className="form-group">
                <label>Team Name</label>
                <input
                  type="text"
                  value={editingTeam.name || ""}
                  onChange={(e) => setEditingTeam({ ...editingTeam, name: e.target.value })}
                  className="form-input"
                />
              </div>
              <div className="form-group">
                <label>Class</label>
                <select
                  value={editingTeam.classId || ""}
                  onChange={(e) => setEditingTeam({ ...editingTeam, classId: e.target.value })}
                  className="form-input"
                >
                  <option value="">Select Class</option>
                  {classes &&
                    classes.length > 0 &&
                    classes.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.className} {cls.gradeName ? `(${cls.gradeName})` : ""}
                      </option>
                    ))}
                </select>
              </div>
              <div className="form-group">
                <label>Team Leader (team members)</label>
                <select
                  value={editingTeam.teamLeaderAccountId || ""}
                  onChange={(e) =>
                    setEditingTeam({
                      ...editingTeam,
                      teamLeaderAccountId: e.target.value ? parseInt(e.target.value) : null,
                    })
                  }
                  className="form-input"
                >
                  <option value="">Select Leader</option>
                  {teamMembers
                    .filter((tm) => tm.teamId === editingTeam.id)
                    .map((tm) => (
                      <option key={tm.teamMemberAccountId} value={tm.teamMemberAccountId}>
                        {tm.memberName}
                      </option>
                    ))}
                </select>
              </div>
              <div className="modal-actions">
                <button className="cancel-btn" onClick={() => setEditingTeam(null)}>
                  Cancel
                </button>
                <button className="save-btn" onClick={() => handleSaveTeam(editingTeam)}>
                  Save
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showDeleteConfirm && (
        <div className="delete-confirm-overlay">
          <div className="delete-confirm-dialog">
            <div className="delete-confirm-header">
              <h3>Confirm Delete</h3>
              <p>Are you sure you want to delete this {showDeleteConfirm.type}?</p>
              <p className="delete-warning">This action cannot be undone.</p>
            </div>
            <div className="delete-confirm-actions">
              <button className="delete-confirm-cancel" onClick={() => setShowDeleteConfirm(null)}>
                Cancel
              </button>
              <button
                className="delete-confirm-delete"
                onClick={() => {
                  if (showDeleteConfirm.type === "account") {
                    handleDeleteAccount(showDeleteConfirm.id)
                  } else {
                    handleDeleteTeam(showDeleteConfirm.id)
                  }
                }}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {showBulkDeleteConfirm && (
        <div className="delete-confirm-overlay">
          <div className="delete-confirm-dialog">
            <div className="delete-confirm-header">
              <h3>Confirm Bulk Delete</h3>
              {showBulkDeleteConfirm.type === "teamsInGrade" ? (
                <p>
                  Are you sure you want to delete all {showBulkDeleteConfirm.count} teams in{" "}
                  {showBulkDeleteConfirm.grade}?
                </p>
              ) : (
                <p>
                  Are you sure you want to delete {showBulkDeleteConfirm.count} selected{" "}
                  {showBulkDeleteConfirm.type}?
                </p>
              )}
              <p className="delete-warning">This action cannot be undone.</p>
            </div>
            <div className="delete-confirm-actions">
              <button
                className="delete-confirm-cancel"
                onClick={() => setShowBulkDeleteConfirm(null)}
              >
                Cancel
              </button>
              <button
                className="delete-confirm-delete"
                onClick={showBulkDeleteConfirm.action}
                disabled={loading}
              >
                {loading ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default StaffAdminPage
