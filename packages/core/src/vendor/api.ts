/**
 * Vendor API, ported from the vendor web portal (src/lib/api/vendor.ts) so the
 * endpoints and payload rules stay identical. The web app went through a
 * cookie proxy; the mobile app calls the backend directly with a bearer token
 * through the shared HttpClient. List and item envelopes ({ data }) are
 * unwrapped exactly as the web client did.
 */
import type { HttpClient } from '../http';
import type {
  FeatureFlagMap,
  PrintJob,
  PrintJobStatus,
  PrinterRegistration,
  ReceiptView,
  RegisterPrinterBody,
  VendorPrinter,
  VendorWithdrawalBalance,
  VendorWithdrawalResult,
  AcceptInviteBody,
  AuthUser,
  Campus,
  VendorOnboardBody,
  VendorOnboardResult,
  AvailabilityEntry,
  ConfirmLogoBody,
  ConfirmMenuItemImageBody,
  LogoUploadTarget,
  LogoUploadUrlBody,
  BatchDetail,
  BatchSummary,
  CreateAdjustmentBody,
  CreateMenuCategoryBody,
  CreateMenuItemBody,
  MenuCategory,
  MenuItemImageUploadTarget,
  MenuItemImageUploadUrlBody,
  DeliverySlot,
  ItemEnvelope,
  ListEnvelope,
  MeSession,
  MenuItemSchedule,
  MenuMetadata,
  NotificationRecord,
  OrderDetail,
  OrderSummary,
  DeviceTokenBody,
  SettlementSummary,
  SettlementDetail,
  StoreAvailabilityState,
  SupportIssue,
  SupportIssueBody,
  UpdateInventoryBody,
  UpdateMenuItemBody,
  UpdateStoreAvailabilityBody,
  UpdateVendorProfileBody,
  CreateVendorSoupOptionBody,
  UpdateVendorSoupOptionBody,
  UpsertPayoutAccountBody,
  VendorInventory,
  VendorMenuItem,
  VendorPayoutAccount,
  VendorProfile,
  VendorReview,
  VendorSoupOption,
} from './types';


let http: HttpClient | null = null;
/** Called once by the app's AuthProvider wiring. */
export function bindVendorHttp(client: HttpClient) {
  http = client;
}

function unwrapEnvelope(body: unknown): unknown {
  if (body !== null && typeof body === 'object' && !Array.isArray(body) && 'data' in body) {
    return (body as { data: unknown }).data;
  }
  return body;
}

type FetchOptions = { method?: string; body?: string; auth?: boolean };

async function fetchApi<T>(endpoint: string, options: FetchOptions = {}): Promise<T> {
  if (!http) throw new Error('Vendor API used before sign-in wiring.');
  const body = options.body === undefined ? undefined : JSON.parse(options.body);
  const res = await http.request<unknown>(endpoint, { method: options.method ?? 'GET', body });
  return unwrapEnvelope(res) as T;
}

export const AUTH_REDIRECT_URL = 'https://vendor.mealdirectly.com/auth/callback';

export const authApi = {
  requestPasswordReset: (email: string) =>
    fetchApi<unknown>('/auth/password-reset', { method: 'POST', body: JSON.stringify({ email, portal: 'vendor' }) }),
  resendConfirmation: (email: string) =>
    fetchApi<unknown>('/auth/resend-confirmation', { method: 'POST', body: JSON.stringify({ email, portal: 'vendor' }) }),
  me: () => fetchApi<unknown>('/auth/me'),
};

// Availability + menu-item schedule share the same write DTO: ONLY
// deliverySlotId/dayOfWeek/available (+ optional valid window) are accepted.
// GET responses include extra props (id, menuItemId); echoing them back trips
// the backend's strict validation ("property id should not exist"), so strip
// every payload down to the allowed fields before sending.
function toSlotDayEntry(e: AvailabilityEntry | MenuItemSchedule) {
  const out: {
    deliverySlotId: string;
    dayOfWeek: number;
    available: boolean;
    validFrom?: string | null;
    validUntil?: string | null;
  } = { deliverySlotId: e.deliverySlotId, dayOfWeek: e.dayOfWeek, available: e.available };
  if (e.validFrom !== undefined) out.validFrom = e.validFrom;
  if (e.validUntil !== undefined) out.validUntil = e.validUntil;
  return out;
}

