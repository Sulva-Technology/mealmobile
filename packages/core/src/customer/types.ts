/**
 * Customer types, matched to the backend DTOs (mealdirectbackend src/modules/*).
 * Order statuses are the backend's lower-case values, not the web app's upper-case copy.
 */

export type OrderStatus =
  | 'pending_payment'
  | 'paid'
  | 'ready'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled'
  | 'expired'
  | 'refunded'
  | 'administratively_completed';

export type PaymentStatus = 'abandoned' | 'failed' | 'initialized' | 'pending' | 'refunded' | 'successful';

export interface Campus {
  id: string;
  name: string;
  slug: string;
  timezone?: string;
  active?: boolean;
}

export interface CampusMembership {
  id: string;
  campusId: string;
  campusName: string;
  campusSlug: string;
  active: boolean;
}

export interface DeliveryLocation {
  id: string;
  campusId: string;
  zoneId?: string;
  zoneName: string;
  name: string;
  type: string; // 'hostel' | 'department' | ...
  deliveryInstructions?: string | null;
  displayOrder?: number;
}

export interface DeliverySlot {
  id: string;
  campusId: string;
  name: string;
  deliveryTime: string; // "12:00:00"
  cutoffMinutes: number;
  displayOrder?: number;
  /** Only when fetched with ?date= */
  orderingCutoffAt?: string | null;
  acceptingOrders?: boolean | null;
}

export interface SoupOption {
  id: string;
  name: string;
}

export interface CatalogVendor {
  id: string;
  campusId: string;
  displayName: string;
  slug: string;
  description: string | null;
  logoUrl: string | null;
  kitchenLocation: string | null;
  defaultDeliveryMode?: string;
  soupOptions: SoupOption[];
  active?: boolean;
  status?: string;
}

export interface MenuItem {
  id: string;
  vendorId: string;
  categoryId: string | null;
  categoryName: string | null;
  unitCode?: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  priceKobo: number;
  remainingQuantity: number | null;
  countsTowardSpoonLimit?: boolean;
  requiresSoup: boolean;
}

export interface ProfileRecord {
  id: string;
  email: string | null;
  firstName?: string | null;
  lastName?: string | null;
  displayName: string | null;
  phoneNumber: string | null;
  gender?: string | null;
  avatarUrl: string | null;
  accountStatus?: string;
  defaultCampusId: string | null;
  defaultLocationId: string | null;
  onboardingCompleted: boolean;
  onboardingCompletedAt?: string | null;
  createdAt?: string;
}

export interface MeSession {
  profile?: ProfileRecord;
  roles?: string[];
  campuses?: CampusMembership[];
}

export interface SignedUploadTarget {
  uploadUrl: string;
  token?: string;
  key: string;
}

// ---- Cart + orders ----
export interface CartItem {
  menuItemId: string;
  quantity: number;
  name: string;
  priceKobo: number;
  imageUrl?: string | null;
  soupOptionId?: string;
  soupName?: string;
}

export interface Cart {
  vendorId: string;
  vendorName: string;
  items: CartItem[];
  serviceDate: string; // YYYY-MM-DD
  deliverySlotId: string;
}

export type PaymentMethod = 'wallet' | 'paystack';

export interface OrderPayload {
  campusId: string;
  vendorId: string;
  serviceDate: string;
  deliverySlotId: string;
  locationId: string;
  items: { menuItemId: string; quantity: number; soupOptionId?: string }[];
  promotionCode?: string;
  roomNumber?: string;
  acceptLargeOrderSurcharge?: boolean;
  pointDelivery?: boolean;
  paymentMethod?: PaymentMethod;
}

export interface QuoteItem {
  menuItemId: string;
  name: string;
  quantity: number;
  remainingQuantity: number;
  unitPriceKobo: number;
  lineTotalKobo: number;
}

export interface OrderQuote {
  currency: string;
  foodSubtotalKobo: number;
  deliveryFeeKobo: number;
  serviceFeeKobo: number;
  discountKobo: number;
  largeOrderSurchargeKobo: number;
  exceedsStandardCap: boolean;
  totalKobo: number;
  items: QuoteItem[];
}

export interface DeliveryHandoff {
  code: string;
  instruction: string;
}

export interface CreatedOrder {
  orderId: string;
  deliveryHandoff: DeliveryHandoff | null;
}

export interface OrderItem {
  id: string;
  menuItemId: string;
  itemName: string;
  unitPriceKobo: number;
  quantity: number;
  lineTotalKobo: number;
  soupOptionId: string | null;
  soupName: string | null;
}

export interface PaymentSnapshot {
  id: string;
  provider: string;
  providerReference: string;
  status: PaymentStatus;
  expectedAmountKobo: number;
  paidAmountKobo: number | null;
  currency: string;
  initializedAt: string;
  verifiedAt: string | null;
  paidAt: string | null;
}

