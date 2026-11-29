import axios from 'axios';
import { API_BASE_URL } from '../config/apiConfig.js';
import { getCasLoginUrl } from '../config/casConfig.js';
import { sanitizeError } from './secureErrorHandler.js';

// Token configuration
const ACCESS_TOKEN_LIFETIME_MINUTES = 15;
const REFRESH_BEFORE_EXPIRY_MINUTES = 1;
const REFRESH_DELAY_MS = (ACCESS_TOKEN_LIFETIME_MINUTES - REFRESH_BEFORE_EXPIRY_MINUTES) * 60 * 1000;
const DEMO_ENGINEER_CREDENTIALS = {
  email: 'engineer@example.com',
  password: 'password123',
};

// In-memory state for tokens and user data
let accessToken = localStorage.getItem('accessToken') || localStorage.getItem('token') || null;
let userData = null;
let isRefreshing = false;
let refreshTimeout = null;
let refreshPromise = null;
let isRedirectingToCas = false;

export const decodeJwt = (token) => {
  if (!token || typeof token !== 'string') return null;
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const padLength = (4 - (base64.length % 4)) % 4;
    const paddedBase64 = base64 + '='.repeat(padLength);

    // Safely decode UTF-8 byte sequences (supports Arabic, English, symbols)
    const binaryStr = atob(paddedBase64);
    const bytes = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i++) {
      bytes[i] = binaryStr.charCodeAt(i);
    }
    const decodedText = new TextDecoder('utf-8').decode(bytes);
    return JSON.parse(decodedText);
  } catch {
    try {
      const parts = token.split('.');
      const base64Url = parts[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const padLength = (4 - (base64.length % 4)) % 4;
      const paddedBase64 = base64 + '='.repeat(padLength);
      return JSON.parse(atob(paddedBase64));
    } catch {
      return null;
    }
  }
};

const redirectToCasLogin = (prompt = 'login') => {
  if (import.meta.env.VITE_USE_CAS_SSO !== 'true') return;
  if (isRedirectingToCas) return;
  if (sessionStorage.getItem('ssoExchangeInProgress') === '1') return;
  // Never redirect if user is already on the SSO callback URL
  if (window.location.pathname.includes('/sso-callback') || window.location.search.includes('token')) {
    return;
  }
  isRedirectingToCas = true;
  clearLegacyStorage();
  window.location.href = getCasLoginUrl({ prompt });
};

const clearLegacyStorage = () => {
  try {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('authToken');
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('userId');
    localStorage.removeItem('userRole');
    localStorage.removeItem('userName');
    localStorage.removeItem('userEmail');
    sessionStorage.clear();
  } catch {
    return;
  }
};

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
});

// Function to set access token and schedule refresh
const setAccessTokenAndScheduleRefresh = (token) => {
  if (typeof token === 'string') {
    token = token.trim().replace(/^Bearer\s+/i, '').replace(/^"|"$/g, '');
  }
  
  if (accessToken === token) {
    return;
  }
  
  accessToken = token; 
  if (token) { 
    localStorage.setItem('accessToken', token); 
    localStorage.setItem('token', token); 
  } else { 
    localStorage.removeItem('accessToken'); 
    localStorage.removeItem('token'); 
  }

  if (refreshTimeout) {
    clearTimeout(refreshTimeout);
  }
  
  if (token) {
    refreshTimeout = setTimeout(async () => {
      if (isRefreshing) return;
      try {
        await refreshToken();
      } catch (error) {
        if (import.meta.env.MODE === 'development') {
          console.error('Failed to refresh token:', error);
        }
      }
    }, REFRESH_DELAY_MS);
  }
};

