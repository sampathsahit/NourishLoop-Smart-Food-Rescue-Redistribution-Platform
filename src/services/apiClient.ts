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
  verifyEmail: (otp: string) =>
    apiRequest<{ message: string }>('/auth/verify-email', { method: 'POST', body: JSON.stringify({ otp }) }),
  verifyPhone: (otp: string) =>
    apiRequest<{ message: string }>('/auth/verify-phone', { method: 'POST', body: JSON.stringify({ otp }) }),
  forgotPassword: (identifier: string) =>
    apiRequest<{ message: string }>(
      '/auth/forgot-password',
      { method: 'POST', body: JSON.stringify({ identifier }) },
      false
    ),
  resetPassword: (token: string, newPassword: string) =>
    apiRequest<{ message: string }>(
      '/auth/reset-password',
      { method: 'POST', body: JSON.stringify({ token, new_password: newPassword }) },
      false
    ),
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
  nearbyPlaces: (lat: number, lon: number, kind: 'ngo' | 'donor' | 'all' = 'ngo', radiusM = 5000) =>
    apiRequest<{
      count: number;
      kind: string;
      radius_m: number;
      places: Array<{
        id: string;
        name: string;
        category: string;
        address: string;
        lat: number;
        lon: number;
        distance_km: number;
        phone?: string | null;
        website?: string | null;
        maps_url: string;
        source: string;
        is_verified_partner: boolean;
      }>;
    }>(`/intelligence/nearby-places?lat=${lat}&lon=${lon}&kind=${kind}&radius_m=${radiusM}`, {}, false),
  getMyLocation: () => apiRequest<Record<string, unknown>>('/geo/my-location'),
  updateMyLocation: (payload: {
    street_address: string;
    city: string;
    state: string;
    pin_code: string;
    latitude: number;
    longitude: number;
    operating_hours?: string;
    label?: string;
  }) => apiRequest<Record<string, unknown>>('/geo/my-location', { method: 'PUT', body: JSON.stringify(payload) }),
  nearbyVerifiedNgos: (params = '') =>
    apiRequest<{
      count: number;
      center: { lat: number | null; lon: number | null };
      ngos: Array<Record<string, unknown>>;
    }>(`/geo/nearby-ngos${params}`),
  matchNgosForDonation: (donationId: string) =>
    apiRequest<Record<string, unknown>>(`/geo/match-ngos/${donationId}`),
  cachedRoute: (fromLat: number, fromLon: number, toLat: number, toLon: number) =>
    apiRequest<{
      provider: string;
      distance_km: number;
      duration_minutes: number;
      coordinates: Array<[number, number]>;
      cached: boolean;
    }>(`/geo/route?from_lat=${fromLat}&from_lon=${fromLon}&to_lat=${toLat}&to_lon=${toLon}`, {}, false),
  sendDeliveryLocation: (assignmentId: string, latitude: number, longitude: number, note?: string) =>
    apiRequest<Record<string, unknown>>(`/deliveries/${assignmentId}/location`, {
      method: 'POST',
      body: JSON.stringify({ latitude, longitude, note }),
    }),
  getDeliveryTracking: (assignmentId: string) =>
    apiRequest<Record<string, unknown>>(`/deliveries/${assignmentId}/tracking`),
  adminGeospatial: (city?: string) =>
    apiRequest<{
      organizations: Array<{
        id: string;
        name: string;
        role_scope: string;
        verification_status: string;
        city: string;
        latitude: number;
        longitude: number;
      }>;
      active_deliveries: Array<{
        id: string;
        mission_code: string;
        status: string;
        urgency: string;
        pickup_address: string;
        dropoff_address: string;
        live_location: { latitude: number; longitude: number; recorded_at?: string } | null;
      }>;
      generated_at: string;
    }>(`/admin/geospatial${city ? `?city=${encodeURIComponent(city)}` : ''}`),
};
