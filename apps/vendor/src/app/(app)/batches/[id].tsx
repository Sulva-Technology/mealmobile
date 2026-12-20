import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { formatDate, formatTime, titleize } from '@mealdirect/core';
import {
  batchLocationLabel, batchReadyCounts, batchesApi, canBatchMoveToReady, handoffStatusLabel, ordersApi, qk,
  vendorOrderStage, vendorOrderStageLabel, type BatchDetail,
} from '@mealdirect/core/vendor';
import { Badge, Button, ButtonRow, Card, KV, ListCard, Muted, Row, Section, Stat, StatGrid, useAction, usePrompt, useToast } from '@mealdirect/ui';
import { DetailScreen } from '@/components/common';

export default function BatchScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <DetailScreen title="Batch" queryKey={qk.batch(id)} fetch={() => batchesApi.get(id)}>
      {(b) => <Body batch={b} />}
    </DetailScreen>
  );
}

function Body({ batch: b }: { batch: BatchDetail }) {
  const router = useRouter();
  const qc = useQueryClient();
  const prompt = usePrompt();
  const toast = useToast();
  const orders = b.orders ?? [];
  const counts = batchReadyCounts(b);
  const toReady = orders.filter((o) => vendorOrderStage(o.orderStatus) === 'new');

  const done = (d: BatchDetail) => {
    qc.setQueryData(qk.batch(b.id), d);
    void qc.invalidateQueries({ queryKey: qk.batches() });
    void qc.invalidateQueries({ queryKey: ['vendor', 'orders'] });
    void qc.invalidateQueries({ queryKey: ['vendor', 'order'] });
  };

  const markAll = useAction(
    async () => {
      const res = await Promise.allSettled(toReady.map((o) => ordersApi.ready(o.id)));
      const failed = res.filter((r) => r.status === 'rejected').length;
      let d: BatchDetail;
      try {
        d = await batchesApi.readyForPickup(b.id);
      } catch {
        d = await batchesApi.get(b.id);
      }
      if (failed) toast.error(`${failed} order(s) could not be marked ready. Pull to refresh and retry.`);
      else toast.success('Batch marked ready.');
      return d;
    },
    { onSuccess: done },
  );
  const one = useAction((orderId: string) => ordersApi.ready(orderId).then(() => batchesApi.get(b.id)), { success: 'Order ready.', onSuccess: done });
  const pickup = useAction(() => batchesApi.pickup(b.id), { success: 'Rider pickup confirmed.', onSuccess: done });

  return (
    <>
      <Card>
        <Muted>{b.batchNumber}</Muted>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: 4 }}>
          <Badge status={b.status} label={titleize(b.status)} />
          <Muted>
            {formatDate(b.serviceDate)} · Pickup {formatTime(b.pickupTime ?? b.cutoffAt)}
          </Muted>
        </View>
        {batchLocationLabel(b) ? <Muted>To {batchLocationLabel(b)}</Muted> : null}
        <ButtonRow>
          {canBatchMoveToReady(b) && toReady.length > 0 ? (
            <Button
              title={`Mark all ${toReady.length} ready`}
              loading={markAll.isPending}
              onPress={() =>
                prompt({
                  title: `Mark ${toReady.length} order(s) ready?`,
                  message: 'Only do this when the food is packed and labelled for the rider.',
                  noInput: true,
                  confirmLabel: 'Mark ready',
                  onConfirm: () => markAll.run(),
                })
              }
            />
          ) : null}
          {b.status === 'closed' ? (
            <Button
              title="Confirm rider pickup"
              variant="secondary"
              loading={pickup.isPending}
              onPress={() =>
                prompt({
                  title: 'Rider has the food?',
                  message: 'Confirm only after the rider has collected every order in this batch.',
                  noInput: true,
                  confirmLabel: 'Confirm pickup',
                  onConfirm: () => pickup.run(),
                })
              }
            />
          ) : null}
        </ButtonRow>
      </Card>

      <StatGrid>
        <Stat label="Orders" value={orders.length || b.orderCount} />
        <Stat label="Ready" value={counts.ready} tone="success" />
        <Stat label="Not ready" value={counts.notReady} tone={counts.notReady ? 'warning' : 'neutral'} />
      </StatGrid>

      <Section title="Rider handoff">
        <Card>
          <KV label="Rider" value={b.riderName || (b.riderAssigned ? 'Assigned' : 'Not assigned yet')} />
          <KV label="Handoff" value={b.handoffStatus || handoffStatusLabel(b)} />
          <KV label="Handoff code" value={b.handoffCode || 'Not provided yet'} mono />
          {b.riderPickedUpAt ? <KV label="Picked up" value={formatTime(b.riderPickedUpAt)} /> : null}
        </Card>
      </Section>

      <Section title="Orders">
        <ListCard>
          {orders.map((o) => {
            const st = vendorOrderStage(o.orderStatus);
            return (
              <Row
                key={o.id}
                title={`#${o.orderNumber}`}
                subtitle={`${o.locationName}${o.roomNumber ? ` · Room ${o.roomNumber}` : ''}`}
                meta={o.specialNotes ? `Note: ${o.specialNotes}` : undefined}
                badge={<Badge label={vendorOrderStageLabel(st)} tone={st === 'new' ? 'warning' : st === 'cancelled' ? 'danger' : 'success'} />}
                onPress={() => router.push(`/orders/${o.id}`)}
              />
            );
          })}
        </ListCard>
        {toReady.length > 0 && toReady.length <= 3 ? (
          <ButtonRow>
            {toReady.map((o) => (
              <Button key={o.id} small variant="secondary" title={`Ready #${o.orderNumber}`} disabled={one.isPending} onPress={() => one.run(o.id)} />
            ))}
          </ButtonRow>
        ) : null}
      </Section>
    </>
  );
}
