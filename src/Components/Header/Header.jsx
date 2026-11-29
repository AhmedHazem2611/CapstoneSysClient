
import React, { useState, useEffect } from "react"
import { Check, Pencil } from "lucide-react"
import { useNotification } from "../../contexts/NotificationContext"
import { axiosInstance, authService } from "../../utils/authService"
import { isStudent, getRoleDashboardMeta } from "../../utils/roleUtils"
import "./Header.css"

const Header = ({ user, studentId, onUserUpdated }) => {
  const initialName = user?.fullNameEn?.trim() || user?.fullNameAr?.trim() || user?.name?.trim() || "";
  const [userName, setUserName] = useState(initialName)
  const [loading, setLoading] = useState(false)
  const [editingName, setEditingName] = useState(false)
  const [draftName, setDraftName] = useState(initialName)
  const [savingName, setSavingName] = useState(false)
  const { showError, showSuccess } = useNotification()

  // Sync with user prop if it updates externally and user is not currently typing in edit mode
  useEffect(() => {
    if (user && !editingName) {
      const name = user.fullNameEn?.trim() || user.fullNameAr?.trim() || user.name?.trim() || user.email?.trim() || "";
      if (name) {
        setUserName(name);
        setDraftName(name);
      }
    }
  }, [user?.fullNameEn, user?.name, user?.email]);

  // Initial fetch fallback only if name is missing and studentId is present
  useEffect(() => {
    if (userName) return;
    if (!studentId) return;

    let isMounted = true;
    const fetchRemoteName = async () => {
      setLoading(true);
      try {
        const response = await axiosInstance.get(`/Account/${studentId}`);
        const data = response.data || {};
        const name = (data?.fullNameEn || data?.FullNameEn || data?.fullNameEN || data?.name)?.trim();
        if (name && isMounted) {
          setUserName(name);
          setDraftName(name);
        }
      } catch (err) {
        console.error("Error fetching user name for studentId:", studentId, err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchRemoteName();
    return () => { isMounted = false; };
  }, [studentId]);

  // Get role metadata (without emojis)
  const roleMeta = getRoleDashboardMeta(user);
  const displayName = userName || roleMeta.roleName || "User";

  const startNameEdit = () => {
    setDraftName(userName || "");
    setEditingName(true);
  };

  const cancelNameEdit = () => {
    setDraftName(userName || "");
    setEditingName(false);
  };

  const saveName = async (event) => {
    if (event) event.preventDefault();
    const trimmed = draftName.trim();
    if (trimmed.length < 2 || trimmed.length > 100) {
      showError("Invalid name", "Use between 2 and 100 characters.");
      return;
    }
    if ([...trimmed].some(character => {
      const code = character.charCodeAt(0);
      return code < 32 || code === 127 || character === '<' || character === '>';
    })) {
      showError("Invalid name", "Remove unsupported characters.");
      return;
    }

    const previousName = userName;

    // 1. INSTANT OPTIMISTIC UPDATE: Update UI right in front of the user immediately
    setUserName(trimmed);
    setDraftName(trimmed);
    setEditingName(false);

    // 2. Persist in authService and notify parent App immediately
    const userUpdates = { fullNameEn: trimmed, name: trimmed };
    if (user) {
      authService.storeUser({ ...user, ...userUpdates });
    }
    onUserUpdated?.(userUpdates);

    // 3. Persist to Backend API via authenticated client
    setSavingName(true);
    try {
      const response = await axiosInstance.patch('/Account/Me/Name', { fullNameEn: trimmed });
      const serverName = response.data?.fullNameEn?.trim() || trimmed;
      if (serverName !== trimmed) {
        setUserName(serverName);
        setDraftName(serverName);
        if (user) {
          authService.storeUser({ ...user, fullNameEn: serverName, name: serverName });
        }
        onUserUpdated?.({ fullNameEn: serverName, name: serverName });
      }
      showSuccess("Name updated successfully");
    } catch (error) {
      // Revert if API failed
      setUserName(previousName);
      setDraftName(previousName);
      if (user) {
        authService.storeUser({ ...user, fullNameEn: previousName, name: previousName });
      }
      onUserUpdated?.({ fullNameEn: previousName, name: previousName });
      showError("Name update failed", error?.response?.data?.message || error?.message || "Please try again.");
    } finally {
      setSavingName(false);
    }
  };

  return (
    <header className="header" role="banner">
      <div className="greeting">
        {/* Category Pill Tag above greeting - NO emojis */}
        <div className="welcome-role-tag-container">
          <span className="welcome-role-tag">
            <span className="welcome-role-dot"></span>
            <span>{roleMeta.tagText}</span>
          </span>
        </div>

        <div className="greeting-name-row">
          <h1 className="welcome-heading">
            Welcome,{" "}
            {editingName ? (
              <form className="edit-name-inline-form" onSubmit={saveName}>
                <input
                  autoFocus
                  maxLength={100}
                  value={draftName}
                  aria-label="Edit your English name"
                  className="edit-name-inline-input"
                  onChange={event => setDraftName(event.target.value)}
                  onKeyDown={event => {
                    if (event.key === 'Escape') cancelNameEdit();
                  }}
                  disabled={savingName}
                />
                <button
                  type="submit"
                  disabled={savingName}
                  className="edit-name-action-button save-button"
                  aria-label="Save name"
                  title="Save name"
                >
                  <Check size={16} />
                </button>
              </form>
            ) : (
              <>
                <span className="welcome-user-name">
                  {loading ? "Loading..." : displayName}
                </span>
                {isStudent(user) && !loading && (
                  <button
                    type="button"
                    className="edit-name-button"
                    aria-label="Edit your name"
                    title="Edit your name"
                    onClick={startNameEdit}
                  >
                    <Pencil size={15} />
                  </button>
                )}
              </>
            )}
          </h1>
          </div>

          <p className="welcome-subtitle">
            {roleMeta.subtitle}
          </p>
        </div>
      </header>
    );
};

export default React.memo(Header);

// Note: This component now receives dynamic user data from the Dashboard
// No more hardcoded IDs or fallback values

