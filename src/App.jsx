import React, { useState, useEffect, useCallback } from "react";
import Dashboard from "./Components/Dashboard/Dashboard";
import LoadingSpinner from "./Components/LoadingSpinner/LoadingSpinner";
import SecureErrorBoundary from "./Components/SecureErrorBoundary/SecureErrorBoundary";
import { authService } from "./utils/authService";
import { isEngineer } from "./utils/roleUtils";
import { NotificationProvider } from "./contexts/NotificationContext";
import { API_BASE_URL } from "./config/apiConfig.js";
import "./App.css";

const DEMO_ENGINEER_EMAIL = "engineer@example.com";
const DEMO_ENGINEER_PASSWORD = "password123";

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState(null);

  const loginDemoEngineer = useCallback(async () => {
    const response = await authService.login(DEMO_ENGINEER_EMAIL, DEMO_ENGINEER_PASSWORD);
    const loggedInUser = response?.user;
    if (!loggedInUser || !isEngineer(loggedInUser)) {
      authService.clearAuth();
      throw new Error("Unable to initialize the Engineer demo session.");
    }
    setUser(loggedInUser);
    setIsAuthenticated(true);
    return loggedInUser;
  }, []);

  const bootstrapDemoSession = useCallback(async () => {
    setIsLoading(true);
    setAuthError(null);
    try {
      if (authService.isAuthenticated()) {
        const storedUser = authService.getStoredUser();
        if (storedUser && isEngineer(storedUser)) {
          setUser(storedUser);
          setIsAuthenticated(true);
          setIsLoading(false);

          try {
            const token = authService.getAccessToken();
            const response = await fetch(`${API_BASE_URL}/Account/CurrentUser`, {
              headers: { Authorization: `Bearer ${token}` },
              credentials: "include",
            });
            if (response.ok) {
              const fullUser = await response.json();
              if (fullUser && isEngineer(fullUser)) {
                authService.storeUser(fullUser);
                setUser(fullUser);
                return;
              }
            }
            if (response.status === 401 || response.status === 403) {
              await loginDemoEngineer();
            }
          } catch {
            // Keep existing Engineer session if background refresh hits transient network error
          }
          return;
        }
        authService.clearAuth();
      }

      await loginDemoEngineer();
    } catch (error) {
      setIsAuthenticated(false);
      setUser(null);
      setAuthError(error?.message || "Could not connect to the Capstone backend.");
    } finally {
      setIsLoading(false);
    }
  }, [loginDemoEngineer]);

  useEffect(() => {
    bootstrapDemoSession();
  }, [bootstrapDemoSession]);

  const handleUserUpdated = (updates) => {
    setUser((current) => {
      const updated = { ...current, ...updates };
      authService.storeUser(updated);
      return updated;
    });
  };

  if (isLoading || (!isAuthenticated && !authError)) {
    return (
      <NotificationProvider>
        <div
          className="App"
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            minHeight: "100vh",
            backgroundColor: "#f8fafc",
            fontFamily: "system-ui, sans-serif",
          }}
        >
          <LoadingSpinner />
          <p style={{ marginTop: "1rem", color: "#64748b", fontWeight: 500 }}>
            Loading Engineer Dashboard...
          </p>
        </div>
      </NotificationProvider>
    );
  }

  if (authError) {
    return (
      <NotificationProvider>
        <div
          className="App"
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            minHeight: "100vh",
            backgroundColor: "#f8fafc",
            fontFamily: "system-ui, sans-serif",
            padding: "1.5rem",
            textAlign: "center",
          }}
        >
          <p style={{ color: "#b91c1c", fontWeight: 600, fontSize: "1.05rem" }}>
            Unable to connect to the Engineer demo workspace.
          </p>
          <p style={{ color: "#64748b", maxWidth: 480, marginTop: "0.5rem" }}>{authError}</p>
          <button
            type="button"
            onClick={bootstrapDemoSession}
            style={{
              marginTop: "1rem",
              padding: "10px 20px",
              border: 0,
              borderRadius: 8,
              background: "#ef4444",
              color: "#fff",
              cursor: "pointer",
              fontWeight: 600,
            }}
          >
            Retry
          </button>
        </div>
      </NotificationProvider>
    );
  }

  return (
    <SecureErrorBoundary>
      <NotificationProvider>
        <div className="App">
          <Dashboard user={user} onUserUpdated={handleUserUpdated} />
        </div>
      </NotificationProvider>
    </SecureErrorBoundary>
  );
}

export default App;
