/**
 * Customer API, ported from the mealuser web app (src/store.tsx). The web app went
 * through a cookie proxy; here calls go straight to the backend with the bearer token
 * held by the shared HttpClient.
 *
 * Catalog and campus directory reads are public. They are sent WITHOUT the token on
 * purpose: with a token the backend enforces campus membership and answers 403 for a
 * customer who has not finished onboarding yet.
 */
import { ApiError, type AuthTokensResponse, type HttpClient } from '../http';
import type {
  Campus,
  CampusMembership,
  CatalogVendor,
  ChatMessage,
  ChatStatus,
  CreatedOrder,
  DeliveryLocation,
  DeliverySlot,
  Escalation,
  MenuItem,
  MeSession,
  MyReferral,
  NotificationPreferences,
  NotificationRecord,
  OrderDetail,
  OrderPayload,
  OrderPaymentStatus,
  OrderQuote,
  OrderSummary,
  OrderTracking,
  Page,
  PaystackInit,
  ProfileRecord,
  PromoResult,
  SignedUploadTarget,
  TopupCheckout,
  TopupQuote,
  Wallet,
  WalletLedgerEntry,
  WhatsAppLinkStatus,
} from './types';

let http: HttpClient | null = null;
export function bindCustomerHttp(client: HttpClient) {
  http = client;
}
function client(): HttpClient {
  if (!http) throw new Error('Customer API used before sign-in wiring.');
  return http;
}

type Q = Record<string, string | number | undefined | null>;
interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  query?: Q;
  idempotencyKey?: string;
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
  return client().request<any>(withQuery(path, opts.query), {
    method: opts.method ?? 'GET',
    body: opts.body,
    ...(opts.idempotencyKey ? { idempotencyKey: opts.idempotencyKey } : {}),
  });
}

function unwrap<T>(json: any): T {
  if (json && typeof json === 'object' && 'data' in json) return json.data as T;
  return json as T;
}

export async function apiRequest<T = unknown>(path: string, opts: RequestOptions = {}): Promise<T> {
  return unwrap<T>(await raw(path, opts));
}

export async function apiList<T = unknown>(path: string, opts: RequestOptions = {}): Promise<Page<T>> {
  const json = await raw(path, opts);
  if (Array.isArray(json)) return { data: json as T[] };
  if (!Array.isArray(json?.data)) {
    throw new ApiError('The server returned an unexpected response. Try again.', 'INVALID_RESPONSE', 200);
  }
  return { data: json.data, pagination: json.pagination };
}

