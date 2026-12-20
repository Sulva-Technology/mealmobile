/**
 * Rider API, ported from the rider web app (src/lib/endpoints.ts). The web app
 * used a cookie proxy; here every call goes straight to the backend with the
 * bearer token held by the shared HttpClient.
 */
// Typed wrappers around the rider + common endpoints.
import { ApiError, type HttpClient } from '../http';
import type {
  ProfileRecord,
  SignedUploadTarget,
  RiderProfile,
  RiderAssignmentSummary,
  RiderAssignmentDetail,
  RiderOrderDetail,
  RiderIssue,
  RiderEarningsSummary,
  RiderSettlementSummary,
  RiderSettlementDetail,
  RiderWithdrawalBalance,
  RiderWithdrawalResult,
  RiderPayoutAccount,
  UpsertRiderPayoutAccountBody,
  AssignmentStatus,
  SettlementStatus,
  NotificationRecord,
  NotificationPreferences,
  ChatMessage,
  ChatStatus,
  ChatParticipant,
  CampusRecord,
  OnboardRiderBody,
  RiderOnboardResult,
  MeSession,
  DeliveryProofBody,
  RiderIssueBody,
  AssignmentRoute,
  RiderLocationFix,
} from './types';


let http: HttpClient | null = null;
export function bindRiderHttp(client: HttpClient) {
  http = client;
}

type Q = Record<string, string | number | undefined | null>;
interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  query?: Q;
}

function withQuery(path: string, query?: Q): string {
  if (!query) return path;
  const parts: string[] = [];
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== null && v !== '') parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  }
  return parts.length ? `${path}?${parts.join('&')}` : path;
}

async function raw(path: string, opts: RequestOptions = {}): Promise<any> {
  if (!http) throw new Error('Rider API used before sign-in wiring.');
  return http.request<any>(withQuery(path, opts.query), { method: opts.method ?? 'GET', body: opts.body });
}

export async function apiRequest<T = unknown>(path: string, opts: RequestOptions = {}): Promise<T> {
  const json = await raw(path, opts);
  if (json && typeof json === 'object' && 'data' in json) return json.data as T;
  return json as T;
}

export async function apiList<T = unknown>(
  path: string,
  opts: RequestOptions = {},
): Promise<{ data: T[]; pagination?: { hasMore: boolean; limit: number; nextCursor?: string } }> {
  const json = await raw(path, opts);
  if (!Array.isArray(json?.data)) {
    throw new ApiError('The server returned an unexpected response. Try again.', 'INVALID_RESPONSE', 200);
  }
  return { data: json.data, pagination: json.pagination };
}

// ---- Live location (feeds the admin live map and customer ETAs) ----
export const putRiderLocation = (fix: RiderLocationFix) =>
  apiRequest<{ accepted: boolean; recordedAt: string }>('/rider/location', { method: 'PUT', body: fix });

export const stopRiderLocation = () => apiRequest<{ stopped: true }>('/rider/location', { method: 'DELETE' });

export const getAssignmentRoute = (assignmentId: string) =>
  apiRequest<AssignmentRoute>(`/rider/assignments/${assignmentId}/route`);

export const AUTH_REDIRECT_URL = 'https://rider.mealdirectly.com/auth/callback';

export interface RiderSignupPayload {
  firstName: string;
  lastName: string;
  phone: string;
  gender: 'Male' | 'Female';
  email: string;
  password: string;
}

export const requestPasswordReset = (email: string) =>
  apiRequest<{ message?: string }>('/auth/password-reset', {
    method: 'POST',
    body: { email, portal: 'rider', redirectTo: AUTH_REDIRECT_URL },
  });

// Per-portal resend of the signup confirmation email. Non-enumerating 200 like
// password-reset — show a neutral message regardless of whether the account exists.
export const resendConfirmation = (email: string) =>
  apiRequest<{ message?: string }>('/auth/resend-confirmation', {
    method: 'POST',

    body: { email, portal: 'rider', redirectTo: AUTH_REDIRECT_URL },
  });

export const getMeSession = () => apiRequest<MeSession>('/me');

// ---- Onboarding ----
// A freshly-confirmed rider has a session but no rider profile yet. listCampuses
// powers the campus selector; onboardRider provisions the rider record.
export const listCampuses = () => apiList<CampusRecord>('/campuses');

export const onboardRider = (body: OnboardRiderBody) =>
  apiRequest<RiderOnboardResult>('/rider/onboard', { method: 'POST', body });

// ---- Profile / availability ----
export const getRiderProfile = () => apiRequest<RiderProfile>('/rider/profile');

