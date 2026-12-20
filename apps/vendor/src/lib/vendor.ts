import Constants from 'expo-constants';
import { useQuery } from '@tanstack/react-query';
import { meApi, profileApi, qk } from '@mealdirect/core/vendor';

export const API_URL: string =
  (Constants.expoConfig?.extra as { apiUrl?: string } | undefined)?.apiUrl ?? 'https://api.mealdirectly.com/v1';

/** Vendor profile, polled while approval is pending so approval shows up by itself. */
export function useProfile() {
  const q = useQuery({
    queryKey: qk.profile(),
    queryFn: profileApi.get,
    refetchInterval: (query) => (query.state.data && query.state.data.status !== 'approved' ? 20_000 : false),
  });
  return { ...q, profile: q.data, isApproved: q.data?.status === 'approved' };
}

/** Owner or staff. Fails to least privilege (staff) until /me confirms owner. */
export function useVendorRole() {
  const { profile } = useProfile();
  const q = useQuery({ queryKey: qk.me(), queryFn: meApi.get, staleTime: 5 * 60_000 });
  const membership = q.data?.vendorMemberships?.find((m) => m.vendorId === profile?.id) ?? q.data?.vendorMemberships?.[0];
  return { role: membership?.role === 'owner' ? ('owner' as const) : ('staff' as const), isOwner: membership?.role === 'owner', isLoading: q.isLoading };
}

export const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const DAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const LOCK_HINT = 'Available once Meal Direct approves your store.';
