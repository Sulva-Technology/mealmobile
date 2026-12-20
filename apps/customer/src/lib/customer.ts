import Constants from 'expo-constants';
import { Platform } from 'react-native';
import * as SecureStoreNative from 'expo-secure-store';
import { useQuery } from '@tanstack/react-query';
import { todayISO } from '@mealdirect/core';
import {
  getMe,
  getWallet,
  listCampuses,
  listDeliverySlots,
  listLocations,
  type ProfileRecord,
} from '@mealdirect/core/customer';

export const API_URL: string =
  (Constants.expoConfig?.extra as { apiUrl?: string } | undefined)?.apiUrl ?? 'https://api.mealdirectly.com/v1';

export const cqk = {
  me: () => ['customer', 'me'] as const,
  campuses: () => ['customer', 'campuses'] as const,
  locations: (campusId: string) => ['customer', 'locations', campusId] as const,
  slots: (campusId: string, date: string) => ['customer', 'slots', campusId, date] as const,
  vendors: (campusId: string) => ['customer', 'vendors', campusId] as const,
  vendor: (id: string) => ['customer', 'vendor', id] as const,
  menu: (vendorId: string, date: string, slotId: string) => ['customer', 'menu', vendorId, date, slotId] as const,
  orders: () => ['customer', 'orders'] as const,
  ordersView: (view: string) => ['customer', 'orders', view] as const,
  order: (id: string) => ['customer', 'order', id] as const,
  tracking: (id: string) => ['customer', 'tracking', id] as const,
  escalations: (id: string) => ['customer', 'escalations', id] as const,
  wallet: () => ['customer', 'wallet'] as const,
  ledger: () => ['customer', 'wallet', 'ledger'] as const,
  referral: () => ['customer', 'referral'] as const,
  whatsapp: () => ['customer', 'whatsapp'] as const,
  notifications: () => ['customer', 'notifications'] as const,
  prefs: () => ['customer', 'notification-prefs'] as const,
  chat: (batchId: string) => ['customer', 'chat', batchId] as const,
  quote: (key: string) => ['customer', 'quote', key] as const,
};

/** The signed-in customer's profile; onboarding is done once a campus and location are saved. */
export function useMe() {
  const q = useQuery({ queryKey: cqk.me(), queryFn: getMe });
  const profile: ProfileRecord | undefined = q.data?.profile;
  const membership = q.data?.campuses?.find((m) => m.active) ?? q.data?.campuses?.[0];
  const campusId = profile?.defaultCampusId || membership?.campusId || '';
  const onboarded = !!profile && (profile.onboardingCompleted || !!profile.onboardingCompletedAt) && !!campusId;
  return { ...q, profile, campusId, onboarded };
}

export function firstName(p?: ProfileRecord | null): string {
  const n = (p?.firstName || p?.displayName || '').trim();
  return n.split(/\s+/)[0] || '';
}

export function useCampuses() {
  return useQuery({ queryKey: cqk.campuses(), queryFn: listCampuses, staleTime: 10 * 60_000 });
}

export function useLocations(campusId?: string) {
  return useQuery({
    queryKey: cqk.locations(campusId ?? ''),
    queryFn: () => listLocations(campusId!),
    enabled: !!campusId,
    staleTime: 10 * 60_000,
  });
}

export function useSlots(campusId: string | undefined, date: string) {
  return useQuery({
    queryKey: cqk.slots(campusId ?? '', date),
    queryFn: () => listDeliverySlots(campusId!, date),
    enabled: !!campusId,
    staleTime: 60_000,
  });
}

export function useWallet(enabled = true) {
  return useQuery({ queryKey: cqk.wallet(), queryFn: getWallet, enabled, retry: false });
}

/** Ordering is same-day or up to a week ahead (web uses a free date picker from today). */
export const MAX_DAYS_AHEAD = 7;
export const today = () => todayISO();

// ---- Small key/value store (cart, choices). SecureStore on the phone, localStorage on web previews.
export const kv =
  Platform.OS === 'web'
    ? {
        get: async (k: string) => globalThis.localStorage?.getItem(k) ?? null,
        set: async (k: string, v: string) => globalThis.localStorage?.setItem(k, v),
        del: async (k: string) => globalThis.localStorage?.removeItem(k),
      }
    : {
        get: (k: string) => SecureStoreNative.getItemAsync(k),
        set: (k: string, v: string) => SecureStoreNative.setItemAsync(k, v),
        del: (k: string) => SecureStoreNative.deleteItemAsync(k),
      };
