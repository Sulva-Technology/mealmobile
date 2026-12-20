import type {
  AdminSession, DashboardData, Campus,
  OrderListItem, Order, BatchListItem, Batch,
  VendorListItem, Vendor, VendorPerformance,
  RiderListItem, Rider, RiderAssignment, SettlementListItem,
  InventoryRow, EscalationListItem, Escalation,
  Settlement, SettlementPreview, PayoutTransferRecord, PayoutDestination, Review, UserRecord, DeleteUserResult,
  PayoutTransferListItem, PayoutReviewStatus, AdminWallet, AdminWalletLedgerEntry, PlatformSetting,
  AnalyticsInsights,
  AdminMembership, AnalyticsData, AuditLog,
  VendorInvitation, VendorInvitationCreated,
  Zone, CampusLocation, DeliverySlot, LocationType, UnitType,
  MenuItem, MenuCategory, MenuMetadata, CreateMenuItemInput, UpdateMenuItemInput,
  ListEnvelope, ItemEnvelope, BeneficiaryType,
  NotificationRecord, NotificationPreferences,
  UpdateNotificationPreferences, RegisterDeviceTokenPayload,
  MarkAllNotificationsReadResult,
  PaymentListItem, PaymentDetail, PaymentQueueItem,
  RefundListItem, RefundDetail, SystemHealth, WebhookEvent, WebhookDetail,
  ChatMessage,
  FeatureFlag, FeatureFlagMode, FeatureTester, FeatureTesterSubjectType,
  RiderMapEntry, MapPoint, ReferralAnalytics,
} from './types';
import { qs, type HttpClient, type Query, type ReqOpts } from '../http';


/**
 * Query params each admin list endpoint accepts. The backend validates with
 * forbidNonWhitelisted, so an unknown param fails the whole request with a
 * 400. Taken from the backend DTOs; anything else is dropped before sending.
 */
const ALLOWED: Record<string, readonly string[]> = {
  orders: ['cursor', 'limit', 'campusId', 'status', 'vendorId', 'slotId', 'date', 'search', 'view'],
  payments: ['cursor', 'limit', 'status', 'vendorId', 'customerId', 'reference', 'dateFrom', 'dateTo', 'campusId'],
  paymentQueues: ['queue', 'cursor', 'limit'],
  refunds: ['cursor', 'limit', 'status', 'campusId'],
  webhooks: ['cursor', 'limit', 'status'],
  batches: ['cursor', 'limit', 'campusId', 'date', 'status', 'vendorId', 'zoneId'],
  batchChat: ['cursor', 'limit', 'vendorId'],
  people: ['cursor', 'limit', 'campusId', 'search', 'status'],
  inventory: ['campusId', 'date', 'slotId', 'vendorId', 'state'],
  escalations: ['cursor', 'limit', 'campusId', 'status', 'category', 'assignee'],
  settlements: ['cursor', 'limit', 'campusId', 'date', 'status', 'beneficiaryType'],
  payouts: ['status', 'cursor', 'limit'],
  page: ['cursor', 'limit'],
  reviews: ['cursor', 'limit', 'campusId', 'status', 'rating', 'vendorId'],
  analytics: ['campusId', 'dateFrom', 'dateTo', 'granularity'],
  referrals: ['campusId', 'from', 'to', 'limit'],
  auditLogs: ['cursor', 'limit', 'campusId', 'actorId', 'action', 'entityType', 'entityId', 'requestId'],
  dashboard: ['campusId', 'date'],
};

function qsFor(kind: keyof typeof ALLOWED, q?: Query): string {
  if (!q) return '';
  const keep = ALLOWED[kind];
  const out: Query = {};
  for (const k of Object.keys(q)) if (keep.includes(k)) out[k] = q[k];
  return qs(out);
}

/**
 * Admin endpoints, mirroring mealadmin/lib/api.ts one-to-one but calling the
 * backend directly with the mobile session's bearer token.
 */