export const updateRiderProfile = (body: { displayName?: string; phone?: string }) =>
  apiRequest<RiderProfile>('/rider/profile', { method: 'PATCH', body });

// Backend PATCH /rider/availability takes { available } and writes the riders.available
// column (distinct from the admin-controlled riders.active flag). It returns the full
// profile including the persisted `available`, which is the source of truth we trust.
export function setRiderAvailability(available: boolean): Promise<RiderProfile> {
  return apiRequest<RiderProfile>('/rider/availability', { method: 'PATCH', body: { available } });
}

// ---- Selfie (live-camera photo vendors use to recognise the rider) ----
// Reuses the account avatar flow: signed upload URL -> direct PUT -> confirm key.
export async function uploadSelfie(fileUri: string, contentType = 'image/jpeg'): Promise<ProfileRecord> {
  const blob = await (await fetch(fileUri)).blob();
  const target = await apiRequest<SignedUploadTarget>('/me/avatar/upload-url', {
    method: 'POST',
    body: { contentType, sizeBytes: blob.size },
  });
  let res: Response;
  try {
    res = await fetch(target.uploadUrl, { method: 'PUT', headers: { 'Content-Type': contentType }, body: blob });
  } catch {
    throw new ApiError('Network request failed. Check your connection.', 'NETWORK_ERROR', 0);
  }
  if (!res.ok) throw new ApiError('Your selfie could not be uploaded. Try again.', 'UPLOAD_FAILED', res.status);
  return apiRequest<ProfileRecord>('/me/avatar/confirm', { method: 'POST', body: { key: target.key } });
}

export const getMyAccountProfile = async () => (await getMeSession()).profile ?? null;

// ---- Assignments ----
export const listAssignments = (query?: { status?: AssignmentStatus; date?: string; cursor?: string; limit?: number }) =>
  apiList<RiderAssignmentSummary>('/rider/assignments', { query });

export const getAssignment = (id: string) =>
  apiRequest<RiderAssignmentDetail>(`/rider/assignments/${id}`);

export const acceptAssignment = (id: string) =>
  apiRequest<RiderAssignmentDetail>(`/rider/assignments/${id}/accept`, { method: 'POST' });

// TODO backend contract:
// POST /rider/assignments/:id/decline -> RiderAssignmentDetail
// Body may include { reason?: string }. Current API may return 404 until implemented.
export const declineAssignment = (id: string, reason?: string) =>
  apiRequest<RiderAssignmentDetail>(`/rider/assignments/${id}/decline`, { method: 'POST', body: { reason } });

// TODO backend contract:
// POST /rider/assignments/:id/arrived-at-vendor -> RiderAssignmentDetail
// Persists rider arrival timestamp and optional GPS on backend.
export const markAssignmentArrivedAtVendor = (id: string) =>
  apiRequest<RiderAssignmentDetail>(`/rider/assignments/${id}/arrived-at-vendor`, { method: 'POST' });

export const markAssignmentPickedUp = (id: string) =>
  apiRequest<RiderAssignmentDetail>(`/rider/assignments/${id}/picked-up`, { method: 'POST' });

// ---- Orders ----
export const getOrder = (id: string) => apiRequest<RiderOrderDetail>(`/rider/orders/${id}`);

// v2 fee timing: foodWasReady (default true) reports whether the food was
// actually ready at pickup. Feeds the vendor cooking-punctuality bonus.
export const markOrderOutForDelivery = (id: string, foodWasReady = true) =>
  apiRequest<RiderOrderDetail>(`/rider/orders/${id}/out-for-delivery`, {
    method: 'POST',
    body: { foodWasReady },
  });

// TODO backend contract:
// POST /rider/orders/:id/arrived-at-customer -> RiderOrderDetail
// Persists rider customer-arrival timestamp and optional GPS on backend.
export const markOrderArrivedAtCustomer = (id: string) =>
  apiRequest<RiderOrderDetail>(`/rider/orders/${id}/arrived-at-customer`, { method: 'POST' });

export const markOrderDelivered = (id: string) =>
  apiRequest<RiderOrderDetail>(`/rider/orders/${id}/delivered`, { method: 'POST' });

// Confirm delivery with the 4-digit code the customer reads out. The code alone
// identifies which out-for-delivery order to complete — no orderId needed.
// Errors (ApiError): 400 VALIDATION_FAILED, 404 NOT_FOUND (wrong code),
// 409 CONFLICT (code matched >1 order), 429 RATE_LIMITED (too many wrong tries).
export const confirmDeliveryByCode = (code: string) =>
  apiRequest<RiderOrderDetail>('/rider/orders/confirm-delivery', { method: 'POST', body: { code } });