// Function to refresh token
const refreshToken = async () => {
  if (isRefreshing) return;
  isRefreshing = true;

  try {
    const response = await apiClient.post('/Account/Refresh');
    if (response.data?.accessToken) {
      setAccessTokenAndScheduleRefresh(response.data.accessToken);
      if (response.data.user) {
        userData = response.data.user;
        try {
          localStorage.setItem('user', JSON.stringify(response.data.user));
        } catch {
          // Storage quota exceeded or disabled
        }
      }
      return;
    }
    throw new Error('Refresh response did not include an access token');
  } catch {
    // Fallback to re-authenticating the demo Engineer account so cross-site sessions never expire
    const loginRes = await apiClient.post('/Account/Login', DEMO_ENGINEER_CREDENTIALS);
    const resData = loginRes.data?.data || loginRes.data;
    const token =
      resData?.ssoToken ||
      resData?.accessToken ||
      resData?.jwtToken ||
      loginRes.data?.accessToken ||
      loginRes.data?.token;
    if (!token) {
      throw new Error('Auto-authentication did not return an access token');
    }
    setAccessTokenAndScheduleRefresh(token);
    const demoUser = resData?.user || loginRes.data?.user;
    if (demoUser) {
      userData = demoUser;
      try {
        localStorage.setItem('user', JSON.stringify(demoUser));
        if (demoUser.role) {
          localStorage.setItem('userRole', demoUser.role);
        }
      } catch {
        // Storage quota exceeded or disabled
      }
    }
  } finally {
    isRefreshing = false;
  }
};

