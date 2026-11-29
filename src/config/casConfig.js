export const USE_CAS_SSO = import.meta.env.VITE_USE_CAS_SSO === 'true';
export const CAS_BASE_URL = import.meta.env.VITE_CAS_URL || 'https://centerlizedlogin.sewedy.com.eg';
export const CAS_BUSINESS_ENTITY_ID = import.meta.env.VITE_CAS_BUSINESS_ENTITY_ID || '3';

export const getCasLoginUrl = ({ prompt, redirect = true } = {}) => {
  const params = new URLSearchParams({
    businessEntityId: CAS_BUSINESS_ENTITY_ID,
  });

  if (redirect) {
    params.set('redirect', `${window.location.origin}/sso-callback`);
  }

  if (prompt) {
    params.set('prompt', prompt);
  }

  return `${CAS_BASE_URL}/login?${params.toString()}`;
};