// Existing backend stores category + description. Extra fields are sent for launch
// readiness and should be persisted when backend contract is upgraded.
export const reportOrderIssue = (id: string, body: RiderIssueBody) =>
  apiRequest<RiderIssue>(`/rider/orders/${id}/issues`, { method: 'POST', body });

// TODO backend contract:
// POST /rider/orders/:id/delivery-proof -> RiderOrderDetail
// Body: DeliveryProofBody. Supports confirmation code, rider note, timestamp, optional
// GPS/photo URL, and customer-unavailable reason. Do not call unless backend supports it.
export const submitDeliveryProof = (id: string, body: DeliveryProofBody) =>
  apiRequest<RiderOrderDetail>(`/rider/orders/${id}/delivery-proof`, { method: 'POST', body });

// ---- Earnings & settlements ----
export const getEarnings = (query?: { dateFrom?: string; dateTo?: string }) =>
  apiRequest<RiderEarningsSummary>('/rider/earnings', { query });

export const listSettlements = (query?: { status?: SettlementStatus; cursor?: string; limit?: number }) =>
  apiList<RiderSettlementSummary>('/rider/settlements', { query });

export const getSettlement = (id: string) =>
  apiRequest<RiderSettlementDetail>(`/rider/settlements/${id}`);

export const getRiderWithdrawalBalance = () =>
  apiRequest<RiderWithdrawalBalance>('/rider/withdrawals/balance');

export const requestRiderWithdrawal = () =>
  apiRequest<RiderWithdrawalResult>('/rider/withdrawals', { method: 'POST' });

// ---- Payout / settlement account ----
export const getRiderPayoutAccount = () =>
  apiRequest<RiderPayoutAccount | null>('/rider/payout-account');

export const updateRiderPayoutAccount = (body: UpsertRiderPayoutAccountBody) =>
  apiRequest<RiderPayoutAccount>('/rider/payout-account', { method: 'PUT', body });

// ---- Notifications ----
export const listNotifications = (query?: { cursor?: string; limit?: number }) =>
  apiList<NotificationRecord>('/notifications', { query });

export const markAllNotificationsRead = () =>
  apiRequest<{ updated?: number }>('/notifications/read-all', { method: 'POST' });

export const markNotificationRead = (id: string) =>
  apiRequest<NotificationRecord>(`/notifications/${id}/read`, { method: 'POST' });

export const getNotificationPreferences = () =>
  apiRequest<NotificationPreferences>('/notifications/preferences');

export const updateNotificationPreferences = (body: Partial<Omit<NotificationPreferences, 'userId' | 'updatedAt'>>) =>
  apiRequest<NotificationPreferences>('/notifications/preferences', { method: 'PUT', body });

// ---- Batch chat ----
// Per-batch group thread. Rider + customers on the batch post here; customers are
// shown pseudonymously (Customer N). Messages come newest-first (keyset cursor).
export const listBatchMessages = (batchId: string, query?: { cursor?: string; limit?: number }) =>
  apiList<ChatMessage>(`/batches/${batchId}/chat/messages`, { query });

export const sendBatchMessage = (batchId: string, body: string) =>
  apiRequest<ChatMessage>(`/batches/${batchId}/chat/messages`, { method: 'POST', body: { body } });

export const getBatchChatStatus = (batchId: string) =>
  apiRequest<ChatStatus>(`/batches/${batchId}/chat`);

// Drop a map pin for everyone on the batch (rider only).
export const sendBatchLocation = (batchId: string, latitude: number, longitude: number) =>
  apiRequest<ChatMessage>(`/batches/${batchId}/chat/location`, {
    method: 'POST',
    body: { latitude, longitude },
  });

export const listBatchParticipants = (batchId: string) =>
  apiList<ChatParticipant>(`/batches/${batchId}/chat/participants`);

// Firebase Cloud Messaging device tokens. Backend returns 204 for both.
export const registerDeviceToken = (token: string) =>
  apiRequest<void>('/me/device-tokens', { method: 'POST', body: { token, platform: 'android' } });

// Sends a test push to every active token of the signed-in user. 204 on success.
export const sendTestPush = () => apiRequest<void>('/me/device-tokens/test', { method: 'POST' });

export const deleteDeviceToken =(token: string) =>
  apiRequest<void>(`/me/device-tokens/${encodeURIComponent(token)}`, { method: 'DELETE' });
