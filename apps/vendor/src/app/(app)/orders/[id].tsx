import { Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { formatDate, formatDateTime, formatKobo, formatTime } from '@mealdirect/core';
import {
  customerSafeId, handoffStatusLabel, nextOrderAction, orderVendorTotalKobo, ordersApi, qk, riderAssignmentLabel,
  vendorOrderStage, vendorOrderStageLabel, type OrderDetail,
} from '@mealdirect/core/vendor';
import { Badge, Button, Card, KV, Muted, Section, fonts, space, useAction, useTheme } from '@mealdirect/ui';
import { DetailScreen } from '@/components/common';

export default function OrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <DetailScreen title="Order" queryKey={qk.order(id)} fetch={() => ordersApi.get(id)}>
      {(o) => <Body order={o} />}
    </DetailScreen>
  );
}

function Body({ order: o }: { order: OrderDetail }) {
  const { c } = useTheme();
  const qc = useQueryClient();
  const stage = vendorOrderStage(o.orderStatus);
  const action = nextOrderAction(o.orderStatus);
  const ready = useAction(() => ordersApi.ready(o.id), {
    success: 'Marked ready for pickup.',
    onSuccess: (d) => {
      qc.setQueryData(qk.order(o.id), d);
      void qc.invalidateQueries({ queryKey: ['vendor', 'orders'] });
      void qc.invalidateQueries({ queryKey: qk.batches() });
    },
  });

  return (
    <>
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontFamily: fonts.display, fontSize: 22, color: c.ink }}>#{o.orderNumber}</Text>
          <Badge label={vendorOrderStageLabel(stage)} tone={stage === 'new' ? 'warning' : stage === 'cancelled' ? 'danger' : 'success'} />
        </View>
        <Muted>
          {o.deliverySlotName} · {formatDate(o.serviceDate)}
          {o.paidAt ? ` · Paid ${formatTime(o.paidAt)}` : ''}
        </Muted>
        {action === 'ready' ? (
          <View style={{ marginTop: space.md }}>
            <Button title="Mark ready for pickup" loading={ready.isPending} onPress={() => ready.run()} />
          </View>
        ) : null}
      </Card>

      <Section title={`Items (${o.items?.reduce((s, i) => s + i.quantity, 0) ?? 0})`}>
        <Card>
          {(o.items ?? []).map((it) => (
            <View key={it.id} style={{ flexDirection: 'row', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: c.border }}>
              <Text style={{ fontFamily: fonts.bold, color: c.primaryText, width: 36, fontSize: 16 }}>{it.quantity}×</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fonts.semibold, color: c.ink, fontSize: 15 }}>{it.itemName}</Text>
                <Muted>
                  {it.unitType}
                  {it.soupName ? ` · with ${it.soupName}` : ''} · {formatKobo(it.unitPriceKobo)} each
                </Muted>
              </View>
              <Text style={{ fontFamily: fonts.semibold, color: c.ink }}>{formatKobo(it.lineTotalKobo)}</Text>
            </View>
          ))}
          {o.specialNotes ? (
            <View style={{ marginTop: space.sm, padding: space.sm, borderRadius: 8, backgroundColor: c.tones.warning.bg }}>
              <Text style={{ color: c.tones.warning.fg, fontFamily: fonts.semibold }}>Note: {o.specialNotes}</Text>
            </View>
          ) : null}
        </Card>
      </Section>

      <Section title="Money">
        <Card>
          <KV label="Food subtotal" value={formatKobo(o.foodSubtotalKobo)} />
          {o.discountKobo ? <KV label="Discount" value={`− ${formatKobo(o.discountKobo)}`} /> : null}
          <KV label="Delivery fee (not yours)" value={<Text style={{ textDecorationLine: 'line-through', color: c.muted }}>{formatKobo(o.deliveryFeeKobo)}</Text>} />
          {o.largeOrderSurchargeKobo ? (
            <KV label="Large order surcharge (platform)" value={<Text style={{ textDecorationLine: 'line-through', color: c.muted }}>{formatKobo(o.largeOrderSurchargeKobo)}</Text>} />
          ) : null}
          <KV label="Customer paid" value={formatKobo(o.totalKobo)} />
          <KV label="Your total" value={<Text style={{ fontFamily: fonts.bold, color: c.primaryText }}>{formatKobo(orderVendorTotalKobo(o))}</Text>} />
        </Card>
      </Section>

      <Section title="Delivery">
        <Card>
          <KV label="Customer" value={customerSafeId(o.customerId)} />
          <KV label="Location" value={o.locationName || '—'} />
          {o.roomNumber ? <KV label="Room" value={o.roomNumber} /> : null}
          <KV label="Mode" value={o.deliveryMode === 'vendor_delivery' ? 'You deliver' : 'Meal Direct rider'} />
          <KV label="Rider" value={o.riderName || riderAssignmentLabel(o)} />
          {o.riderContact ? <KV label="Rider phone" value={o.riderContact} /> : null}
          {o.assignedPickupTime ? <KV label="Pickup time" value={formatTime(o.assignedPickupTime)} /> : null}
          <KV label="Handoff" value={handoffStatusLabel(o)} />
          {o.handoffCode ? <KV label="Handoff code" value={o.handoffCode} mono /> : null}
          <KV label="Placed" value={formatDateTime(o.createdAt)} />
        </Card>
      </Section>
    </>
  );
}
