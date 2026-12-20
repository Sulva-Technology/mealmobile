import Constants from 'expo-constants';
import { Linking } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { ApiError } from '@mealdirect/core';
import {
  getAssignment, getMeSession, getRiderProfile, listAssignments, type RiderAssignmentDetail, type RiderProfile,
} from '@mealdirect/core/rider';

export const API_URL: string =
  (Constants.expoConfig?.extra as { apiUrl?: string } | undefined)?.apiUrl ?? 'https://api.mealdirectly.com/v1';

export const rqk = {
  profile: () => ['rider', 'profile'] as const,
  me: () => ['rider', 'me'] as const,
  assignments: () => ['rider', 'assignments'] as const,
  queue: () => ['rider', 'assignments', 'queue'] as const,
  work: () => ['rider', 'assignments', 'work'] as const,
  assignment: (id: string) => ['rider', 'assignment', id] as const,
  route: (id: string) => ['rider', 'route', id] as const,
  earnings: (range: string) => ['rider', 'earnings', range] as const,
  settlements: () => ['rider', 'settlements'] as const,
  settlement: (id: string) => ['rider', 'settlement', id] as const,
  withdrawal: () => ['rider', 'withdrawal-balance'] as const,
  payoutAccount: () => ['rider', 'payout-account'] as const,
  notifications: () => ['rider', 'notifications'] as const,
  prefs: () => ['rider', 'notification-prefs'] as const,
  chat: (batchId: string) => ['rider', 'chat', batchId] as const,
};

export class NeedsOnboarding extends Error {
  constructor() {
    super('Rider profile not set up yet.');
  }
}

/**
 * The signed-in rider. A 404 from /rider/profile means no rider record yet
 * (onboarding). A 403 right after onboarding can mean the token has no rider
 * claim yet, so /me is checked before giving up, like the web app.
 */
async function loadProfile(): Promise<RiderProfile> {
  try {
    return await getRiderProfile();
  } catch (e) {
    if (!(e instanceof ApiError) || ![403, 404].includes(e.status)) throw e;
    const me = await getMeSession().catch(() => null);
    const p = me?.riderProfiles?.[0];
    if (p) return p;
    if (e.status === 404 || (me && !me.riderProfiles?.length && me.roles?.includes('rider'))) throw new NeedsOnboarding();
    throw e;
  }
}

export function useRider() {
  const q = useQuery({
    queryKey: rqk.profile(),
    queryFn: loadProfile,
    refetchInterval: (query) => (query.state.data && query.state.data.status === 'pending' ? 30_000 : false),
  });
  const p = q.data;
  return { ...q, profile: p, isVerified: p?.status === 'verified' && p.active !== false };
}

export const ACTIVE: string[] = ['assigned', 'accepted', 'arrived_at_vendor', 'picked_up'];
export const QUEUE: string[] = ['assigned', 'accepted', 'arrived_at_vendor'];
const ORDER_VISIBLE = ['out_for_delivery', 'arrived_at_customer', 'delivered', 'confirmed', 'disputed'];
export const DONE_ORDER = ['delivered', 'confirmed', 'administratively_completed'];

export async function loadQueue(): Promise<RiderAssignmentDetail[]> {
  const { data } = await listAssignments({ limit: 50 });
  return Promise.all(data.filter((a) => QUEUE.includes(a.status)).map((a) => getAssignment(a.id)));
}

export async function loadWork(): Promise<RiderAssignmentDetail[]> {
  const { data } = await listAssignments({ limit: 50 });
  const visible = data.filter((a) => ACTIVE.includes(a.status) || a.status === 'completed');
  const details = await Promise.all(visible.map((a) => getAssignment(a.id)));
  return details.filter((a) => ACTIVE.includes(a.status) || a.orders.some((o) => ORDER_VISIBLE.includes(o.orderStatus)));
}

export const openMaps = (query: string) =>
  void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`);
export const openMapsAt = (lat: number, lng: number) => void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`);
export const callPhone = (phone?: string | null) => {
  const n = (phone ?? '').replace(/[^0-9+]/g, '');
  if (n) void Linking.openURL(`tel:${n}`);
};

export const ISSUE_CATEGORIES = [
  { value: 'vendor_delay', label: 'Vendor delay' },
  { value: 'customer_unavailable', label: 'Customer unavailable' },
  { value: 'wrong_address_location', label: 'Wrong address/location' },
  { value: 'wrong_item_package', label: 'Wrong item/package' },
  { value: 'customer_dispute', label: 'Customer dispute' },
  { value: 'unsafe_delivery_situation', label: 'Unsafe delivery situation' },
  { value: 'app_issue', label: 'App issue' },
  { value: 'payment_order_mismatch', label: 'Payment/order mismatch' },
  { value: 'other', label: 'Other' },
];
