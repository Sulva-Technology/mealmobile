import { useMemo } from 'react';
import { useQueries } from '@tanstack/react-query';
import { formatClock } from '@mealdirect/core';
import type { CampusLocation, DeliverySlot, Zone } from '@mealdirect/core/admin';
import { useAdmin, useAdminApi } from './admin';

const FIVE_MIN = 5 * 60 * 1000;

export type SlotInfo = { name: string; time: string; sort: string };

/**
 * Turns the IDs on order/batch rows (locationId, zoneId, deliverySlotId) into
 * labels, from the campus config endpoints. Same query keys as the campus
 * screens so the cache is shared. Mirrors the web's useDispatchRef.
 */
export function useDispatchRef() {
  const api = useAdminApi();
  const { campuses } = useAdmin();
  const ids = campuses.map((c) => c.id);
  const locationQs = useQueries({
    queries: ids.map((id) => ({ queryKey: ['locations', id], queryFn: () => api.getLocations(id, { limit: 100 }), staleTime: FIVE_MIN })),
  });
  const zoneQs = useQueries({
    queries: ids.map((id) => ({ queryKey: ['zones', id], queryFn: () => api.getZones(id, { limit: 100 }), staleTime: FIVE_MIN })),
  });
  const slotQs = useQueries({
    queries: ids.map((id) => ({ queryKey: ['delivery-slots', id], queryFn: () => api.getDeliverySlots(id, { limit: 100 }), staleTime: FIVE_MIN })),
  });
  const locations = locationQs.flatMap((q) => q.data?.data ?? []);
  const zones = zoneQs.flatMap((q) => q.data?.data ?? []);
  const slots = slotQs.flatMap((q) => q.data?.data ?? []);
  const key = [...locationQs, ...zoneQs, ...slotQs].map((q) => q.dataUpdatedAt).join(',');

  return useMemo(() => {
    const locMap = new Map<string, CampusLocation>(locations.map((l) => [l.id, l]));
    const zoneMap = new Map<string, Zone>(zones.map((z) => [z.id, z]));
    const slotMap = new Map<string, DeliverySlot>(slots.map((s) => [s.id, s]));
    return {
      locationLabel: (id?: string | null): string | null => {
        if (!id) return null;
        const l = locMap.get(id);
        if (!l) return null;
        return l.zoneCode ? `${l.zoneCode} · ${l.name}` : l.name;
      },
      zoneLabel: (id?: string | null): string | null => (id ? zoneMap.get(id)?.name ?? null : null),
      slotTime: (id?: string | null): string | null => {
        if (!id) return null;
        const s = slotMap.get(id);
        return s ? formatClock(s.deliveryTime) : null;
      },
      slotInfo: (id?: string | null): SlotInfo => {
        if (!id) return { name: 'No delivery slot', time: '', sort: '99:99' };
        const s = slotMap.get(id);
        if (!s) return { name: `Slot ${id.slice(0, 8)}`, time: '', sort: '98:98' };
        return { name: s.name, time: formatClock(s.deliveryTime), sort: s.deliveryTime };
      },
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}
