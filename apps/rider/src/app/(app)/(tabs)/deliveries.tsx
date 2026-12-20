import { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound } from 'lucide-react-native';
import { formatKobo, titleize } from '@mealdirect/core';
import { markOrderArrivedAtCustomer, markOrderOutForDelivery, type RiderAssignmentDetail, type RiderOrderDetail } from '@mealdirect/core/rider';
import { Badge, Button, ButtonRow, Card, Empty, ErrorView, Loading, Muted, Screen, fonts, space, useAction, useTheme } from '@mealdirect/ui';
import { DONE_ORDER, callPhone, loadWork, openMaps, rqk, useRider } from '@/lib/rider';
import { AccessNotice } from '@/components/Rider';
import { ConfirmCodeSheet, FoodReadySheet, IssueSheet } from '@/components/DeliverySheets';

export default function Deliveries() {
  const { c } = useTheme();
  const router = useRouter();
  const qc = useQueryClient();
  const { profile, isVerified } = useRider();
  const q = useQuery({ queryKey: rqk.work(), queryFn: loadWork, enabled: isVerified, refetchInterval: 30_000 });
  const [codeOpen, setCodeOpen] = useState(false);
  const [issue, setIssue] = useState<RiderOrderDetail | null>(null);
  const [starting, setStarting] = useState<RiderOrderDetail | null>(null);
  const refresh = () => void qc.invalidateQueries({ queryKey: rqk.assignments() });

  const start = useAction(({ id, ready }: { id: string; ready: boolean }) => markOrderOutForDelivery(id, ready), {
    success: 'Delivery started.',
    onSuccess: refresh,
  });
  const arrived = useAction((id: string) => markOrderArrivedAtCustomer(id), { success: 'Arrival recorded.', onSuccess: refresh });
  const work = q.data ?? [];

  return (
    <>
      <Screen refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
        {!isVerified && profile ? (
          <AccessNotice status={profile.status} />
        ) : (
          <>
            <Button title="Confirm delivery by code" icon={<KeyRound color={c.white} size={18} />} onPress={() => setCodeOpen(true)} />
            <View style={{ height: space.md }} />
            {q.isLoading ? (
              <Loading />
            ) : q.isError ? (
              <ErrorView error={q.error} onRetry={() => void q.refetch()} />
            ) : work.length === 0 ? (
              <View>
                <Empty text="No deliveries right now. Pick up from the queue first." />
                <Button title="Open pickup queue" variant="secondary" onPress={() => router.push('/pickups')} />
              </View>
            ) : (
              <View style={{ gap: space.lg }}>
                {work.map((a) => (
                  <AssignmentBlock
                    key={a.id}
                    a={a}
                    busy={start.isPending || arrived.isPending}
                    onStart={setStarting}
                    onArrived={(o) => arrived.run(o.id)}
                    onCode={() => setCodeOpen(true)}
                    onIssue={setIssue}
                  />
                ))}
              </View>
            )}
          </>
        )}
      </Screen>
      {codeOpen ? <ConfirmCodeSheet onClose={() => setCodeOpen(false)} onConfirmed={refresh} /> : null}
      {issue ? <IssueSheet order={issue} onClose={() => setIssue(null)} onDone={() => { setIssue(null); refresh(); }} /> : null}
      {starting ? (
        <FoodReadySheet
          order={starting}
          onClose={() => setStarting(null)}
          onAnswer={(ready) => {
            start.run({ id: starting.id, ready });
            setStarting(null);
          }}
        />
      ) : null}
    </>
  );
}

