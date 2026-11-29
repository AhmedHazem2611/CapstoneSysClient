// API Configuration
// Uses Vite environment variables — set values in .env.development or .env.production
// Run `npm run build` for production (automatically picks up .env.production)

const isProd = import.meta.env.PROD;

const config = {
  development: {
    API_BASE_URL: import.meta.env.VITE_API_BASE_URL || 'https://capstonic.runasp.net/api',
    API_TIMEOUT: 10000,
    DEBUG: true
  },
  production: {
    API_BASE_URL: import.meta.env.VITE_API_BASE_URL || 'https://capstonic.runasp.net/api',
    API_TIMEOUT: 20000,
    DEBUG: false
  }
};

const CURRENT_ENV = isProd ? 'production' : 'development';

// Export the current environment configuration
export const API_CONFIG = config[CURRENT_ENV];

// Export individual values for convenience
export const API_BASE_URL = API_CONFIG.API_BASE_URL;
export const API_TIMEOUT = API_CONFIG.API_TIMEOUT;
export const DEBUG = API_CONFIG.DEBUG;

// Export the current environment for debugging
export const CURRENT_ENVIRONMENT = CURRENT_ENV;

// Helper function to check if we're in development mode
export const isDevelopment = () => !isProd;

// Helper function to get full API URL
export const getApiUrl = (endpoint) => {
  return `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
};

// Helper function to log API calls in development
export const logApiCall = (method, url, data = null) => {
  if (DEBUG) {
    console.log(`🌐 API Call: ${method} ${url}`, data ? { data } : '');
  }
};

export default API_CONFIG;
