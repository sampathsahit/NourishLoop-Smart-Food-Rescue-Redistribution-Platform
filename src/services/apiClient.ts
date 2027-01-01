/**
 * Centralized REST API client for NourishLoop FastAPI backend (/api/v1/).
 * Includes automatic refresh-token rotation retry on 401 responses.
 */

const RAW_API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() || '';
export const isLiveApiConfigured = Boolean(RAW_API_BASE_URL);
const API_BASE_URL = RAW_API_BASE_URL || 'http://localhost:8000/api/v1';

const ACCESS_KEY = 'nl_api_access_token';
const REFRESH_KEY = 'nl_api_refresh_token';

export function getStoredTokens() {
  return {
    accessToken: window.localStorage.getItem(ACCESS_KEY),
    refreshToken: window.localStorage.getItem(REFRESH_KEY),
  };
}

export function setStoredTokens(accessToken: string, refreshToken: string) {
  window.localStorage.setItem(ACCESS_KEY, accessToken);
  window.localStorage.setItem(REFRESH_KEY, refreshToken);
}

export function clearStoredTokens() {
  window.localStorage.removeItem(ACCESS_KEY);
  window.localStorage.removeItem(REFRESH_KEY);
}

async function tryRefreshTokens(): Promise<string | null> {
  const { refreshToken } = getStoredTokens();
  try {
    const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(refreshToken ? { refresh_token: refreshToken } : {}),
    });
    if (!res.ok) {
      clearStoredTokens();
      return null;
    }
    const data = (await res.json()) as { access_token: string; refresh_token: string };
    setStoredTokens(data.access_token, data.refresh_token);
    return data.access_token;
  } catch {
    return null;
  }
}

export async function apiRequest<T>(path: string, init: RequestInit = {}, retryOn401 = true): Promise<T> {
  const { accessToken } = getStoredTokens();
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && !(init.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    credentials: 'include',
    headers,
  });

  if (res.status === 401 && retryOn401 && !path.startsWith('/auth/login')) {
    const freshToken = await tryRefreshTokens();
    if (freshToken) {
      return apiRequest<T>(path, init, false);
    }
  }

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const err = (await res.json()) as { detail?: string };
      if (err?.detail) message = err.detail;
    } catch {
      // Keep default message
    }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

export const nourishApi = {
  health: () => fetch(`${API_BASE_URL.replace('/api/v1', '')}/health`).then((r) => r.json()),
  readiness: () => fetch(`${API_BASE_URL.replace('/api/v1', '')}/health/ready`).then((r) => r.json()),
  login: async (identifier: string, password: string, otpCode?: string) => {
    const data = await apiRequest<{ access_token: string; refresh_token: string; user: Record<string, unknown> }>(
      '/auth/login',
      { method: 'POST', body: JSON.stringify({ identifier, password, otp_code: otpCode }) },
      false
    );
    setStoredTokens(data.access_token, data.refresh_token);
    return data;
  },
  register: async (payload: Record<string, unknown>) => {
    const data = await apiRequest<{ access_token: string; refresh_token: string; user: Record<string, unknown> }>(
      '/auth/register',
      { method: 'POST', body: JSON.stringify(payload) },
      false
    );
    setStoredTokens(data.access_token, data.refresh_token);
    return data;
  },
  logout: async () => {
    const { refreshToken } = getStoredTokens();
    try {
      if (refreshToken) {
        await apiRequest('/auth/logout', { method: 'POST', body: JSON.stringify({ refresh_token: refreshToken }) }, false);
      }
    } finally {
      clearStoredTokens();
    }
  },
  me: () => apiRequest<Record<string, unknown>>('/auth/me'),
  publicDonations: (params = '') => apiRequest<Array<Record<string, unknown>>>(`/donations/public${params}`, {}, false),
  listDonations: (params = '') => apiRequest<Array<Record<string, unknown>>>(`/donations${params}`),
  createDonation: (payload: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/donations', { method: 'POST', body: JSON.stringify(payload) }),
  publishDonation: (id: string) => apiRequest<Record<string, unknown>>(`/donations/${id}/publish`, { method: 'POST' }),
  deleteDraft: (id: string) => apiRequest<Record<string, unknown>>(`/donations/${id}`, { method: 'DELETE' }),
  cancelDonation: (id: string, reason: string) =>
    apiRequest<Record<string, unknown>>(`/donations/${id}/cancel`, { method: 'POST', body: JSON.stringify({ reason }) }),
  claimDonation: (donationId: string, needsDelivery = true, notes?: string) =>
    apiRequest<Record<string, unknown>>('/claims', {
      method: 'POST',
      body: JSON.stringify({ donation_id: donationId, needs_delivery_partner: needsDelivery, notes }),
    }),
  recommendations: () => apiRequest<Array<Record<string, unknown>>>('/claims/recommendations'),
  listMissions: () => apiRequest<Array<Record<string, unknown>>>('/deliveries/missions'),
  acceptMission: (id: string) => apiRequest<Record<string, unknown>>(`/deliveries/${id}/accept`, { method: 'POST' }),
  updateDeliveryStatus: (id: string, status: string, otp?: string, note?: string) =>
    apiRequest<Record<string, unknown>>(`/deliveries/${id}/status`, {
      method: 'POST',
      body: JSON.stringify({ status, otp, note }),
    }),
  listInventory: () => apiRequest<Array<Record<string, unknown>>>('/inventory'),
  recordDistribution: (payload: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/distributions', { method: 'POST', body: JSON.stringify(payload) }),
  listNotifications: () => apiRequest<Array<Record<string, unknown>>>('/notifications'),
  markAllNotificationsRead: () => apiRequest<Record<string, unknown>>('/notifications/read-all', { method: 'POST' }),
  adminDashboard: () => apiRequest<Record<string, unknown>>('/admin/dashboard'),
  adminVerifications: () => apiRequest<Array<Record<string, unknown>>>('/verification/admin/requests'),
  adminReviewVerification: (id: string, status: string, reason?: string, internalNotes?: string) =>
    apiRequest<Record<string, unknown>>(`/verification/admin/requests/${id}/review`, {
      method: 'POST',
      body: JSON.stringify({ status, reason, internal_notes: internalNotes }),
    }),
  adminFlagDonation: (id: string, flagged: boolean, reason: string) =>
    apiRequest<Record<string, unknown>>(
      `/admin/donations/${id}/flag?flagged=${flagged}&reason=${encodeURIComponent(reason)}`,
      { method: 'POST' }
    ),
  updateDonation: (id: string, payload: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>(`/donations/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  uploadDonationImage: (id: string, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return apiRequest<Record<string, unknown>>(`/donations/${id}/images`, { method: 'POST', body: form });
  },
  uploadVerificationDocument: (label: string, category: string, maskedRef: string, file: File) => {
    const form = new FormData();
    form.append('label', label);
    form.append('category', category);
    form.append('masked_ref', maskedRef);
    form.append('file', file);
    return apiRequest<Record<string, unknown>>('/uploads/verification-document', { method: 'POST', body: form });
  },
  adminSettings: () => apiRequest<Record<string, unknown>>('/admin/settings'),
  updateAdminSettings: (payload: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/admin/settings', { method: 'PATCH', body: JSON.stringify(payload) }),
  adminClaims: () => apiRequest<Array<Record<string, unknown>>>('/admin/claims'),
  adminDeliveries: () => apiRequest<Array<Record<string, unknown>>>('/admin/deliveries'),
  adminAnalytics: () => apiRequest<Record<string, unknown>>('/admin/analytics'),
  analyticsSummary: () => apiRequest<Record<string, unknown>>('/analytics/summary', {}, false),
};