function qs(params: Record<string, unknown>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : '';
}

// fetchApi already unwraps the top-level `{ data }` envelope, so list endpoints
// return the array directly and item endpoints return the object directly.

// --- Public campus directory (no auth) ---
export const campusesApi = {
  list: () => fetchApi<Campus[]>('/campuses', { auth: false }),
  // Delivery slots are configured per-campus (by admin); vendors read them to
  // know which slots exist before toggling per-day availability.
  deliverySlots: (campusId: string) =>
    fetchApi<DeliverySlot[]>(`/campuses/${campusId}/delivery-slots`, { auth: false }),
};

// --- Vendor onboarding ---
export const onboardingApi = {
  submit: (body: VendorOnboardBody) =>
    fetchApi<VendorOnboardResult>('/vendor/onboard', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
};

// --- Current session (role-aware) ---
export const meApi = {
  /**
   * Role-aware session: `GET /v1/me` → `{ vendorMemberships: [...] }`. Used to
   * tell an `owner` from a `staff` member (the JWT role claim is the generic
   * "vendor"). NOTE: distinct from `authApi.me()` (`/auth/me`, generic user).
   */
  get: () => fetchApi<MeSession>('/me'),
};

// --- Query keys ---
export const qk = {
  me: () => ['me'] as const,
  campuses: () => ['public', 'campuses'] as const,
  deliverySlots: (campusId: string) => ['public', 'campuses', campusId, 'delivery-slots'] as const,
  orders: (filters?: Record<string, unknown>) => ['vendor', 'orders', filters ?? {}] as const,
  order: (id: string) => ['vendor', 'order', id] as const,
  menuItems: () => ['vendor', 'menu-items'] as const,
  menuItem: (id: string) => ['vendor', 'menu-item', id] as const,
  menuMetadata: () => ['vendor', 'menu-metadata'] as const,
  soupOptions: () => ['vendor', 'soup-options'] as const,
  menuSchedules: (id: string) => ['vendor', 'menu-item', id, 'schedules'] as const,
  batches: () => ['vendor', 'batches'] as const,
  batch: (id: string) => ['vendor', 'batch', id] as const,
  inventory: (date?: string, slotId?: string) =>
    ['vendor', 'inventory', date ?? '', slotId ?? ''] as const,
  settlements: () => ['vendor', 'settlements'] as const,
  withdrawalBalance: () => ['vendor', 'withdrawal-balance'] as const,
  settlement: (id: string) => ['vendor', 'settlement', id] as const,
  reviews: () => ['vendor', 'reviews'] as const,
  availability: () => ['vendor', 'availability'] as const,
  notifications: () => ['vendor', 'notifications'] as const,
  profile: () => ['vendor', 'profile'] as const,
  payoutAccount: () => ['vendor', 'payout-account'] as const,
  featureFlags: () => ['me', 'feature-flags'] as const,
  printers: () => ['vendor', 'printers'] as const,
  printJobs: (status?: PrintJobStatus) => ['vendor', 'print-jobs', status ?? 'all'] as const,
  receipt: (orderId: string) => ['vendor', 'receipt', orderId] as const,
};

// --- Orders ---
export interface OrderFilters {
  status?: string;
  date?: string;
  page?: number;
  limit?: number;
}

export const ordersApi = {
  // Unpaid/expired orders never reach the vendor for fulfilment. Backend filters
  // them too; keep this client guard so stale deployments still show paid orders only.
  list: async (filters: OrderFilters = {}) => {
    const orders = await fetchApi<OrderSummary[]>(`/vendor/orders${qs({ ...filters })}`);
    return orders.filter((order) => order.paidAt && !['pending_payment', 'expired'].includes(order.orderStatus));
  },
  /**
   * Every order for the filters. The backend pages by page/limit (default 20)
   * and always says hasMore=false, so page until a short page comes back.
   */
  listAll: async (filters: Omit<OrderFilters, 'page' | 'limit'> = {}) => {
    const all: OrderSummary[] = [];
    for (let page = 1; page <= 20; page++) {
      const chunk = await fetchApi<OrderSummary[]>(`/vendor/orders${qs({ ...filters, page, limit: 100 })}`);
      all.push(...chunk);
      if (chunk.length < 100) break;
    }
    return all.filter((order) => order.paidAt && !['pending_payment', 'expired'].includes(order.orderStatus));
  },
  get: (id: string) => fetchApi<OrderDetail>(`/vendor/orders/${id}`),
  // v2 collapse: paid -> ready in one step. accept/prepare/preparing endpoints
  // were removed backend-side (now 404); `ready` is the only vendor transition.
  ready: (id: string) => fetchApi<OrderDetail>(`/vendor/orders/${id}/ready`, { method: 'POST' }),
  /**
   * TODO backend contract: POST /vendor/orders/:id/handoff/confirm
   * Confirms rider pickup for one ready order and returns updated OrderDetail.
   */
  confirmRiderPickup: (id: string) =>
    fetchApi<OrderDetail>(`/vendor/orders/${id}/handoff/confirm`, { method: 'POST' }),
};

// --- Menu ---
export const menuApi = {
  list: () => fetchApi<VendorMenuItem[]>('/vendor/menu-items'),
  get: (id: string) => fetchApi<VendorMenuItem>(`/vendor/menu-items/${id}`),
  metadata: () => fetchApi<MenuMetadata>('/vendor/menu-metadata'),
  createCategory: (body: CreateMenuCategoryBody) =>
    fetchApi<MenuCategory>('/vendor/menu-categories', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  create: (body: CreateMenuItemBody) =>
    fetchApi<VendorMenuItem>('/vendor/menu-items', { method: 'POST', body: JSON.stringify(body) }),
  update: (id: string, body: UpdateMenuItemBody) =>
    fetchApi<VendorMenuItem>(`/vendor/menu-items/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  activate: (id: string) =>
    fetchApi<VendorMenuItem>(`/vendor/menu-items/${id}/activate`, { method: 'POST' }),
  deactivate: (id: string) =>
    fetchApi<VendorMenuItem>(`/vendor/menu-items/${id}/deactivate`, { method: 'POST' }),
  /**
   * TODO backend contract: DELETE /vendor/menu-items/:id
   * Hard-deletes a menu item. Backend endpoint not yet confirmed — added per REST
   * convention; may 404 until the backend ships it. Historical orders keep their
   * snapshot, so this only affects future ordering.
   */
  remove: (id: string) =>
    fetchApi<void>(`/vendor/menu-items/${id}`, { method: 'DELETE' }),
  requestImageUploadUrl: (id: string, body: MenuItemImageUploadUrlBody) =>
    fetchApi<MenuItemImageUploadTarget>(`/vendor/menu-items/${id}/image/upload-url`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  confirmImage: (id: string, body: ConfirmMenuItemImageBody) =>
    fetchApi<VendorMenuItem>(`/vendor/menu-items/${id}/image/confirm`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  listSchedules: (id: string) =>
    fetchApi<MenuItemSchedule[]>(`/vendor/menu-items/${id}/schedules`),
  replaceSchedules: (id: string, entries: MenuItemSchedule[]) =>
    fetchApi<MenuItemSchedule[]>(`/vendor/menu-items/${id}/schedules`, {
      method: 'PUT',
      body: JSON.stringify({ entries: entries.map(toSlotDayEntry) }),
    }),
};

// --- Soup options (shared per-vendor list reused by requiresSoup menu items) ---
export const soupApi = {
  list: () => fetchApi<VendorSoupOption[]>('/vendor/soup-options'),
  create: (body: CreateVendorSoupOptionBody) =>
    fetchApi<VendorSoupOption>('/vendor/soup-options', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  update: (id: string, body: UpdateVendorSoupOptionBody) =>
    fetchApi<VendorSoupOption>(`/vendor/soup-options/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
};

// --- Batches ---
export const batchesApi = {
  list: () => fetchApi<BatchSummary[]>('/vendor/batches'),
  listAll: async (filters: { status?: string; date?: string } = {}) => {
    const all: BatchSummary[] = [];
    for (let page = 1; page <= 20; page++) {
      const chunk = await fetchApi<BatchSummary[]>(`/vendor/batches${qs({ ...filters, page, limit: 100 })}`);
      all.push(...chunk);
      if (chunk.length < 100) break;
    }
    return all;
  },
  get: (id: string) => fetchApi<BatchDetail>(`/vendor/batches/${id}`),
  readyForPickup: (id: string) =>
    fetchApi<BatchDetail>(`/vendor/batches/${id}/ready-for-pickup`, { method: 'POST' }),
  pickup: (id: string) => fetchApi<BatchDetail>(`/vendor/batches/${id}/pickup`, { method: 'POST' }),
  /**
   * TODO backend contract: POST /vendor/batches/:id/orders/ready
   * Body: { orderIds: string[] }. Returns updated BatchDetail.
   */
  markOrdersReady: (id: string, orderIds: string[]) =>
    fetchApi<BatchDetail>(`/vendor/batches/${id}/orders/ready`, {
      method: 'POST',
      body: JSON.stringify({ orderIds }),
    }),
};

// --- Inventory ---
export const inventoryApi = {
  list: (date?: string, slotId?: string) =>
    fetchApi<VendorInventory[]>(`/vendor/inventory${qs({ date, slotId })}`),
  update: (inventoryId: string, body: UpdateInventoryBody) =>
    fetchApi<VendorInventory>(`/vendor/inventory/${inventoryId}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  adjust: (inventoryId: string, body: CreateAdjustmentBody) =>
    fetchApi<VendorInventory>(`/vendor/inventory/${inventoryId}/adjustments`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
};

// --- Settlements (read-only for vendors) ---
export const withdrawalsApi = {
  balance: () => fetchApi<VendorWithdrawalBalance>('/vendor/withdrawals/balance'),
  request: () => fetchApi<VendorWithdrawalResult>('/vendor/withdrawals', { method: 'POST' }),
};

export const settlementsApi = {
  list: () => fetchApi<SettlementSummary[]>('/vendor/settlements'),
  get: (id: string) => fetchApi<SettlementDetail>(`/vendor/settlements/${id}`),
};

// --- Reviews ---
export const reviewsApi = {
  list: () => fetchApi<VendorReview[]>('/vendor/reviews'),
};

// --- Availability ---
export const availabilityApi = {
  list: () => fetchApi<AvailabilityEntry[]>('/vendor/availability'),
  replace: (entries: AvailabilityEntry[]) =>
    fetchApi<AvailabilityEntry[]>('/vendor/availability', {
      method: 'PUT',
      body: JSON.stringify({ entries: entries.map(toSlotDayEntry) }),
    }),
  /**
   * TODO backend contract: GET/PATCH /vendor/availability/state
   * Controls open/closed/paused/sold-out, cutoff, max daily orders, unavailable dates.
   */
  getState: () => fetchApi<StoreAvailabilityState>('/vendor/availability/state'),
  updateState: (body: UpdateStoreAvailabilityBody) =>
    fetchApi<StoreAvailabilityState>('/vendor/availability/state', {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
};

// --- Support / escalation ---
export const supportApi = {
  /**
   * TODO backend contract: POST /vendor/support/issues
   * Creates an issue visible to vendor support/admin, linked to order/batch/settlement/inventory/handoff.
   */
  createIssue: (body: SupportIssueBody) =>
    fetchApi<SupportIssue>('/vendor/support/issues', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
};

// --- Notifications ---
export const notificationsApi = {
  list: () => fetchApi<NotificationRecord[]>('/notifications'),
  markRead: (id: string) =>
    fetchApi<unknown>(`/notifications/${id}/read`, { method: 'POST' }),
  markAllRead: () => fetchApi<unknown>('/notifications/read-all', { method: 'POST' }),
  /** Register this device's FCM token. Backend responds 204. */
  registerDeviceToken: (body: DeviceTokenBody) =>
    fetchApi<void>('/me/device-tokens', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  /** Unregister an FCM token (e.g. on logout). Backend responds 204. */
  deleteDeviceToken: (token: string) =>
    fetchApi<void>(`/me/device-tokens/${encodeURIComponent(token)}`, {
      method: 'DELETE',
    }),
  /**
   * Update notification preferences. The backend only sends pushes when
   * push_enabled is true (defaults to false), so enabling push on a device
   * must also flip this account-level flag.
   */
  updatePreferences: (body: { pushEnabled?: boolean; emailEnabled?: boolean }) =>
    fetchApi<unknown>('/notifications/preferences', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
};

// --- Profile ---
export const profileApi = {
  get: () => fetchApi<VendorProfile>('/vendor/profile'),
  update: (body: UpdateVendorProfileBody) =>
    fetchApi<VendorProfile>('/vendor/profile', { method: 'PATCH', body: JSON.stringify(body) }),
  // --- Logo upload (3-step signed-upload flow) ---
  // 1) ask backend for a signed upload target
  requestLogoUploadUrl: (body: LogoUploadUrlBody) =>
    fetchApi<LogoUploadTarget>('/vendor/profile/logo/upload-url', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  // 3) confirm — backend swaps in the new object (removing the old one) and
  // returns the updated profile with a fresh short-lived signed `logoUrl`.
  confirmLogo: (body: ConfirmLogoBody) =>
    fetchApi<VendorProfile>('/vendor/profile/logo/confirm', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  getPayoutAccount: () =>
    fetchApi<VendorPayoutAccount | null>('/vendor/payout-account').catch(() => null),
  updatePayoutAccount: (body: UpsertPayoutAccountBody) =>
    fetchApi<VendorPayoutAccount>('/vendor/payout-account', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
};

// Re-export envelope helpers for any direct callers.
export type { ListEnvelope, ItemEnvelope };

// --- Feature flags (test mode) ---
export const featureFlagsApi = {
  /** Every backend feature flag resolved for the signed-in user/vendor. */
  mine: () => fetchApi<FeatureFlagMap>('/me/feature-flags'),
};

// --- Cloud printing ---
export const printingApi = {
  list: () => fetchApi<VendorPrinter[]>('/vendor/printers'),
  register: (body: RegisterPrinterBody) =>
    fetchApi<PrinterRegistration>('/vendor/printers', { method: 'POST', body: JSON.stringify(body) }),
  remove: (printerId: string) =>
    fetchApi<VendorPrinter>(`/vendor/printers/${printerId}`, { method: 'DELETE' }),
  rotateKey: (printerId: string) =>
    fetchApi<PrinterRegistration>(`/vendor/printers/${printerId}/rotate-key`, { method: 'POST' }),
  testPrint: (printerId: string) =>
    fetchApi<PrintJob>(`/vendor/printers/${printerId}/test-print`, { method: 'POST' }),
  jobs: (status?: PrintJobStatus) =>
    fetchApi<PrintJob[]>(`/vendor/print-jobs${qs({ status, limit: 50 })}`),
  receipt: (orderId: string) => fetchApi<ReceiptView>(`/vendor/orders/${orderId}/receipt`),
  reprint: (orderId: string) =>
    fetchApi<PrintJob>(`/vendor/orders/${orderId}/reprint`, { method: 'POST' }),
};

/**
 * Step 2 of the signed upload flow: PUT the picked file straight to Supabase
 * Storage. The signed URL carries storage auth, not the vendor JWT.
 */
export async function uploadToSignedUrl(label: string, uploadUrl: string, fileUri: string, contentType: string): Promise<void> {
  const blob = await (await fetch(fileUri)).blob();
  const res = await fetch(uploadUrl, { method: 'PUT', headers: { 'Content-Type': contentType }, body: blob });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`${label} upload failed (${res.status}). ${detail}`.trim());
  }
}