/** Unauthenticated GET for the public catalog and campus directory. */
async function publicGet<T>(path: string, query?: Q): Promise<T> {
  const url = `${client().baseUrl}${withQuery(path, query)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45_000);
  let res: Response;
  try {
    res = await fetch(url, { headers: { Accept: 'application/json' }, signal: controller.signal });
  } catch (e) {
    const aborted = (e as Error)?.name === 'AbortError';
    throw new ApiError(
      aborted ? 'The server took too long to respond. Pull down to retry.' : 'Network error. Check your connection.',
      aborted ? 'TIMEOUT' : 'NETWORK',
      0,
    );
  } finally {
    clearTimeout(timer);
  }
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const err = json?.error ?? json ?? {};
    throw new ApiError(err.message || `Request failed (${res.status})`, err.code || 'HTTP_ERROR', res.status, err.details);
  }
  return unwrap<T>(json);
}

const asArray = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

// ---- Auth (public) ----
export const customerSignup = (body: { email: string; password: string; fullName?: string }) =>
  client().publicPost<AuthTokensResponse>('/auth/customer/signup', body);

export const requestPasswordReset = (email: string) =>
  client().publicPost<{ message?: string }>('/auth/password-reset', { email, portal: 'customer' });

export const resendConfirmation = (email: string) =>
  client().publicPost<{ message?: string }>('/auth/resend-confirmation', { email, portal: 'customer' });

// ---- Campus directory + catalog (public) ----
export const listCampuses = async () => asArray<Campus>(await publicGet('/campuses'));
export const listLocations = async (campusId: string) =>
  asArray<DeliveryLocation>(await publicGet(`/campuses/${campusId}/locations`));
export const listDeliverySlots = async (campusId: string, date?: string) =>
  asArray<DeliverySlot>(await publicGet(`/campuses/${campusId}/delivery-slots`, { date }));

export const listVendors = async (campusId: string) =>
  asArray<CatalogVendor>(await publicGet('/catalog/vendors', { campusId })).filter(isVendorPubliclyVisible);
export const getVendor = (vendorId: string) => publicGet<CatalogVendor>(`/catalog/vendors/${vendorId}`);
export const getVendorMenu = async (vendorId: string, date?: string, slotId?: string) =>
  asArray<MenuItem>(await publicGet(`/catalog/vendors/${vendorId}/menu`, { date, slotId }));

/** Never show a suspended or pending kitchen, even if the catalog leaks one. */
export function isVendorPubliclyVisible(v: Partial<CatalogVendor>): boolean {
  if (v?.active === false) return false;
  const status = String(v?.status ?? '').toLowerCase();
  return !status || status === 'approved' || status === 'active';
}

// ---- Me ----
export const getMe = () => apiRequest<MeSession>('/me');
export const getMyCampuses = async () => asArray<CampusMembership>(await apiRequest('/me/campuses'));
export const updateMe = (body: { displayName?: string; phoneNumber?: string }) =>
  apiRequest<ProfileRecord>('/me', { method: 'PATCH', body });
export const completeOnboarding = (body: { defaultCampusId: string; defaultLocationId: string; phoneNumber: string }) =>
  apiRequest<unknown>('/me/complete-onboarding', { method: 'POST', body });
export const setDefaultLocation = (campusId: string, locationId: string) =>
  apiRequest<unknown>('/me/default-location', { method: 'PUT', body: { campusId, locationId } });

export async function uploadAvatar(fileUri: string, contentType = 'image/jpeg'): Promise<ProfileRecord> {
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
  if (!res.ok) throw new ApiError('Your photo could not be uploaded. Try again.', 'UPLOAD_FAILED', res.status);
  return apiRequest<ProfileRecord>('/me/avatar/confirm', { method: 'POST', body: { key: target.key } });
}

// ---- Orders ----
export const listOrders = async (view: 'active' | 'archived' = 'active') =>
  (await apiList<OrderSummary>('/orders', { query: { view } })).data;
export const getOrder = (id: string) => apiRequest<OrderDetail>(`/orders/${id}`);
export const quoteOrder = (payload: OrderPayload) =>
  apiRequest<OrderQuote>('/orders/quote', { method: 'POST', body: payload });
/** Pass the same idempotency key on a retry of the same checkout so one tap never makes two orders. */
export const createOrder = (payload: OrderPayload, idempotencyKey: string) =>
  apiRequest<CreatedOrder>('/orders', { method: 'POST', body: payload, idempotencyKey });
export async function initializePaystack(orderId: string): Promise<PaystackInit> {
  const res = await apiRequest<any>(`/orders/${orderId}/payments/paystack/initialize`, { method: 'POST' });
  const authorizationUrl = res?.authorizationUrl || res?.authorization_url;
  if (!authorizationUrl) throw new ApiError('Payment gateway did not return a checkout link.', 'NO_CHECKOUT_URL', 502);
  return { authorizationUrl, accessCode: res?.accessCode || res?.access_code, reference: res?.reference };
}
export const getPaymentStatus = (orderId: string) => apiRequest<OrderPaymentStatus>(`/orders/${orderId}/payment-status`);
export const getOrderTracking = (orderId: string) => apiRequest<OrderTracking>(`/orders/${orderId}/tracking`);
export const listEscalations = async (orderId: string) =>
  asArray<Escalation>(await apiRequest(`/orders/${orderId}/escalations`));
export const createEscalation = (orderId: string, category: string, description: string) =>
  apiRequest<Escalation>(`/orders/${orderId}/escalations`, { method: 'POST', body: { category, description } });
export const createReview = (orderId: string, vendorRating: number, comment?: string) =>
  apiRequest<unknown>(`/orders/${orderId}/review`, {
    method: 'POST',
    body: { vendorRating, ...(comment?.trim() ? { comment: comment.trim() } : {}) },
  });

// ---- Promotions + referrals ----
export async function validatePromo(code: string, subtotalKobo: number): Promise<PromoResult> {
  try {
    const res = await apiRequest<any>('/promotions/validate', { method: 'POST', body: { code: code.trim(), subtotalKobo } });
    return {
      valid: res?.valid !== false,
      discountKobo: res?.discountKobo ?? res?.amountKobo ?? res?.discount ?? 0,
      message: res?.message,
    };
  } catch (e) {
    return { valid: false, discountKobo: 0, message: (e as Error)?.message || 'Invalid or expired promo code.' };
  }
}
export async function getMyReferral(): Promise<MyReferral | null> {
  const d = await apiRequest<any>('/referrals/me');
  if (!d || typeof d.code !== 'string') return null;
  return { code: d.code, referredCount: typeof d.referredCount === 'number' ? d.referredCount : 0 };
}
export const REFERRAL_CODE_PATTERN = /^[0-9A-HJ-NP-TV-Z]{8}$/;
export const normalizeReferralCode = (raw: string) => raw.trim().toUpperCase();
export const redeemReferral = (code: string) =>
  apiRequest<unknown>('/referrals/redeem', { method: 'POST', body: { code: normalizeReferralCode(code) } });

// ---- Wallet ----
export const getWallet = () => apiRequest<Wallet>('/wallet');
export const listWalletLedger = (cursor?: string) =>
  apiList<WalletLedgerEntry>('/wallet/ledger', { query: { cursor, limit: 20 } });
export const requestDedicatedAccount = () => apiRequest<unknown>('/wallet/dedicated-account', { method: 'POST' });
export const getTopupQuote = (amountKobo: number) => apiRequest<TopupQuote>('/wallet/topup/quote', { query: { amountKobo } });
export const startTopup = (amountKobo: number) =>
  apiRequest<TopupCheckout>('/wallet/topup', { method: 'POST', body: { amountKobo } });

// ---- WhatsApp ordering link ----
export const getWhatsAppLink = () => apiRequest<WhatsAppLinkStatus>('/whatsapp/link');
export const linkWhatsApp = (code: string) =>
  apiRequest<WhatsAppLinkStatus>('/whatsapp/link', { method: 'POST', body: { code: code.trim() } });
export const unlinkWhatsApp = () => apiRequest<unknown>('/whatsapp/link', { method: 'DELETE' });

// ---- Notifications ----
export const listNotifications = (cursor?: string) =>
  apiList<NotificationRecord>('/notifications', { query: { cursor, limit: 20 } });
export const markNotificationRead = (id: string) => apiRequest<unknown>(`/notifications/${id}/read`, { method: 'POST' });
export const markAllNotificationsRead = () => apiRequest<unknown>('/notifications/read-all', { method: 'POST' });
export const getNotificationPreferences = () => apiRequest<NotificationPreferences>('/notifications/preferences');
export const updateNotificationPreferences = (body: Partial<NotificationPreferences>) =>
  apiRequest<NotificationPreferences>('/notifications/preferences', { method: 'PUT', body });

// ---- Batch chat with the rider ----
export const getBatchChatStatus = (batchId: string) => apiRequest<ChatStatus>(`/batches/${batchId}/chat`);
export const listBatchMessages = (batchId: string) =>
  apiList<ChatMessage>(`/batches/${batchId}/chat/messages`, { query: { limit: 50 } });
export const sendBatchMessage = (batchId: string, body: string) =>
  apiRequest<ChatMessage>(`/batches/${batchId}/chat/messages`, { method: 'POST', body: { body } });
