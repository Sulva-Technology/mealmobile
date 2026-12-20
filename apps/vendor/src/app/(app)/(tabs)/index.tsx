import { useMemo } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { formatKobo, titleize, todayISO } from '@mealdirect/core';
import {
  availabilityApi, batchesApi, nextOrderAction, orderVendorTotalKobo, ordersApi, qk, settlementsApi, vendorOrderStage,
} from '@mealdirect/core/vendor';
import { Badge, Button, Card, Empty, ListCard, Muted, Row, Screen, Section, Stat, StatGrid, fonts, space, useTheme } from '@mealdirect/ui';
import { useProfile } from '@/lib/vendor';

export default function Home() {
  const router = useRouter();
  const { c } = useTheme();
  const today = todayISO();
  const { profile, isApproved } = useProfile();
  const ordersQ = useQuery({ queryKey: qk.orders({ date: today, all: true }), queryFn: () => ordersApi.listAll({ date: today }), refetchInterval: 45_000 });
  const settlementsQ = useQuery({ queryKey: qk.settlements(), queryFn: settlementsApi.list });
  const batchesQ = useQuery({ queryKey: [...qk.batches(), today], queryFn: () => batchesApi.listAll({ date: today }) });
  const stateQ = useQuery({ queryKey: ['vendor', 'availability-state'], queryFn: availabilityApi.getState, retry: false });

  const orders = ordersQ.data ?? [];
  const batches = batchesQ.data ?? [];
  const stats = useMemo(() => {
    const live = orders.filter((o) => !['cancelled', 'expired', 'refunded', 'pending_payment'].includes(o.orderStatus));
    return {
      revenue: live.reduce((sum, o) => sum + orderVendorTotalKobo(o), 0),
      toPrepare: orders.filter((o) => vendorOrderStage(o.orderStatus) === 'new').length,
      ready: orders.filter((o) => vendorOrderStage(o.orderStatus) === 'ready_for_pickup').length,
      pendingPayout: (settlementsQ.data ?? []).filter((s) => s.status === 'draft' || s.status === 'approved').reduce((sum, s) => sum + s.payableKobo, 0),
      openBatches: batches.filter((b) => ['open', 'assigned', 'in_progress'].includes(b.status)).length,
    };
  }, [orders, batches, settlementsQ.data]);
  const toPrepare = orders.filter((o) => nextOrderAction(o.orderStatus) === 'ready').slice(0, 5);
  const accepting = stateQ.data?.acceptingOrders ?? !!profile?.active;
  const state = stateQ.data?.state ?? (profile?.active ? 'open' : 'closed');

  const refresh = () => {
    void ordersQ.refetch();
    void settlementsQ.refetch();
    void batchesQ.refetch();
    void stateQ.refetch();
  };

  return (
    <Screen refreshing={ordersQ.isRefetching} onRefresh={refresh}>
      <Text style={{ fontFamily: fonts.display, fontSize: 24, color: c.ink }}>{profile?.displayName ?? 'Your store'}</Text>
      <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.xs, marginBottom: space.md, flexWrap: 'wrap' }}>
        <Badge label={accepting ? 'Accepting orders' : 'Not accepting orders'} tone={accepting ? 'success' : 'warning'} />
        <Badge label={state === 'sold_out_today' ? 'Sold out today' : titleize(state)} tone={state === 'open' ? 'success' : 'neutral'} />
      </View>

      {!isApproved ? (
        <Card style={{ backgroundColor: c.tones.warning.bg, marginBottom: space.md }}>
          <Text style={{ fontFamily: fonts.bold, color: c.tones.warning.fg }}>Awaiting approval</Text>
          <Muted>
            Meal Direct is reviewing your store. Set up your menu and schedule now; you can start selling once approved. This
            page updates by itself.
          </Muted>
        </Card>
      ) : null}

      <StatGrid>
        <Stat label="Orders today" value={ordersQ.isLoading ? '…' : orders.length} hint={`${stats.toPrepare} to prepare`} />
        <Stat label="Your revenue today" value={ordersQ.isLoading ? '…' : formatKobo(stats.revenue)} hint="Food and takeaway only" />
        <Stat label="Ready for pickup" value={stats.ready} tone={stats.ready ? 'info' : undefined} />
        <Stat label="Pending payout" value={formatKobo(stats.pendingPayout)} hint="Not paid out yet" />
      </StatGrid>

      <Section
        title="To prepare now"
        right={<Text style={{ color: c.primaryText, fontFamily: fonts.semibold }} onPress={() => router.push('/orders')}>All orders</Text>}
      >
        {toPrepare.length === 0 ? (
          <Empty text={ordersQ.isLoading ? 'Loading…' : 'Nothing waiting. New paid orders show up here.'} />
        ) : (
          <ListCard>
            {toPrepare.map((o) => (
              <Row
                key={o.id}
                title={`#${o.orderNumber}`}
                subtitle={`${o.deliverySlotName || 'Slot'} · ${o.locationName}${o.roomNumber ? ` · Room ${o.roomNumber}` : ''}`}
                right={formatKobo(orderVendorTotalKobo(o))}
                status={o.orderStatus}
                onPress={() => router.push(`/orders/${o.id}`)}
              />
            ))}
          </ListCard>
        )}
      </Section>

      <Section title="Today's batches" right={<Text style={{ color: c.primaryText, fontFamily: fonts.semibold }} onPress={() => router.push('/batches')}>Manage</Text>}>
        {batches.length === 0 ? (
          <Empty text={batchesQ.isLoading ? 'Loading…' : 'No batches yet today.'} />
        ) : (
          <ListCard>
            {batches.slice(0, 6).map((b) => (
              <Row key={b.id} title={`Batch ${b.batchNumber}`} subtitle={`${b.orderCount} order${b.orderCount === 1 ? "" : "s"}${b.riderName ? ` · ${b.riderName}` : ''}`} status={b.status} onPress={() => router.push(`/batches/${b.id}`)} />
            ))}
          </ListCard>
        )}
      </Section>

      <Section title="Quick actions">
        <View style={{ gap: space.sm }}>
          <Button title="Today's stock" variant="secondary" onPress={() => router.push('/inventory')} />
          <Button title="Open / pause store" variant="secondary" onPress={() => router.push('/availability')} />
          <Button title="Earnings and withdrawals" variant="secondary" onPress={() => router.push('/settlements')} />
        </View>
      </Section>
    </Screen>
  );
}