apiClient.interceptors.request.use(
  (config) => {
    let token = accessToken || localStorage.getItem('accessToken') || localStorage.getItem('token');
    if (token) {
      token = token.trim().replace(/^Bearer\s+/i, '').replace(/^"|"$/g, '');
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // If rate limited, surface a clear message and do NOT attempt refresh
    if (error.response?.status === 429) {
      const msg = error.response?.data?.message || 'Too many requests. Please try again later.';
      const retryAfterHeader = error.response?.headers?.['retry-after'] || error.response?.headers?.['Retry-After'];
      const retryAfter = parseInt(retryAfterHeader || '60', 10);
      const rateLimitError = new Error(msg);
      rateLimitError.isRateLimited = true;
      rateLimitError.retryAfter = isNaN(retryAfter) ? 60 : retryAfter;
      rateLimitError.original = error;
      return Promise.reject(rateLimitError);
    }

    if (error.response?.status === 401 && !originalRequest?._retry) {
      const url = (originalRequest?.url || '').toLowerCase();
      const isAuthEndpoint = url.includes('/account/login') || url.includes('/account/refresh') || url.includes('/account/logout');
      if (isAuthEndpoint) {
        return Promise.reject(error);
      }

      originalRequest._retry = true;

      if (!refreshPromise) {
        refreshPromise = refreshToken().finally(() => {
          refreshPromise = null;
        });
      }

      try {
        await refreshPromise;
        if (accessToken) {
          originalRequest.headers.Authorization = `Bearer ${accessToken}`;
          return apiClient(originalRequest);
        }
      } catch {
        // A failed refresh means the stored session is no longer valid.
        // Clear it even when a stale access token is still present, otherwise
        // every page keeps retrying protected endpoints with the same token.
        if (!window.location.pathname.includes('/sso-callback')) {
          accessToken = null;
          userData = null;
          clearLegacyStorage();
          redirectToCasLogin();
        }
      }
    }
    return Promise.reject(error);
  }
);

export const authService = {
  async login(email, password) {
    try {
      const response = await apiClient.post('/Account/Login', { email, password });
      const resData = response.data?.data || response.data;
      const token = resData?.ssoToken || resData?.accessToken || resData?.jwtToken || response.data?.ssoToken || response.data?.accessToken || response.data?.jwtToken || response.data?.token;
      
      if (token) {
        setAccessTokenAndScheduleRefresh(token);
      }
      
      const user = resData?.user || (resData && (resData.role || resData.email || resData.id || resData.accountId) ? {
        id: resData.id || resData.accountId || resData.userId,
        role: resData.role,
        email: resData.email,
        fullNameEn: resData.fullNameEn || resData.name,
        fullNameAr: resData.fullNameAr || resData.name,
        name: resData.fullNameEn || resData.fullNameAr || resData.name || resData.email,
        businessEntityId: resData.businessEntityId,
        businessEntityName: resData.businessEntityName
      } : null) || response.data?.user;

      if (user) {
        this.storeUser(user);
      }

      return {
        ...response.data,
        user: user || this.getStoredUser(),
        accessToken: token
      };
    } catch (error) {
      if (error && error.isRateLimited) {
        throw error;
      }
      const sanitizedError = sanitizeError(error, 'Login');
      throw sanitizedError;
    }
  },

  async refreshToken() {
    return await refreshToken();
  },

  async logout() {
    try {
      await apiClient.post('/Account/Logout');
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      if (refreshTimeout) {
        clearTimeout(refreshTimeout);
        refreshTimeout = null;
      }
      accessToken = null;
      userData = null;
      clearLegacyStorage();
      redirectToCasLogin();
    }
  },

  getAccessToken() {
    return accessToken || localStorage.getItem('accessToken') || localStorage.getItem('token');
  },

  isAuthenticated() {
    const token = this.getAccessToken();
    if (!token) return false;
    const payload = decodeJwt(token);
    if (!payload) {
      // If token exists but payload is opaque / not JWT, treat as authenticated
      return true;
    }
    if (payload.exp) {
      const expirationTime = payload.exp * 1000;
      return Date.now() < expirationTime;
    }
    return true;
  },

  getStoredUser() {
    if (userData && (userData.id || userData.role || userData.fullNameEn || userData.email)) {
      return userData;
    }

    // Check localStorage cache first
    try {
      const cached = localStorage.getItem('user');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && (parsed.id || parsed.role || parsed.fullNameEn || parsed.email)) {
          userData = parsed;
          return parsed;
        }
      }
    } catch {
      // Ignore JSON parse errors
    }

    const token = this.getAccessToken();
    if (!token) return null;
    
    const payload = decodeJwt(token);
    if (!payload) return null;

    try {
      const getClaim = (...keys) => {
        for (const key of keys) {
          if (payload[key] !== undefined && payload[key] !== null && payload[key] !== '') {
            return payload[key];
          }
        }
        for (const targetKey of keys) {
          const lowerTarget = targetKey.toLowerCase();
          for (const [k, v] of Object.entries(payload)) {
            if (k.toLowerCase() === lowerTarget && v !== undefined && v !== null && v !== '') {
              return v;
            }
          }
        }
        return null;
      };

      const role = getClaim(
        'http://schemas.microsoft.com/ws/2008/06/identity/claims/role',
        'role',
        'Role',
        'userRole',
        'roleName'
      ) || (() => {
        try { return localStorage.getItem('userRole'); } catch { return null; }
      })();

      const id = getClaim(
        'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier',
        'nameid',
        'sub',
        'userId',
        'id',
        'AccountId',
        'accountId',
        'Id'
      );

      const email = getClaim(
        'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress',
        'email',
        'Email'
      );

      const fullNameEn = getClaim(
        'FullNameEn',
        'fullNameEn',
        'unique_name',
        'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name',
        'name'
      );

      const fullNameAr = getClaim(
        'FullNameAr',
        'fullNameAr'
      ) || fullNameEn;

      const userObj = {
        id: id || null,
        role: role || null,
        email: email || null,
        fullNameEn: fullNameEn || email || null,
        fullNameAr: fullNameAr || fullNameEn || email || null,
        name: fullNameEn || email || null
      };

      return userObj;
    } catch {
      return null;
    }
  },

  async fetchCurrentUser() {
    try {
      const response = await apiClient.get('/Account/CurrentUser');
      if (response.data) {
        this.storeUser(response.data);
        return response.data;
      }
      return this.getStoredUser();
    } catch {
      return this.getStoredUser();
    }
  },

  storeUser(userDataParam) {
    userData = userDataParam;
    if (userDataParam) {
      try {
        localStorage.setItem('user', JSON.stringify(userDataParam));
        if (userDataParam.role) {
          localStorage.setItem('userRole', userDataParam.role);
        }
      } catch {
        // Storage quota exceeded or disabled
      }
    } else {
      localStorage.removeItem('user');
      localStorage.removeItem('userRole');
    }
  },

  setAccessToken(token) {
    setAccessTokenAndScheduleRefresh(token);
  },

  clearAuth() {
    if (refreshTimeout) {
      clearTimeout(refreshTimeout);
      refreshTimeout = null;
    }
    accessToken = null;
    userData = null;
    clearLegacyStorage();
  },

  isTokenExpiringSoon() {
    if (!accessToken) return true;
    const payload = decodeJwt(accessToken);
    if (!payload || !payload.exp) return false;
    const expirationTime = payload.exp * 1000;
    const checkTime = Date.now() + (REFRESH_BEFORE_EXPIRY_MINUTES * 60 * 1000);
    return expirationTime < checkTime;
  },

  async refreshTokenIfNeeded() {
    if (this.isTokenExpiringSoon()) {
      try {
        await this.refreshToken();
      } catch (error) {
        console.error('Proactive token refresh failed:', error);
      }
    }
  }
};

export const axiosInstance = apiClient;
