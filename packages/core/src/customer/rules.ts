/**
 * Customer business rules, ported from the mealuser web app (store.tsx, helpers.ts,
 * CartView.tsx) so the phone app behaves exactly like the web app.
 */
import type {
  Cart,
  CartItem,
  DeliveryLocation,
  DeliverySlot,
  OrderPayload,
  OrderPaymentStatus,
  OrderStatus,
  OrderSummary,
  PaymentMethod,
  PaymentSnapshot,
} from './types';

export const MAX_ITEM_QUANTITY = 99;
/** Local estimate only; the server quote is authoritative. */
export const ESTIMATED_DELIVERY_FEE_KOBO = 20000;
/** Orders above this need the large-order surcharge accepted (web: MAX_ORDER_TOTAL_KOBO). */
export const STANDARD_ORDER_CAP_KOBO = 249000;

// ---- Time (Lagos, UTC+1, no DST) ----
function lagosNow(): { date: string; minutes: number } {
  const d = new Date(Date.now() + 60 * 60 * 1000);
  const date = d.toISOString().slice(0, 10);
  return { date, minutes: d.getUTCHours() * 60 + d.getUTCMinutes() };
}

export const slotTime = (s: Pick<DeliverySlot, 'deliveryTime'>) => (s.deliveryTime || '').slice(0, 5);
export const slotLabel = (s: Pick<DeliverySlot, 'name' | 'deliveryTime'>) => {
  const t = slotTime(s);
  return s.name ? `${s.name}${t ? ` (${t})` : ''}` : t;
};

/**
 * Whether a slot still takes orders for a date. Uses the backend's verdict when the
 * slots were fetched with ?date=, else the web rule: future dates are open, past dates
 * are closed, and today needs at least the slot's cutoff (default 60 min) to go.
 */
export function isSlotOpen(slot: DeliverySlot, date: string): boolean {
  if (slot.acceptingOrders === true || slot.acceptingOrders === false) {
    if (slot.orderingCutoffAt) return slot.acceptingOrders && Date.now() < Date.parse(slot.orderingCutoffAt);
    return slot.acceptingOrders;
  }
  const now = lagosNow();
  if (date > now.date) return true;
  if (date < now.date) return false;
  const [h, m] = slotTime(slot).split(':').map((n) => parseInt(n, 10));
  if (Number.isNaN(h)) return true;
  const cutoff = slot.cutoffMinutes > 0 ? slot.cutoffMinutes : 60;
  return h * 60 + (m || 0) - now.minutes >= cutoff;
}

export function sortSlots(slots: DeliverySlot[]): DeliverySlot[] {
  return [...slots].sort(
    (a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0) || slotTime(a).localeCompare(slotTime(b)),
  );
}

/** Default slot: the first one still open for the date, else the first one. */
export function defaultSlotId(slots: DeliverySlot[], date: string): string | undefined {
  const sorted = sortSlots(slots);
  return (sorted.find((s) => isSlotOpen(s, date)) ?? sorted[0])?.id;
}

export const isHostel = (loc?: DeliveryLocation | null) => String(loc?.type ?? '').toLowerCase() === 'hostel';

// ---- Cart ----
export function cartCount(cart: Cart | null): number {
  return cart ? cart.items.reduce((n, it) => n + it.quantity, 0) : 0;
}
export function cartSubtotal(cart: Cart | null): number {
  return cart ? cart.items.reduce((n, it) => n + it.priceKobo * it.quantity, 0) : 0;
}
export const lineKey = (it: Pick<CartItem, 'menuItemId' | 'soupOptionId'>) => `${it.menuItemId}:${it.soupOptionId ?? ''}`;

export function buildOrderPayload(args: {
  cart: Cart;
  campusId: string;
  locationId: string;
  promotionCode?: string;
  roomNumber?: string;
  acceptLargeOrderSurcharge?: boolean;
  pointDelivery?: boolean;
  paymentMethod?: PaymentMethod;
}): OrderPayload {
  // Strict whitelist on the backend: any extra field is a 400. Keep this minimal.
  const p: OrderPayload = {
    campusId: args.campusId,
    vendorId: args.cart.vendorId,
    serviceDate: args.cart.serviceDate,
    deliverySlotId: args.cart.deliverySlotId,
    locationId: args.locationId,
    items: args.cart.items.map((it) => ({
      menuItemId: it.menuItemId,
      quantity: it.quantity,
      ...(it.soupOptionId ? { soupOptionId: it.soupOptionId } : {}),
    })),
  };
  if (args.promotionCode?.trim()) p.promotionCode = args.promotionCode.trim();
  if (args.roomNumber?.trim()) p.roomNumber = args.roomNumber.trim();
  if (args.acceptLargeOrderSurcharge) p.acceptLargeOrderSurcharge = true;
  if (args.pointDelivery) p.pointDelivery = true;
  if (args.paymentMethod) p.paymentMethod = args.paymentMethod;
  return p;
}

// ---- Payment ----
/** True once the gateway recorded a successful charge, whatever the order status says. */
export function isPaymentConfirmed(p?: PaymentSnapshot | null): boolean {
  if (!p) return false;
  const s = String(p.status || '').toLowerCase();
  return (
    s === 'success' || s === 'successful' || s === 'paid' || !!p.paidAt || !!p.verifiedAt ||
    (typeof p.paidAmountKobo === 'number' && p.paidAmountKobo > 0)
  );
}

