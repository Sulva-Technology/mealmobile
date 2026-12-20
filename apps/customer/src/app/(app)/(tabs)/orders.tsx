import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { formatDate, formatKobo } from '@mealdirect/core';
import { STATUS_LABEL, STATUS_TONE, displayStatus, isActiveOrder, listOrders, type OrderSummary } from '@mealdirect/core/customer';
import { Badge, Button, Empty, ErrorView, ListCard, Loading, Row, Screen, Section, Segmented, space } from '@mealdirect/ui';
import { cqk } from '@/lib/customer';

type View_ = 'active' | 'archived';

function OrderRow({ o, onPress }: { o: OrderSummary; onPress: () => void }) {
  const s = displayStatus(o);
  return (
    <Row
      title={o.vendorDisplayName}
      subtitle={`#${o.orderNumber} · ${o.deliverySlotName} · ${o.locationName}`}
      meta={formatDate(`${o.serviceDate}T12:00:00Z`)}
      right={formatKobo(o.totalKobo)}
      badge={<Badge label={STATUS_LABEL[s] ?? s} tone={STATUS_TONE[s] ?? 'neutral'} />}
      onPress={onPress}
    />
  );
}

export default function Orders() {
  const router = useRouter();
  const [view, setView] = useState<View_>('active');
  const q = useQuery({ queryKey: cqk.ordersView(view), queryFn: () => listOrders(view), refetchInterval: view === 'active' ? 15_000 : false });

  const list = [...(q.data ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const live = list.filter((o) => isActiveOrder(displayStatus(o)));
  const past = list.filter((o) => !isActiveOrder(displayStatus(o)));
  const open = (o: OrderSummary) => router.push(`/orders/${o.id}`);

  return (
    <Screen refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      <View style={{ marginBottom: space.lg }}>
        <Segmented<View_> options={[{ value: 'active', label: 'Orders' }, { value: 'archived', label: 'Expired' }]} value={view} onChange={setView} />
      </View>
      {q.isLoading ? <Loading /> : null}
      {q.isError ? <ErrorView error={q.error} onRetry={() => void q.refetch()} /> : null}
      {q.data && !list.length ? (
        <>
          <Empty text={view === 'active' ? 'No orders yet. Your first meal is a few taps away.' : 'No expired orders.'} />
          {view === 'active' ? <Button title="Browse kitchens" onPress={() => router.navigate('/')} /> : null}
        </>
      ) : null}
      {live.length ? (
        <Section title="In progress">
          <ListCard>{live.map((o) => <OrderRow key={o.id} o={o} onPress={() => open(o)} />)}</ListCard>
        </Section>
      ) : null}
      {past.length ? (
        <Section title={view === 'active' ? 'Past orders' : 'Expired'}>
          <ListCard>{past.map((o) => <OrderRow key={o.id} o={o} onPress={() => open(o)} />)}</ListCard>
        </Section>
      ) : null}
    </Screen>
  );
}
