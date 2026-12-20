import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronRight } from 'lucide-react-native';
import { formatKobo, formatTime, todayISO } from '@mealdirect/core';
import {
  nextOrderAction, orderVendorTotalKobo, ordersApi, qk, vendorOrderStage, vendorOrderStageLabel, type OrderSummary,
} from '@mealdirect/core/vendor';
import {
  Badge, Button, Card, Chips, DateStepper, Empty, ErrorView, FilterBar, Loading, Muted, Screen, SearchField, Segmented, fonts, space,
  useAction, usePrompt, useTheme,
} from '@mealdirect/ui';

const FILTERS = ['to_prepare', 'ready', 'picked_up', 'done', 'cancelled'] as const;
const FILTER_LABEL: Record<string, string> = { to_prepare: 'To prepare', ready: 'Ready', picked_up: 'With rider', done: 'Done', cancelled: 'Cancelled' };
const STAGE_FOR: Record<string, string[]> = {
  to_prepare: ['new'],
  ready: ['ready_for_pickup'],
  picked_up: ['picked_up_by_rider'],
  done: ['completed'],
  cancelled: ['cancelled', 'disputed', 'blocked'],
};

type View_ = 'orders' | 'prep';

export default function Orders() {
  const { c } = useTheme();
  const router = useRouter();
  const qc = useQueryClient();
  const prompt = usePrompt();
  const [date, setDate] = useState(todayISO());
  const [filter, setFilter] = useState('');
  const [search, setSearch] = useState('');
  const [mode, setMode] = useState<View_>('orders');
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  const q = useQuery({
    queryKey: qk.orders({ date: date || 'all', all: true }),
    queryFn: () => ordersApi.listAll(date ? { date } : {}),
    refetchInterval: 45_000,
  });

  const orders = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (q.data ?? []).filter((o) => {
      if (filter && !STAGE_FOR[filter].includes(vendorOrderStage(o.orderStatus))) return false;
      if (!term) return true;
      return [o.orderNumber, o.locationName, o.roomNumber, o.deliverySlotName].some((v) => v?.toLowerCase().includes(term));
    });
  }, [q.data, filter, search]);

  const groups = useMemo(() => {
    const map = new Map<string, { name: string; sort: string; orders: OrderSummary[] }>();
    for (const o of orders) {
      const k = o.deliverySlotId || 'none';
      const g = map.get(k) ?? { name: o.deliverySlotName || 'No slot', sort: o.scheduledAt ?? o.deliverySlotName ?? 'zz', orders: [] };
      g.orders.push(o);
      map.set(k, g);
    }
    return [...map.entries()].sort((a, b) => a[1].sort.localeCompare(b[1].sort));
  }, [orders]);

  const counts = useMemo(() => {
    const all = q.data ?? [];
    return {
      toPrepare: all.filter((o) => vendorOrderStage(o.orderStatus) === 'new').length,
      ready: all.filter((o) => vendorOrderStage(o.orderStatus) === 'ready_for_pickup').length,
    };
  }, [q.data]);

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ['vendor', 'orders'] });
    void qc.invalidateQueries({ queryKey: ['vendor', 'order'] });
    void qc.invalidateQueries({ queryKey: ['vendor', 'batches'] });
  };
  const ready = useAction((id: string) => ordersApi.ready(id), { onSuccess: invalidate, success: 'Marked ready for pickup.' });
  const readyMany = useAction(
    async (ids: string[]) => {
      const results = await Promise.allSettled(ids.map((id) => ordersApi.ready(id)));
      const failed = results.filter((r) => r.status === 'rejected').length;
      if (failed) throw new Error(`${failed} of ${ids.length} could not be marked ready. Pull to refresh and retry.`);
    },
    { onSuccess: invalidate, success: 'All marked ready.' },
  );

  const toggle = (k: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });

  return (
    <Screen refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      <SearchField value={search} onChangeText={setSearch} placeholder="Order number, location, room…" />
      <View style={{ marginHorizontal: -space.lg, marginTop: space.sm }}>
        <FilterBar>
          <DateStepper value={date} onChange={setDate} clearable />
        </FilterBar>
      </View>
      <Chips options={FILTERS.map((f) => FILTER_LABEL[f])} value={filter ? FILTER_LABEL[filter] : ''} onChange={(label) => setFilter(FILTERS.find((f) => FILTER_LABEL[f] === label) ?? '')} />
      <View style={{ marginTop: space.sm }}>
        <Segmented<View_> value={mode} onChange={setMode} options={[{ value: 'orders', label: 'Orders' }, { value: 'prep', label: 'Prep list' }]} />
      </View>
      <Muted style={{ marginVertical: space.sm }}>
        {(q.data ?? []).length} orders · {counts.toPrepare} to prepare · {counts.ready} ready
      </Muted>

      {q.isLoading ? (
        <Loading />
      ) : q.isError ? (
        <ErrorView error={q.error} onRetry={() => void q.refetch()} />
      ) : groups.length === 0 ? (
        <Empty text="No orders for these filters. Paid orders appear here automatically." />
      ) : mode === 'prep' ? (
        <PrepList groups={groups} />
      ) : (
        groups.map(([k, g]) => {
          const open = !collapsed.has(k);
          const newIds = g.orders.filter((o) => vendorOrderStage(o.orderStatus) === 'new').map((o) => o.id);
          return (
            <View key={k} style={{ marginBottom: space.lg }}>
              <Pressable onPress={() => toggle(k)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: space.sm }}>
                {open ? <ChevronDown size={18} color={c.ink} /> : <ChevronRight size={18} color={c.ink} />}
                <Text style={{ flex: 1, fontFamily: fonts.display, fontSize: 17, color: c.ink }}>{g.name}</Text>
                <Muted>{g.orders.length} orders</Muted>
              </Pressable>
              {open ? (
                <>
                  {newIds.length > 1 ? (
                    <Button
                      small
                      title={`Mark all ${newIds.length} ready`}
                      loading={readyMany.isPending}
                      onPress={() =>
                        prompt({
                          title: `Mark ${newIds.length} orders ready?`,
                          message: 'Only do this when the food is packed and waiting for the rider.',
                          noInput: true,
                          confirmLabel: 'Mark ready',
                          onConfirm: () => readyMany.run(newIds),
                        })
                      }
                    />
                  ) : null}
                  <View style={{ gap: space.sm, marginTop: space.sm }}>
                    {g.orders.map((o) => (
                      <OrderCard key={o.id} order={o} busy={ready.isPending} onReady={() => ready.run(o.id)} onOpen={() => router.push(`/orders/${o.id}`)} />
                    ))}
                  </View>
                </>
              ) : null}
            </View>
          );
        })
      )}
    </Screen>
  );
}