export interface OrderSummary {
  id: string;
  orderNumber: string;
  campusId: string;
  vendorId: string;
  vendorDisplayName: string;
  serviceDate: string;
  deliverySlotId: string;
  deliverySlotName: string;
  locationId: string;
  locationName: string;
  orderStatus: OrderStatus;
  specialInstructions: string | null;
  roomNumber: string | null;
  foodSubtotalKobo: number;
  deliveryFeeKobo: number;
  serviceFeeKobo: number;
  discountKobo: number;
  largeOrderSurchargeKobo: number;
  totalKobo: number;
  currency: string;
  createdAt: string;
  updatedAt: string;
  paidAt: string | null;
  deliveredAt: string | null;
  readyAt: string | null;
  pointDelivery: boolean;
  deliveryCode?: string | null;
  deliveryHandoff?: DeliveryHandoff | null;
  batchId?: string | null;
}

export interface OrderDetail extends OrderSummary {
  items: OrderItem[];
  latestPayment: PaymentSnapshot | null;
}

export interface OrderPaymentStatus {
  orderId: string;
  orderStatus: OrderStatus;
  payment: PaymentSnapshot | null;
}

export interface PaystackInit {
  authorizationUrl: string;
  accessCode?: string;
  reference?: string;
}

export type TrackingPhase = 'awaiting_payment' | 'preparing' | 'awaiting_pickup' | 'on_the_way' | 'delivered' | 'closed';

export interface OrderTracking {
  orderId: string;
  orderNumber: string;
  orderStatus: string;
  phase: TrackingPhase;
  destination: { locationId: string; name: string; latitude: number | null; longitude: number | null };
  rider: {
    displayName: string;
    latitude: number | null;
    longitude: number | null;
    headingDegrees: number | null;
    lastSeenAt: string | null;
    stale: boolean;
  } | null;
  stopsBeforeYou: number | null;
  distanceMeters: number | null;
  etaAt: string | null;
  etaMinutes: number | null;
  computedAt: string;
}

export interface Escalation {
  id: string;
  orderId: string;
  category: string;
  description: string;
  status: 'open' | 'investigating' | 'resolved' | 'rejected' | string;
  resolution: string | null;
  openedAt: string;
  resolvedAt: string | null;
  createdAt: string;
}

export interface PromoResult {
  valid: boolean;
  discountKobo: number;
  message?: string;
}

export interface MyReferral {
  code: string;
  referredCount: number;
}

// ---- Wallet ----
export interface DedicatedAccount {
  accountNumber: string;
  accountName: string;
  bankName: string;
  bankSlug: string;
  status: string;
}

export interface Wallet {
  balanceKobo: number;
  currency: string;
  status: string; // active | frozen
  minTopupKobo: number;
  maxBalanceKobo: number;
  dedicatedAccountFeeBps?: number;
  dedicatedAccountFeeCapKobo?: number;
  dedicatedAccount: DedicatedAccount | null;
  dedicatedAccountStatus?: string;
  dedicatedAccountError?: string | null;
}

export interface WalletLedgerEntry {
  id: string;
  entryType: string;
  amountKobo: number;
  balanceAfterKobo: number;
  orderId: string | null;
  orderNumber: string | null;
  providerReference: string | null;
  reason: string | null;
  createdAt: string;
}

export interface TopupQuote {
  amountKobo: number;
  feeKobo: number;
  chargeKobo: number;
}

export interface TopupCheckout extends TopupQuote {
  reference: string;
  authorizationUrl: string;
  accessCode: string;
}

export interface WhatsAppLinkStatus {
  linked: boolean;
  maskedNumber?: string;
  linkedAt?: string;
}

// ---- Notifications + chat ----
export interface NotificationRecord {
  id: string;
  eventType: string;
  aggregateType: string;
  aggregateId: string;
  title: string;
  body: string;
  linkPath?: string | null;
  readAt?: string | null;
  createdAt: string;
}

export interface NotificationPreferences {
  inAppEnabled: boolean;
  pushEnabled: boolean;
  promotionalPushEnabled?: boolean;
  emailEnabled: boolean;
  orderUpdates: boolean;
  paymentUpdates: boolean;
  deliveryUpdates: boolean;
  escalationUpdates: boolean;
  batchChatEnabled?: boolean;
}

export type ChatSenderRole = 'rider' | 'customer' | 'vendor' | 'admin';

export interface ChatMessage {
  id: string;
  batchId: string;
  senderUserId: string;
  senderLabel: string;
  senderRole: ChatSenderRole;
  body: string;
  kind: 'text' | 'location';
  latitude: number | null;
  longitude: number | null;
  createdAt: string;
  mine: boolean;
}

export interface ChatStatus {
  open: boolean;
  expiresAt: string | null;
  canPost: boolean;
}

export interface Page<T> {
  data: T[];
  pagination?: { hasMore: boolean; limit: number; nextCursor?: string };
}
