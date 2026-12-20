import { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, ChevronRight, Clock, Store } from 'lucide-react-native';
import { formatKobo, titleize, todayISO, type Query } from '@mealdirect/core';
import { ORDER_STATUSES, type OrderListItem } from '@mealdirect/core/admin';
import {
  Badge, Button, DateStepper, Empty, ErrorView, FilterBar, Loading, SearchField, SelectField, fonts, font, radius, space,
  useDebounced, useTheme,
} from '@mealdirect/ui';
import { useAdmin, useAdminApi } from '@/lib/admin';
import { useDispatchRef } from '@/lib/dispatch';
import { CampusPicker } from '@/components/CampusPicker';

/** Walk the cursor to the end so grouping sees the whole day (same as web). */
const MAX_PAGES = 20;

type SlotGroup = { key: string; slotId: string | null; orders: OrderListItem[]; totalKobo: number };
type VendorGroup = { key: string; vendorName: string; slots: SlotGroup[]; orderCount: number; totalKobo: number; newCount: number };

export default function Orders() {
  const api = useAdminApi();
  const router = useRouter();
  const { c } = useTheme();
  const { scopeCampusId } = useAdmin();
  const ref = useDispatchRef();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [date, setDate] = useState(todayISO());
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const debounced = useDebounced(search.trim());

  const params: Query = { campusId: scopeCampusId ?? undefined, status: status || undefined, date: date || undefined, search: debounced || undefined };
  const query = useQuery({
    queryKey: ['orders-all', params],
    queryFn: async () => {
      const out: OrderListItem[] = [];
      let cursor: string | undefined;
      for (let page = 0; page < MAX_PAGES; page++) {
        const env = await api.getOrders({ ...params, limit: 100, cursor });
        out.push(...env.data);
        if (!env.pagination?.hasMore || !env.pagination.nextCursor) break;
        cursor = env.pagination.nextCursor;
      }
      return out;
    },
  });
  const orders = useMemo(() => query.data ?? [], [query.data]);

  const groups = useMemo<VendorGroup[]>(() => {
    const byVendor = new Map<string, VendorGroup>();
    for (const o of orders) {
      let vg = byVendor.get(o.vendorId);
      if (!vg) {
        vg = { key: `v:${o.vendorId}`, vendorName: o.vendorDisplayName, slots: [], orderCount: 0, totalKobo: 0, newCount: 0 };
        byVendor.set(o.vendorId, vg);
      }
      const slotId = o.deliverySlotId ?? null;
      const sk = `s:${o.vendorId}:${slotId ?? 'none'}`;
      let sg = vg.slots.find((g) => g.key === sk);
      if (!sg) {
        sg = { key: sk, slotId, orders: [], totalKobo: 0 };
        vg.slots.push(sg);
      }
      sg.orders.push(o);
      sg.totalKobo += o.totalKobo;
      vg.orderCount += 1;
      vg.totalKobo += o.totalKobo;
      if (o.orderStatus === 'paid') vg.newCount += 1;
    }
    for (const vg of byVendor.values()) {
      vg.slots.sort((a, b) => ref.slotInfo(a.slotId).sort.localeCompare(ref.slotInfo(b.slotId).sort));
      for (const sg of vg.slots) {
        sg.orders.sort((a, b) => (ref.locationLabel(a.locationId) ?? '').localeCompare(ref.locationLabel(b.locationId) ?? '') || a.orderNumber.localeCompare(b.orderNumber));
      }
    }
    return [...byVendor.values()].sort((a, b) => a.vendorName.localeCompare(b.vendorName));
  }, [orders, ref]);

  const totalKobo = orders.reduce((n, o) => n + o.totalKobo, 0);
  const toggle = (key: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const allCollapsed = groups.length > 0 && groups.every((g) => collapsed.has(g.key));

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.canvas }}
      contentContainerStyle={{ paddingBottom: space.xxl * 2 }}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} colors={[c.primary]} tintColor={c.primaryText} progressBackgroundColor={c.surface} />}
    >
      <View style={{ paddingHorizontal: space.lg, paddingTop: space.md }}>
        <SearchField value={search} onChangeText={setSearch} placeholder="Search order number…" />
      </View>
      <FilterBar>
        <DateStepper value={date} onChange={setDate} clearable />
      </FilterBar>
      <FilterBar>
        <CampusPicker />
        <SelectField label="Status" value={status} options={ORDER_STATUSES} onChange={setStatus} allLabel="Any status" />
      </FilterBar>

      {query.isLoading ? (
        <Loading />
      ) : query.isError ? (
        <ErrorView error={query.error} onRetry={() => void query.refetch()} />
      ) : orders.length === 0 ? (
        <View style={{ padding: space.lg }}>
          <Empty text="No orders match these filters." />
          {status || search || date !== todayISO() ? (
            <Button
              title="Clear filters"
              variant="secondary"
              onPress={() => {
                setSearch('');
                setStatus('');
                setDate(todayISO());
              }}
            />
          ) : null}
        </View>
      ) : (
        <View style={{ paddingHorizontal: space.lg, gap: space.md }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: space.sm }}>
            <Text style={{ fontFamily: fonts.medium, fontSize: font.sm, color: c.muted }}>
              {orders.length} {orders.length === 1 ? 'order' : 'orders'} · {groups.length} {groups.length === 1 ? 'vendor' : 'vendors'} · {formatKobo(totalKobo)}
            </Text>
            <Pressable onPress={() => setCollapsed(allCollapsed ? new Set() : new Set(groups.map((g) => g.key)))} hitSlop={8}>
              <Text style={{ fontFamily: fonts.semibold, fontSize: font.sm, color: c.primaryText }}>{allCollapsed ? 'Expand all' : 'Collapse all'}</Text>
            </Pressable>
          </View>

          {groups.map((vg) => {
            const vOpen = !collapsed.has(vg.key);
            return (
              <View key={vg.key} style={{ backgroundColor: c.surface, borderRadius: radius.xl, borderWidth: 1, borderColor: c.border, overflow: 'hidden' }}>
                <Pressable onPress={() => toggle(vg.key)} android_ripple={{ color: c.primarySoft }} style={{ padding: space.lg, flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                  {vOpen ? <ChevronDown color={c.muted} size={18} /> : <ChevronRight color={c.muted} size={18} />}
                  <Store color={c.muted} size={17} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: fonts.semibold, fontSize: font.md, color: c.ink }} numberOfLines={1}>{vg.vendorName}</Text>
                    <Text style={{ fontFamily: fonts.regular, fontSize: font.xs, color: c.muted }}>
                      {vg.orderCount} {vg.orderCount === 1 ? 'order' : 'orders'} · {vg.slots.length} {vg.slots.length === 1 ? 'slot' : 'slots'}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    <Text style={{ fontFamily: fonts.display, fontSize: font.md, color: c.ink }}>{formatKobo(vg.totalKobo)}</Text>
                    {vg.newCount > 0 ? <Badge tone="warning" label={`${vg.newCount} awaiting`} /> : null}
                  </View>
                </Pressable>

                {vOpen
                  ? vg.slots.map((sg) => {
                      const sOpen = !collapsed.has(sg.key);
                      const info = ref.slotInfo(sg.slotId);
                      return (
                        <View key={sg.key} style={{ borderTopWidth: 1, borderTopColor: c.border }}>
                          <Pressable onPress={() => toggle(sg.key)} style={{ paddingHorizontal: space.lg, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: c.surfaceAlt }}>
                            {sOpen ? <ChevronDown color={c.muted} size={15} /> : <ChevronRight color={c.muted} size={15} />}
                            <Clock color={c.muted} size={14} />
                            <Text style={{ fontFamily: fonts.semibold, fontSize: font.sm, color: c.ink, textTransform: 'capitalize' }}>{info.name}</Text>
                            {info.time ? <Text style={{ fontFamily: fonts.medium, fontSize: font.xs, color: c.muted }}>{info.time}</Text> : null}
                            <Text style={{ fontFamily: fonts.regular, fontSize: font.xs, color: c.muted }}>· {sg.orders.length}</Text>
                            <Text style={{ marginLeft: 'auto', fontFamily: fonts.semibold, fontSize: font.xs, color: c.muted }}>{formatKobo(sg.totalKobo)}</Text>
                          </Pressable>
                          {sOpen
                            ? sg.orders.map((o) => {
                                const location = ref.locationLabel(o.locationId);
                                return (
                                  <Pressable
                                    key={o.id}
                                    onPress={() => router.push(`/orders/${o.id}`)}
                                    android_ripple={{ color: c.primarySoft }}
                                    style={{ paddingHorizontal: space.lg, paddingVertical: 12, flexDirection: 'row', gap: space.md, borderTopWidth: 1, borderTopColor: c.border }}
                                  >
                                    <View style={{ flex: 1 }}>
                                      <Text style={{ fontFamily: fonts.semibold, fontSize: font.md, color: c.ink }} numberOfLines={1}>{location ?? `#${o.orderNumber}`}</Text>
                                      {o.itemsSummary ? <Text style={{ fontFamily: fonts.regular, fontSize: font.sm, color: c.ink, marginTop: 2 }} numberOfLines={2}>{o.itemsSummary}</Text> : null}
                                      <Text style={{ fontFamily: fonts.regular, fontSize: font.xs, color: c.muted, marginTop: 3 }} numberOfLines={1}>
                                        {[location ? `#${o.orderNumber}` : null, o.roomNumber ? `Room ${o.roomNumber}` : null, titleize(o.deliveryMode)].filter(Boolean).join(' · ')}
                                      </Text>
                                    </View>
                                    <View style={{ alignItems: 'flex-end', gap: 6 }}>
                                      <Text style={{ fontFamily: fonts.display, fontSize: font.md, color: c.ink }}>{formatKobo(o.totalKobo)}</Text>
                                      <Badge status={o.orderStatus} />
                                    </View>
                                  </Pressable>
                                );
                              })
                            : null}
                        </View>
                      );
                    })
                  : null}
              </View>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}