export type PaymentVerdict = 'paid' | 'failed' | 'pending';
export function paymentVerdict(data: OrderPaymentStatus | null | undefined): PaymentVerdict {
  if (!data) return 'pending';
  const confirmed = isPaymentConfirmed(data.payment);
  if (confirmed) return 'paid';
  const st = String(data.orderStatus || '').toLowerCase() as OrderStatus;
  if (st !== 'pending_payment' && st !== 'cancelled' && st !== 'expired') return 'paid';
  const pay = String(data.payment?.status || '').toLowerCase();
  if (st === 'cancelled' || pay === 'failed') return 'failed';
  return 'pending';
}

/**
 * What to show for an order. A webhook can land after the payment window, leaving a
 * paid order reading "expired": a confirmed payment wins.
 */
export function displayStatus(o: Pick<OrderSummary, 'orderStatus'> & { latestPayment?: PaymentSnapshot | null }): OrderStatus {
  const s = String(o.orderStatus || '').toLowerCase() as OrderStatus;
  if (s === 'expired' && isPaymentConfirmed(o.latestPayment)) return 'paid';
  return s;
}

export const canPay = (s: OrderStatus) => s === 'pending_payment';
export const isActiveOrder = (s: OrderStatus) => s === 'pending_payment' || s === 'paid' || s === 'ready' || s === 'out_for_delivery';
export const isDoneOrder = (s: OrderStatus) => s === 'delivered' || s === 'administratively_completed';

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending_payment: 'Awaiting payment',
  paid: 'Preparing',
  ready: 'Packed & ready',
  out_for_delivery: 'On the way',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  expired: 'Expired',
  refunded: 'Refunded',
  administratively_completed: 'Completed',
};

export const STATUS_TONE: Record<OrderStatus, 'warning' | 'info' | 'success' | 'danger' | 'neutral'> = {
  pending_payment: 'warning',
  paid: 'info',
  ready: 'info',
  out_for_delivery: 'info',
  delivered: 'success',
  cancelled: 'danger',
  expired: 'neutral',
  refunded: 'neutral',
  administratively_completed: 'success',
};

export interface TimelineStep {
  key: string;
  title: string;
  description: string;
  at?: string | null;
  state: 'done' | 'current' | 'todo';
}

/** The customer's view of an order's journey, like the web's STATUS_TITLES timeline. */
export function orderTimeline(o: OrderSummary): TimelineStep[] {
  const s = displayStatus(o);
  const order: OrderStatus[] = ['pending_payment', 'paid', 'ready', 'out_for_delivery', 'delivered'];
  const steps: Omit<TimelineStep, 'state'>[] = [
    { key: 'pending_payment', title: 'Order placed', description: 'Waiting for payment confirmation.', at: o.createdAt },
    { key: 'paid', title: 'Payment confirmed', description: 'The kitchen is preparing your meal.', at: o.paidAt },
    { key: 'ready', title: 'Packed & ready', description: 'Packed and waiting for the rider.', at: o.readyAt },
    { key: 'out_for_delivery', title: 'On the way', description: 'Your rider is bringing it to you.' },
    { key: 'delivered', title: 'Delivered', description: 'Enjoy your meal!', at: o.deliveredAt },
  ];
  let idx = order.indexOf(s);
  if (s === 'administratively_completed') idx = order.length - 1;
  if (idx < 0) {
    // cancelled / refunded / expired: show what happened up to payment, then the end state.
    const paid = !!o.paidAt;
    const base = steps.slice(0, paid ? 2 : 1).map((x) => ({ ...x, state: 'done' as const }));
    return [
      ...base,
      { key: s, title: STATUS_LABEL[s] ?? s, description: endDescription(s), at: o.updatedAt, state: 'current' },
    ];
  }
  return steps.map((x, i) => ({
    ...x,
    state: i < idx ? 'done' : i === idx ? (s === 'delivered' || s === 'administratively_completed' ? 'done' : 'current') : 'todo',
  }));
}

function endDescription(s: OrderStatus): string {
  if (s === 'cancelled') return 'This order was cancelled.';
  if (s === 'refunded') return 'A refund was processed for this order.';
  if (s === 'expired') return 'The payment window closed before payment was confirmed.';
  return '';
}

// ---- Support ----
export const ESCALATION_CATEGORIES: { value: string; label: string }[] = [
  { value: 'NON_DELIVERY', label: 'Order not delivered' },
  { value: 'INCOMPLETE_OR_WRONG_FOOD', label: 'Missing or wrong items' },
  { value: 'QUALITY', label: 'Food quality' },
  { value: 'PACKAGING', label: 'Packaging' },
  { value: 'DELAY', label: 'Late delivery' },
  { value: 'OTHER', label: 'Something else' },
];

export function ledgerLabel(entryType: string): string {
  const t = String(entryType || '').toLowerCase();
  if (t.includes('topup') || t.includes('top_up')) return 'Top-up';
  if (t.includes('dedicated') || t.includes('transfer')) return 'Bank transfer';
  if (t.includes('refund')) return 'Refund';
  if (t.includes('order') || t.includes('debit') || t.includes('payment')) return 'Order payment';
  if (t.includes('referral') || t.includes('reward') || t.includes('bonus')) return 'Reward';
  if (t.includes('adjust')) return 'Adjustment';
  return t ? t.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) : 'Wallet';
}

/** Rough phone check matching the backend (+ or digit, then 6–24 digits/spaces/()-). */
export const PHONE_PATTERN = /^[+0-9][0-9 ()-]{6,24}$/;

/** Nigerian local numbers to +234 (web OnboardingView does the same). */
export function toInternationalPhone(input: string): string {
  const v = input.trim().replace(/\s+/g, '');
  if (v.startsWith('+')) return v;
  if (/^0\d{10}$/.test(v)) return `+234${v.slice(1)}`;
  if (/^234\d{10}$/.test(v)) return `+${v}`;
  return v;
}
