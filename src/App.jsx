import React, { useState, useEffect, useRef } from "react";
import Dashboard from "./Components/Dashboard/Dashboard";
import Login from "./Components/Login/Login";
import LoadingSpinner from "./Components/LoadingSpinner/LoadingSpinner";
import SecureErrorBoundary from "./Components/SecureErrorBoundary/SecureErrorBoundary";
import { authService } from "./utils/authService";
import { isEngineer } from "./utils/roleUtils";
import { NotificationProvider } from "./contexts/NotificationContext";
import { getCasLoginUrl, USE_CAS_SSO } from "./config/casConfig";
import { API_BASE_URL } from "./config/apiConfig.js";
import "./App.css";

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState(null);
  const ssoFlowRef = useRef(false);

  useEffect(() => {
    const handleSsoOrCheckAuth = async () => {
      // Check if handling SSO callback
      if (window.location.pathname.includes('/sso-callback') || window.location.search.includes('token') || window.location.search.includes('ssoToken') || window.location.search.includes('jwtToken') || window.location.hash.includes('token')) {
        const searchParams = new URLSearchParams(window.location.search);
        const hashParams = new URLSearchParams(window.location.hash.startsWith('#') ? window.location.hash.substring(1) : window.location.hash);
        const token = searchParams.get('ssoToken') || searchParams.get('token') || searchParams.get('jwtToken') || searchParams.get('accessToken') || searchParams.get('access_token') || hashParams.get('ssoToken') || hashParams.get('token') || hashParams.get('jwtToken') || hashParams.get('accessToken');

        if (token) {
          // Prevent a second auth effect pass from starting a new redirect while
          // the current callback exchange is still being processed.
          ssoFlowRef.current = true;
          sessionStorage.setItem('ssoExchangeInProgress', '1');
          window.history.replaceState({}, document.title, '/');
          try {
            // CAS tokens identify the user but are not Capstone API access tokens.
            // Exchange them so the backend issues the access token and refresh cookie.
            const ssoResponse = await fetch(`${API_BASE_URL}/Account/SsoLogin`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ casToken: token }),
              credentials: 'include',
            });

            if (!ssoResponse.ok) {
              throw new Error(
                ssoResponse.status === 405
                  ? 'The production API is outdated and must be redeployed with the SSO login endpoint.'
                  : `SSO login failed (${ssoResponse.status})`,
              );
            }

            const ssoData = await ssoResponse.json();
            const accessToken = ssoData?.accessToken;
            if (!accessToken) {
              throw new Error('SSO login did not return an access token');
            }

            authService.setAccessToken(accessToken);
            const fullUser = ssoData?.user || await authService.fetchCurrentUser();
            if (!fullUser) {
              throw new Error('SSO login did not return a user profile');
            }

            authService.storeUser(fullUser);
            setUser(fullUser);
            setIsAuthenticated(true);
            sessionStorage.removeItem('ssoExchangeInProgress');
          } catch (err) {
            authService.clearAuth();
            // clearAuth clears session storage; restore this guard so a
            // concurrent refresh failure cannot start another CAS redirect.
            sessionStorage.setItem('ssoExchangeInProgress', '1');
            setAuthError(err instanceof Error ? err.message : 'Central login could not be completed.');
            console.warn('SSO login failed:', err);
          } finally {
            setIsLoading(false);
          }
          return;
        }
      }

      // Standard auth check (non-SSO flow)
      if (!ssoFlowRef.current) {
        sessionStorage.removeItem('ssoExchangeInProgress');
      }
      try {
        if (authService.isAuthenticated()) {
          const storedUser = authService.getStoredUser();
          if (storedUser) {
            if (!isEngineer(storedUser)) {
              authService.clearAuth();
              return;
            }
            setUser(storedUser);
            setIsAuthenticated(true);
            setIsLoading(false);
          }

          // Always fetch authoritative user data from backend so role is always correct
          try {
            const token = authService.getAccessToken();
            const response = await fetch(`${API_BASE_URL}/Account/CurrentUser`, {
              headers: { Authorization: `Bearer ${token}` },
              credentials: 'include',
            });
            if (response.ok) {
              const fullUser = await response.json();
              if (fullUser) {
                if (!isEngineer(fullUser)) {
                  authService.clearAuth();
                  setUser(null);
                  setIsAuthenticated(false);
                  return;
                }
                authService.storeUser(fullUser);
                setUser(fullUser);
                setIsAuthenticated(true);
              }
            } else if (response.status === 401) {
              authService.clearAuth();
              setUser(null);
              setIsAuthenticated(false);
            }
          } catch {
            // Background fetch failed — keep existing authenticated session
          }
          return;
        }

        // Try refreshing the session (HttpOnly cookie path)
        try {
          await authService.refreshToken();
          if (authService.isAuthenticated()) {
            const storedUser = authService.getStoredUser();
            if (storedUser) {
              if (!isEngineer(storedUser)) {
                authService.clearAuth();
                return;
              }
              setUser(storedUser);
              setIsAuthenticated(true);
            }
          }
        } catch {
          // Refresh not available or failed
        }
      } catch (error) {
        console.log("Authentication check failed:", error.message);
      } finally {
        setIsLoading(false);
      }
    };

    handleSsoOrCheckAuth();
  }, []);

  // Redirect unauthenticated users automatically to CAS Login page if USE_CAS_SSO is true
  useEffect(() => {
    if (!isLoading && !isAuthenticated && !authError && !ssoFlowRef.current && USE_CAS_SSO) {
      if (window.location.pathname.includes('/sso-callback') || window.location.search.includes('token')) {
        return;
      }
      const prompt = new URLSearchParams(window.location.search).get('prompt');
      window.location.href = getCasLoginUrl({ prompt });
    }
  }, [isLoading, isAuthenticated, authError]);

  const retryLogin = () => {
    setAuthError(null);
    sessionStorage.removeItem('ssoExchangeInProgress');
    if (USE_CAS_SSO) {
      setIsLoading(true);
      window.location.href = getCasLoginUrl({ prompt: 'login' });
    }
  };

  const handleLogout = () => {
    setIsLoading(true);
    authService.logout();
    setIsAuthenticated(false);
    setUser(null);
    setIsLoading(false);
  };

  const handleUserUpdated = (updates) => {
    setUser(current => {
      const updated = { ...current, ...updates };
      authService.storeUser(updated);
      return updated;
    });
  };

  if (isLoading) {
    return (
      <NotificationProvider>
        <div className="App" style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '100vh',
          backgroundColor: '#f8fafc',
          fontFamily: 'system-ui, sans-serif'
        }}>
          <LoadingSpinner />
          <p style={{ marginTop: '1rem', color: '#64748b', fontWeight: 500 }}>
            Checking authentication...
          </p>
        </div>
      </NotificationProvider>
    );
  }

  if (!isAuthenticated) {
    if (!USE_CAS_SSO) {
      return (
        <NotificationProvider>
          <Login onLoginSuccess={(loggedInUser) => {
            setUser(loggedInUser);
            setIsAuthenticated(true);
          }} />
        </NotificationProvider>
      );
    }

    return (
      <NotificationProvider>
        <div className="App" style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '100vh',
          backgroundColor: '#f8fafc',
          fontFamily: 'system-ui, sans-serif'
        }}>
          {authError ? (
            <>
              <p style={{ marginTop: '1rem', color: '#b91c1c', fontWeight: 600 }}>
                Sign-in could not be completed.
              </p>
              <p style={{ color: '#64748b', maxWidth: 520, textAlign: 'center' }}>{authError}</p>
              <button
                type="button"
                onClick={retryLogin}
                style={{ marginTop: '1rem', padding: '10px 18px', border: 0, borderRadius: 8, background: '#ef4444', color: '#fff', cursor: 'pointer', fontWeight: 600 }}
              >
                Try signing in again
              </button>
            </>
          ) : (
            <>
              <LoadingSpinner />
              <p style={{ marginTop: '1rem', color: '#64748b', fontWeight: 500 }}>
                Redirecting to Central CAS Login...
              </p>
            </>
          )}
        </div>
      </NotificationProvider>
    );
  }

  return (
    <SecureErrorBoundary>
      <NotificationProvider>
        <div className="App">
          <Dashboard onLogout={handleLogout} user={user} onUserUpdated={handleUserUpdated} />
        </div>
      </NotificationProvider>
    </SecureErrorBoundary>
  );
}

export default App;