function OrderItems({ id }: { id: string }) {
  const { c } = useTheme();
  const d = useQuery({ queryKey: qk.order(id), queryFn: () => ordersApi.get(id), staleTime: 60_000 });
  if (!d.data) return <Muted>{d.isLoading ? 'Loading items…' : 'Items unavailable'}</Muted>;
  return (
    <View style={{ gap: 2 }}>
      {d.data.items.map((it) => (
        <Text key={it.id} style={{ color: c.ink, fontFamily: fonts.medium }}>
          {it.quantity}× {it.itemName}
          {it.soupName ? <Text style={{ color: c.primaryText }}>  + {it.soupName}</Text> : null}
        </Text>
      ))}
    </View>
  );
}

function OrderCard({ order, busy, onReady, onOpen }: { order: OrderSummary; busy: boolean; onReady: () => void; onOpen: () => void }) {
  const { c } = useTheme();
  const action = nextOrderAction(order.orderStatus);
  const stage = vendorOrderStage(order.orderStatus);
  return (
    <Pressable onPress={onOpen}>
      <Card style={stage === 'new' ? { borderColor: c.primary, borderWidth: 1.5 } : undefined}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: space.xs }}>
          <Text style={{ flex: 1, fontFamily: fonts.bold, color: c.ink, fontSize: 16 }}>#{order.orderNumber}</Text>
          <Text style={{ fontFamily: fonts.semibold, color: c.ink }}>{formatKobo(orderVendorTotalKobo(order))}</Text>
        </View>
        <OrderItems id={order.id} />
        <Muted style={{ marginTop: space.xs }}>
          {order.locationName}
          {order.roomNumber ? ` · Room ${order.roomNumber}` : ''} · placed {formatTime(order.createdAt)}
        </Muted>
        {order.specialNotes ? <Text style={{ color: c.warning, marginTop: 4, fontFamily: fonts.medium }}>Note: {order.specialNotes}</Text> : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.sm }}>
          <Badge label={vendorOrderStageLabel(stage)} tone={stage === 'new' ? 'warning' : stage === 'ready_for_pickup' ? 'info' : stage === 'cancelled' ? 'danger' : 'success'} />
          {order.riderName ? <Muted>Rider: {order.riderName}</Muted> : null}
          <View style={{ flex: 1 }} />
          {action === 'ready' ? <Button small title="Mark ready" loading={busy} onPress={onReady} /> : null}
        </View>
      </Card>
    </Pressable>
  );
}

/** What to cook: item totals per slot, from the order details. */
function PrepList({ groups }: { groups: [string, { name: string; orders: OrderSummary[] }][] }) {
  const { c } = useTheme();
  const ids = groups.flatMap(([, g]) => g.orders.filter((o) => vendorOrderStage(o.orderStatus) === 'new').map((o) => o.id));
  const details = useQueries({ queries: ids.map((id) => ({ queryKey: qk.order(id), queryFn: () => ordersApi.get(id), staleTime: 60_000 })) });
  const byId = new Map(details.filter((d) => d.data).map((d) => [d.data!.id, d.data!]));
  const loading = details.some((d) => d.isLoading);

  if (ids.length === 0) return <Empty text="Nothing left to prepare for these filters." />;
  return (
    <View style={{ gap: space.md }}>
      <Muted>Totals across orders still to prepare.{loading ? ' Loading…' : ''}</Muted>
      {groups.map(([k, g]) => {
        const totals = new Map<string, number>();
        for (const o of g.orders) {
          const d = byId.get(o.id);
          if (!d || vendorOrderStage(o.orderStatus) !== 'new') continue;
          for (const it of d.items) {
            const key = it.soupName ? `${it.itemName} + ${it.soupName}` : it.itemName;
            totals.set(key, (totals.get(key) ?? 0) + it.quantity);
          }
        }
        if (totals.size === 0) return null;
        return (
          <Card key={k}>
            <Text style={{ fontFamily: fonts.display, fontSize: 16, color: c.ink, marginBottom: space.sm }}>{g.name}</Text>
            {[...totals.entries()].sort((a, b) => b[1] - a[1]).map(([name, qty]) => (
              <View key={name} style={{ flexDirection: 'row', paddingVertical: 4 }}>
                <Text style={{ width: 48, fontFamily: fonts.bold, color: c.primaryText, fontSize: 16 }}>{qty}×</Text>
                <Text style={{ flex: 1, color: c.ink, fontFamily: fonts.medium, fontSize: 15 }}>{name}</Text>
              </View>
            ))}
          </Card>
        );
      })}
    </View>
  );
}