export function createAdminApi(http: HttpClient) {
  const request = <T = unknown>(path: string, options: ReqOpts = {}) => http.request<T>(path, options);
  const post = (path: string, body?: unknown) =>
    request<ItemEnvelope<any>>(path, { method: 'POST', body });
  const patch = (path: string, body: unknown) =>
    request<ItemEnvelope<any>>(path, { method: 'PATCH', body });
  const put = (path: string, body: unknown) =>
    request<ItemEnvelope<any>>(path, { method: 'PUT', body });

  return {
  // Auth convenience reads (session lives in cookies).
  getMe: () => request('/auth/me'),

  // Promotional push
  queuePushPromotion: (body: { title: string; body: string; campusId: string | null }, idempotencyKey: string) =>
    request<ItemEnvelope<{ id: string; queuedCount: number }>>('/admin/push-promotions', {
      method: 'POST',
      body: body,
      idempotencyKey,
    }),

  // Current-user notifications
  getNotifications: (q?: Query) =>
    request<ListEnvelope<NotificationRecord>>(`/notifications${qsFor('page', q)}`),
  markNotificationRead: (id: string) =>
    post(`/notifications/${id}/read`),
  markAllNotificationsRead: () =>
    post('/notifications/read-all') as Promise<ItemEnvelope<MarkAllNotificationsReadResult>>,
  getNotificationPreferences: () =>
    request<ItemEnvelope<NotificationPreferences>>('/notifications/preferences'),
  updateNotificationPreferences: (body: UpdateNotificationPreferences) =>
    put('/notifications/preferences', body) as Promise<ItemEnvelope<NotificationPreferences>>,
  registerDeviceToken: (body: RegisterDeviceTokenPayload) =>
    request<void>('/me/device-tokens', { method: 'POST', body: body }),
  removeDeviceToken: (token: string) =>
    request<void>(`/me/device-tokens/${encodeURIComponent(token)}`, { method: 'DELETE' }),

  // Session & dashboard
  getSession: () => request<ItemEnvelope<AdminSession>>('/admin/session'),
  getDashboard: (q?: Query) => request<ItemEnvelope<DashboardData>>(`/admin/dashboard${qsFor('dashboard', q)}`),

  // Campuses (used for scope selector + name lookups, and campus configuration)
  getCampuses: (q?: Query) => request<ListEnvelope<Campus>>(`/admin/campuses${qs(q)}`),
  createCampus: (body: { name: string; slug: string; timezone: string; currency: string; countryCode: string; active: boolean }) =>
    post('/admin/campuses', body),
  updateCampus: (id: string, body: Partial<{ name: string; slug: string; timezone: string; currency: string; countryCode: string; maxServiceFeeKobo: number; active: boolean }>) =>
    patch(`/admin/campuses/${id}`, body),

  // Zones (per campus)
  getZones: (campusId: string, q?: Query) =>
    request<ListEnvelope<Zone>>(`/admin/campuses/${campusId}/zones${qs(q)}`),
  createZone: (campusId: string, body: { name: string; code: string; active: boolean; displayOrder: number; deliveryFeeKobo?: number }) =>
    post(`/admin/campuses/${campusId}/zones`, body),
  updateZone: (zoneId: string, body: Partial<{ name: string; code: string; active: boolean; displayOrder: number; deliveryFeeKobo: number }>) =>
    patch(`/admin/zones/${zoneId}`, body),

  // Preset locations / dispatch terminals (per campus)
  getLocations: (campusId: string, q?: Query) =>
    request<ListEnvelope<CampusLocation>>(`/admin/campuses/${campusId}/locations${qs(q)}`),
  createLocation: (campusId: string, body: { zoneId: string; name: string; slug: string; type: LocationType; deliveryInstructions?: string; active: boolean; displayOrder: number }) =>
    post(`/admin/campuses/${campusId}/locations`, body),
  updateLocation: (locationId: string, body: Partial<{ zoneId: string; name: string; slug: string; type: LocationType; deliveryInstructions: string; active: boolean; displayOrder: number }>) =>
    patch(`/admin/locations/${locationId}`, body),
  deleteLocation: (locationId: string) =>
    request<void>(`/admin/locations/${locationId}`, { method: 'DELETE' }),

  // Delivery slots / available times (per campus)
  getDeliverySlots: (campusId: string, q?: Query) =>
    request<ListEnvelope<DeliverySlot>>(`/admin/campuses/${campusId}/delivery-slots${qs(q)}`),
  createDeliverySlot: (campusId: string, body: { name: string; deliveryTime: string; cutoffMinutes: number; active: boolean; displayOrder: number }) =>
    post(`/admin/campuses/${campusId}/delivery-slots`, body),
  updateDeliverySlot: (slotId: string, body: Partial<{ name: string; deliveryTime: string; cutoffMinutes: number; active: boolean; displayOrder: number }>) =>
    patch(`/admin/delivery-slots/${slotId}`, body),

  // Unit types (global catalog, shared by all vendors)
  getUnitTypes: (q?: Query) => request<ListEnvelope<UnitType>>(`/admin/unit-types${qs(q)}`),
  createUnitType: (body: { code: string; displayName: string; countsTowardSpoonLimit: boolean; triggersTakeawayFee?: boolean; maxQuantity?: number | null }) =>
    post('/admin/unit-types', body) as Promise<ItemEnvelope<UnitType>>,
  updateUnitType: (id: string, body: Partial<{ displayName: string; countsTowardSpoonLimit: boolean; triggersTakeawayFee: boolean; maxQuantity: number | null; active: boolean }>) =>
    patch(`/admin/unit-types/${id}`, body) as Promise<ItemEnvelope<UnitType>>,

  // Orders
  getOrders: (q?: Query) => request<ListEnvelope<OrderListItem>>(`/admin/orders${qsFor('orders', q)}`),
  getOrder: (id: string) => request<ItemEnvelope<Order>>(`/admin/orders/${id}`),
  addOrderNote: (id: string, body: { note: string }) =>
    post(`/admin/orders/${id}/notes`, body),
  escalateOrder: (id: string, body: { reason: string }) =>
    post(`/admin/orders/${id}/escalations`, body),
  cancelOrder: (id: string, reason?: string) =>
    post(`/admin/orders/${id}/cancel`, { reason }),
  transitionOrder: (id: string, status: string, reason?: string) =>
    post(`/admin/orders/${id}/status-transition`, { status, reason }),

  // Payments / reconciliation
  getPayments: (q?: Query) => request<ListEnvelope<PaymentListItem>>(`/admin/payments${qsFor('payments', q)}`),
  getPayment: (id: string) => request<ItemEnvelope<PaymentDetail>>(`/admin/payments/${id}`),
  verifyPayment: (id: string) => post(`/admin/payments/${id}/verify`),
  forcePaymentPaid: (id: string, body: { reason: string }) =>
    post(`/admin/payments/${id}/force-paid`, body),
  markPaymentForReview: (id: string, body: { note?: string }) =>
    post(`/admin/payments/${id}/review`, body),
  createRefundForPayment: (
    id: string,
    // v2: destination 'wallet' (default, instant credit) or 'paystack' (real
    // card refund, for disputes/chargeback defence).
    body: { amountKobo: number; reason: string; destination?: 'wallet' | 'paystack' },
  ) => post(`/admin/payments/${id}/refunds`, body),
  addPaymentNote: (id: string, body: { note: string }) =>
    post(`/admin/payments/${id}/notes`, body),
  getPaymentQueues: (q?: Query) =>
    request<ListEnvelope<PaymentQueueItem>>(`/admin/payments/problem-queues${qsFor('paymentQueues', q)}`),
  markPaymentQueueReviewed: (id: string, body: { note?: string }) =>
    post(`/admin/payments/problem-queues/${id}/review`, body),

  // Refunds
  getRefunds: (q?: Query) => request<ListEnvelope<RefundListItem>>(`/admin/refunds${qsFor('refunds', q)}`),
  getRefund: (id: string) => request<ItemEnvelope<RefundDetail>>(`/admin/refunds/${id}`),
  approveRefund: (id: string, body: { note?: string }) =>
    post(`/admin/refunds/${id}/approve`, body),
  rejectRefund: (id: string, body: { reason: string }) =>
    post(`/admin/refunds/${id}/reject`, body),
  initiateRefund: (id: string, body: { amountKobo: number; reason: string }) =>
    post(`/admin/refunds/${id}/initiate`, body),
  retryRefund: (id: string) => post(`/admin/refunds/${id}/retry`),
  markRefundManuallyResolved: (id: string, body: { note: string }) =>
    post(`/admin/refunds/${id}/mark-manually-resolved`, body),
  addRefundNote: (id: string, body: { note: string }) =>
    post(`/admin/refunds/${id}/notes`, body),

  // Health / webhooks
  getSystemHealth: () => request<ItemEnvelope<SystemHealth>>('/admin/health'),
  getWebhooks: (q?: Query) => request<ListEnvelope<WebhookEvent>>(`/admin/webhooks${qsFor('webhooks', q)}`),
  getWebhook: (id: string) => request<ItemEnvelope<WebhookDetail>>(`/admin/webhooks/${id}`),
  retryWebhook: (id: string) => post(`/admin/webhooks/${id}/retry`),
  markWebhookReviewed: (id: string, body: { note?: string }) =>
    post(`/admin/webhooks/${id}/review`, body),

  // Batches
  getBatches: (q?: Query) => request<ListEnvelope<BatchListItem>>(`/admin/batches${qsFor('batches', q)}`),
  getBatch: (id: string) => request<ItemEnvelope<Batch>>(`/admin/batches/${id}`),
  getBatchChat: (id: string, q?: Query) =>
    request<ListEnvelope<ChatMessage>>(`/admin/batches/${id}/chat/messages${qsFor('batchChat', q)}`),
  sendBatchChat: (id: string, body: string) =>
    post(`/admin/batches/${id}/chat/messages`, { body }) as Promise<ItemEnvelope<ChatMessage>>,
  closeBatch: (id: string) => post(`/admin/batches/${id}/close`),
  assignRider: (id: string, riderId: string) =>
    post(`/admin/batches/${id}/assign-rider`, { riderId }),
  assignVendorDelivery: (id: string, vendorId: string) =>
    post(`/admin/batches/${id}/assign-vendor-delivery`, { vendorId }),
  reassignRider: (id: string, riderId: string) =>
    post(`/admin/batches/${id}/reassign-rider`, { riderId }),
  cancelBatchAssignment: (id: string) => post(`/admin/batches/${id}/cancel-assignment`),

  // Vendors
  getVendors: (q?: Query) => request<ListEnvelope<VendorListItem>>(`/admin/vendors${qsFor('people', q)}`),
  getVendor: (id: string) => request<ItemEnvelope<Vendor>>(`/admin/vendors/${id}`),
  createVendor: (body: { campusId: string; legalName: string; displayName: string; slug: string }) =>
    post('/admin/vendors', body),
  updateVendor: (id: string, body: Partial<{ displayName: string; description: string; phone: string; active: boolean }>) =>
    patch(`/admin/vendors/${id}`, body),
  approveVendor: (id: string) => post(`/admin/vendors/${id}/approve`),
  suspendVendor: (id: string) => post(`/admin/vendors/${id}/suspend`),
  activateVendor: (id: string) => post(`/admin/vendors/${id}/activate`),
  addVendorUser: (id: string, body: { userId: string; role: 'owner' | 'staff' }) =>
    post(`/admin/vendors/${id}/users`, body),
  getVendorPerformance: (id: string) =>
    request<ItemEnvelope<VendorPerformance>>(`/admin/vendors/${id}/performance`),
  getVendorInvitations: (id: string, q?: Query) =>
    request<ListEnvelope<VendorInvitation>>(`/admin/vendors/${id}/invitations${qs(q)}`),
  createVendorInvitation: (id: string, body: { email: string; role: 'owner' | 'staff'; expiresInHours?: number }) =>
    post(`/admin/vendors/${id}/invitations`, body) as Promise<ItemEnvelope<VendorInvitationCreated>>,

  // Vendor menu (admin-managed, per vendor)
  getVendorMenuMetadata: (id: string) =>
    request<ItemEnvelope<MenuMetadata>>(`/admin/vendors/${id}/menu-metadata`),
  getVendorMenuItems: (id: string) =>
    request<ListEnvelope<MenuItem>>(`/admin/vendors/${id}/menu-items`),
  createVendorMenuCategory: (id: string, body: { name: string; displayOrder?: number }) =>
    post(`/admin/vendors/${id}/menu-categories`, body) as Promise<ItemEnvelope<MenuCategory>>,
  createVendorMenuItem: (id: string, body: CreateMenuItemInput) =>
    post(`/admin/vendors/${id}/menu-items`, body) as Promise<ItemEnvelope<MenuItem>>,
  updateVendorMenuItem: (id: string, itemId: string, body: UpdateMenuItemInput) =>
    patch(`/admin/vendors/${id}/menu-items/${itemId}`, body) as Promise<ItemEnvelope<MenuItem>>,
  activateVendorMenuItem: (id: string, itemId: string) =>
    post(`/admin/vendors/${id}/menu-items/${itemId}/activate`) as Promise<ItemEnvelope<MenuItem>>,
  deactivateVendorMenuItem: (id: string, itemId: string) =>
    post(`/admin/vendors/${id}/menu-items/${itemId}/deactivate`) as Promise<ItemEnvelope<MenuItem>>,

  // Riders
  getRiders: (q?: Query) => request<ListEnvelope<RiderListItem>>(`/admin/riders${qsFor('people', q)}`),
  getRider: (id: string) => request<ItemEnvelope<Rider>>(`/admin/riders/${id}`),
  getRiderAssignments: (id: string) =>
    request<ListEnvelope<RiderAssignment>>(`/admin/riders/${id}/assignments`),
  getRiderSettlements: (id: string) =>
    request<ListEnvelope<SettlementListItem>>(`/admin/riders/${id}/settlements`),
  verifyRider: (id: string) => post(`/admin/riders/${id}/verify`),

  // Live map: rider positions and the pins ETAs are computed from.
  getRiderPositions: (q?: Query) =>
    request<ListEnvelope<RiderMapEntry>>(`/admin/map/riders${qs(q)}`),
  getMapPoints: (campusId: string) =>
    request<ListEnvelope<MapPoint>>(`/admin/map/campuses/${campusId}/points`),
  setMapPoint: (kind: MapPoint['kind'], id: string, coords: { latitude: number; longitude: number }) =>
    put(`/admin/map/${kind === 'location' ? 'locations' : 'vendors'}/${id}/coordinates`, coords) as Promise<ItemEnvelope<MapPoint>>,
  clearMapPoint: (kind: MapPoint['kind'], id: string) =>
    request<ItemEnvelope<MapPoint>>(`/admin/map/${kind === 'location' ? 'locations' : 'vendors'}/${id}/coordinates`, { method: 'DELETE' }),
  suspendRider: (id: string) => post(`/admin/riders/${id}/suspend`),
  activateRider: (id: string) => post(`/admin/riders/${id}/activate`),

  // Inventory
  getInventory: (q?: Query) => request<ListEnvelope<InventoryRow>>(`/admin/inventory${qsFor('inventory', q)}`),
  adjustInventory: (id: string, body: { delta: number; reason: string }) =>
    post(`/admin/inventory/${id}/adjustments`, body),
  updateInventory: (id: string, body: { quantityTotal: number }) =>
    patch(`/admin/inventory/${id}`, body),

  // Escalations
  getEscalations: (q?: Query) => request<ListEnvelope<EscalationListItem>>(`/admin/escalations${qsFor('escalations', q)}`),
  getEscalation: (id: string) => request<ItemEnvelope<Escalation>>(`/admin/escalations/${id}`),
  assignEscalation: (id: string, adminUserId: string) =>
    post(`/admin/escalations/${id}/assign`, { adminUserId }),
  requestEscalationEvidence: (id: string) => post(`/admin/escalations/${id}/request-evidence`),
  resolveEscalation: (id: string, resolution: string) =>
    post(`/admin/escalations/${id}/resolve`, { resolution }),
  refundEscalation: (id: string) => post(`/admin/escalations/${id}/refunds`),

  // Settlements
  getSettlements: (q?: Query) => request<ListEnvelope<SettlementListItem>>(`/admin/settlements${qsFor('settlements', q)}`),
  getSettlement: (id: string) => request<ItemEnvelope<Settlement>>(`/admin/settlements/${id}`),
  previewSettlement: (body: { beneficiaryType: BeneficiaryType; beneficiaryId: string; settlementDate: string }) =>
    post('/admin/settlements/preview', body),
  generateSettlement: (body: { beneficiaryType: BeneficiaryType; beneficiaryId: string; settlementDate: string }) =>
    post('/admin/settlements/generate', body),
  approveSettlement: (id: string) => post(`/admin/settlements/${id}/approve`),
  markSettlementPaid: (id: string, externalReference: string) =>
    post(`/admin/settlements/${id}/mark-paid`, { externalReference }),
  paySettlement: (id: string) =>
    request<ItemEnvelope<PayoutTransferRecord>>(`/admin/settlements/${id}/pay`, { method: 'POST' }),
  getSettlementPayoutAccount: (id: string) =>
    request<ItemEnvelope<PayoutDestination>>(`/admin/settlements/${id}/payout-account`),
  addSettlementAdjustment: (id: string, body: { amountKobo: number; description: string }) =>
    post(`/admin/settlements/${id}/adjustments`, body),

  // Payouts (v2 automation)
  getPayoutTransfers: (q?: Query) =>
    request<ListEnvelope<PayoutTransferListItem>>(`/admin/payout-transfers${qsFor('payouts', q)}`),
  getPayoutTransfer: (id: string) =>
    request<ItemEnvelope<PayoutTransferListItem>>(`/admin/payout-transfers/${id}`),
  reviewVendorPayoutAccount: (vendorId: string, body: { status: PayoutReviewStatus; failureReason?: string }) =>
    patch(`/admin/payout-accounts/vendor/${vendorId}/review`, body),
  reviewRiderPayoutAccount: (riderId: string, body: { status: PayoutReviewStatus; failureReason?: string }) =>
    patch(`/admin/payout-accounts/rider/${riderId}/review`, body),

  // Wallet oversight (v2)
  getWallets: (q?: Query) => request<ListEnvelope<AdminWallet>>(`/admin/wallets${qsFor('page', q)}`),
  getWalletLedger: (walletId: string, q?: Query) =>
    request<ListEnvelope<AdminWalletLedgerEntry>>(`/admin/wallets/${walletId}/ledger${qsFor('page', q)}`),
  adjustWallet: (walletId: string, body: { amountKobo: number; reason: string }) =>
    post(`/admin/wallets/${walletId}/adjust`, body),
  freezeWallet: (walletId: string, body: { frozen: boolean; reason?: string }) =>
    post(`/admin/wallets/${walletId}/freeze`, body),

  // Feature flags + test-mode cohort (super_admin only: admin:manage)
  getFeatureFlags: () => request<ListEnvelope<FeatureFlag>>('/admin/feature-flags'),
  setFeatureFlagMode: (key: string, mode: FeatureFlagMode) =>
    patch(`/admin/feature-flags/${encodeURIComponent(key)}`, { mode }) as Promise<ItemEnvelope<FeatureFlag>>,
  getFeatureTesters: () => request<ListEnvelope<FeatureTester>>('/admin/feature-testers'),
  addFeatureTester: (body: { subjectType: FeatureTesterSubjectType; subjectId: string; note?: string }) =>
    post('/admin/feature-testers', body) as Promise<ItemEnvelope<FeatureTester>>,
  removeFeatureTester: (testerId: string) =>
    request<ItemEnvelope<FeatureTester>>(`/admin/feature-testers/${testerId}`, { method: 'DELETE' }),

  // Platform settings (v2 wallet + fee model)
  getPlatformSettings: () => request<ItemEnvelope<PlatformSetting[]>>(`/admin/settings`),
  updatePlatformSetting: (body: { key: string; value: number }) =>
    patch('/admin/settings', body),

  // Reviews
  getReviews: (q?: Query) => request<ListEnvelope<Review>>(`/admin/reviews${qsFor('reviews', q)}`),
  moderateReview: (id: string, status: 'approved' | 'pending' | 'rejected') =>
    post(`/admin/reviews/${id}/moderate`, { status }),

  // Users
  getUsers: (q?: Query) => request<ListEnvelope<UserRecord>>(`/admin/users${qsFor('people', q)}`),
  getUser: (id: string) => request<ItemEnvelope<UserRecord>>(`/admin/users/${id}`),
  addUserNote: (id: string, body: { note: string }) =>
    post(`/admin/users/${id}/notes`, body),
  escalateUserIssue: (id: string, body: { reason: string }) =>
    post(`/admin/users/${id}/escalations`, body),
  markUserIssueResolved: (id: string, body: { note?: string }) =>
    post(`/admin/users/${id}/issues/resolve`, body),
  suspendUser: (id: string) => post(`/admin/users/${id}/suspend`),
  activateUser: (id: string) => post(`/admin/users/${id}/activate`),
  // Super-admin only. Anonymizes users with order history; hard-deletes the rest.
  deleteUser: (id: string) =>
    request<ItemEnvelope<DeleteUserResult>>(`/admin/users/${id}`, { method: 'DELETE' }),

  // Admin memberships (super_admin only)
  getAdminMemberships: (q?: Query) =>
    request<ListEnvelope<AdminMembership>>(`/admin/admin-memberships${qs(q)}`),
  // Grant by email (existing account, or a Supabase invite for a new one) or by userId.
  // The backend spells the read-only role 'readonly_admin'.
  createAdminMembership: (body: { email?: string; userId?: string; role: AdminMembership['role']; campusId?: string }) =>
    request<ItemEnvelope<AdminMembership>>('/admin/admin-memberships', {
      method: 'POST',
      body: { ...body, role: body.role === 'read_only_admin' ? 'readonly_admin' : body.role },
    }),
  revokeAdminMembership: (id: string) => post(`/admin/admin-memberships/${id}/revoke`),
  activateAdminMembership: (id: string) => post(`/admin/admin-memberships/${id}/activate`),

  // Analytics & audit
  getAnalytics: (q?: Query) => request<ItemEnvelope<AnalyticsData>>(`/admin/analytics${qsFor('analytics', q)}`),
  getAnalyticsInsights: (q?: Query) => request<ItemEnvelope<AnalyticsInsights>>(`/admin/analytics/insights${qsFor('analytics', q)}`),
  getReferralAnalytics: (q?: Query) => request<ItemEnvelope<ReferralAnalytics>>(`/admin/referrals/analytics${qsFor('referrals', q)}`),
  getAuditLogs: (q?: Query) => request<ListEnvelope<AuditLog>>(`/admin/audit-logs${qsFor('auditLogs', q)}`),
  };
}

export type AdminApi = ReturnType<typeof createAdminApi>;
