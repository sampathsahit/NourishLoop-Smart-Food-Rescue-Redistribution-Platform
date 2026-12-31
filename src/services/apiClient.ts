/**
 * Centralized REST API adapter for the FastAPI backend (/api/v1/).
 * Ready to drop in alongside the existing React frontend without redesigning any UI.
 */

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) || 'http://localhost:8000/api/v1';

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

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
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
    headers,
  });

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
  login: (identifier: string, password: string) =>
    apiRequest<{ access_token: string; refresh_token: string; user: Record<string, unknown> }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    }),
  register: (payload: Record<string, unknown>) =>
    apiRequest<{ access_token: string; refresh_token: string; user: Record<string, unknown> }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  me: () => apiRequest<Record<string, unknown>>('/auth/me'),
  listDonations: (params = '') => apiRequest<Array<Record<string, unknown>>>(`/donations${params}`),
  createDonation: (payload: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/donations', { method: 'POST', body: JSON.stringify(payload) }),
  claimDonation: (donationId: string, needsDelivery = true) =>
    apiRequest<Record<string, unknown>>('/claims', {
      method: 'POST',
      body: JSON.stringify({ donation_id: donationId, needs_delivery_partner: needsDelivery }),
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
  adminDashboard: () => apiRequest<Record<string, unknown>>('/admin/dashboard'),
  adminVerifications: () => apiRequest<Array<Record<string, unknown>>>('/verification/admin/requests'),
  adminReviewVerification: (id: string, status: string, reason?: string, internalNotes?: string) =>
    apiRequest<Record<string, unknown>>(`/verification/admin/requests/${id}/review`, {
      method: 'POST',
      body: JSON.stringify({ status, reason, internal_notes: internalNotes }),
    }),
  analyticsSummary: () => apiRequest<Record<string, unknown>>('/analytics/summary'),
};