function AssignmentBlock({
  a, busy, onStart, onArrived, onCode, onIssue,
}: {
  a: RiderAssignmentDetail;
  busy: boolean;
  onStart: (o: RiderOrderDetail) => void;
  onArrived: (o: RiderOrderDetail) => void;
  onCode: () => void;
  onIssue: (o: RiderOrderDetail) => void;
}) {
  const { c } = useTheme();
  const router = useRouter();
  return (
    <View style={{ gap: space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: fonts.display, fontSize: 18, color: c.ink }}>{a.vendorDisplayName}</Text>
          <Muted>
            {a.deliverySlotName} · {a.zoneName} · {formatKobo(a.deliveryEarningsKobo)}
          </Muted>
        </View>
        <Badge status={a.status} label={titleize(a.status)} />
      </View>
      <ButtonRow>
        <Button small variant="ghost" title="Route" onPress={() => router.push(`/route/${a.id}`)} />
        <Button small variant="ghost" title="Batch chat" onPress={() => router.push({ pathname: '/chat/[batchId]', params: { batchId: a.batchId, title: a.vendorDisplayName } })} />
        {a.vendorPhone ? <Button small variant="ghost" title="Call vendor" onPress={() => callPhone(a.vendorPhone)} /> : null}
      </ButtonRow>
      {a.status !== 'picked_up' && a.status !== 'completed' ? (
        <Muted>Confirm pickup in the Pickups tab first. Orders unlock here after that.</Muted>
      ) : null}
      {a.orders.map((o) => {
        const delivered = DONE_ORDER.includes(o.orderStatus);
        const canStart = a.status === 'picked_up' && o.orderStatus === 'ready';
        const canArrive = o.orderStatus === 'out_for_delivery';
        const canCode = a.status === 'picked_up' && (o.orderStatus === 'out_for_delivery' || o.orderStatus === 'arrived_at_customer');
        const place = o.roomNumber ? `${o.locationName}, room ${o.roomNumber}` : o.locationName;
        return (
          <Card key={o.id} style={delivered ? { opacity: 0.7 } : undefined}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontFamily: fonts.semibold, color: c.ink, fontSize: 16 }}>#{o.orderNumber}</Text>
              <Badge status={o.orderStatus} label={titleize(o.orderStatus)} />
            </View>
            <Text style={{ fontFamily: fonts.semibold, color: c.primaryText, marginTop: 4 }}>{place}</Text>
            {o.customerDisplayName ? <Muted>{o.customerDisplayName}</Muted> : null}
            {o.deliveryInstructions || o.specialInstructions ? (
              <View style={{ marginTop: space.sm, padding: space.sm, borderRadius: 8, backgroundColor: c.tones.warning.bg }}>
                <Text style={{ color: c.tones.warning.fg, fontFamily: fonts.medium }}>{o.deliveryInstructions || o.specialInstructions}</Text>
              </View>
            ) : null}
            <View style={{ marginTop: space.sm }}>
              {o.items.map((it) => (
                <Text key={it.id} style={{ color: c.ink, fontFamily: fonts.regular }}>
                  {it.quantity}× {it.itemName}
                  {typeof it.customization?.soupName === 'string' ? ` (${it.customization.soupName})` : ''}
                </Text>
              ))}
            </View>
            {canCode ? (
              <View style={{ marginTop: space.sm, padding: space.sm, borderRadius: 8, backgroundColor: c.primarySoft }}>
                <Text style={{ color: c.primaryText, fontFamily: fonts.medium, fontSize: 13 }}>
                  The customer reads you a 4-digit code. Enter it to complete this delivery.
                </Text>
              </View>
            ) : null}
            <ButtonRow>
              {canStart ? <Button title="Start delivery" disabled={busy} onPress={() => onStart(o)} style={{ flex: 1 }} /> : null}
              {canArrive ? <Button title="I have arrived" variant="secondary" disabled={busy} onPress={() => onArrived(o)} style={{ flex: 1 }} /> : null}
              {canCode ? <Button title="Enter code" onPress={onCode} style={{ flex: 1 }} /> : null}
            </ButtonRow>
            <ButtonRow>
              <Button small variant="ghost" title="Directions" onPress={() => openMaps(place)} />
              {o.customerPhone ? <Button small variant="ghost" title="Call customer" onPress={() => callPhone(o.customerPhone)} /> : null}
              {!delivered ? <Button small variant="ghost" title="Report issue" onPress={() => onIssue(o)} /> : null}
            </ButtonRow>
          </Card>
        );
      })}
    </View>
  );
}
