import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { formatDate, formatKobo, titleize } from '@mealdirect/core';
import {
  acceptAssignment, declineAssignment, markAssignmentArrivedAtVendor, markAssignmentPickedUp, type RiderAssignmentDetail,
} from '@mealdirect/core/rider';
import { Badge, Button, ButtonRow, Card, Empty, ErrorView, KV, Loading, Muted, Screen, fonts, space, useAction, usePrompt, useTheme } from '@mealdirect/ui';
import { callPhone, loadQueue, rqk, useRider } from '@/lib/rider';
import { AccessNotice } from '@/components/Rider';

export default function Pickups() {
  const { profile, isVerified } = useRider();
  const q = useQuery({ queryKey: rqk.queue(), queryFn: loadQueue, enabled: isVerified, refetchInterval: 30_000 });
  return (
    <Screen refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      {!isVerified && profile ? (
        <AccessNotice status={profile.status} />
      ) : q.isLoading ? (
        <Loading />
      ) : q.isError ? (
        <ErrorView error={q.error} onRetry={() => void q.refetch()} />
      ) : (q.data ?? []).length === 0 ? (
        <Empty text="No pickups waiting. Stay online; new jobs land here." />
      ) : (
        <View style={{ gap: space.md }}>
          {(q.data ?? []).map((a) => (
            <PickupCard key={a.id} a={a} />
          ))}
        </View>
      )}
    </Screen>
  );
}

function PickupCard({ a }: { a: RiderAssignmentDetail }) {
  const { c } = useTheme();
  const router = useRouter();
  const qc = useQueryClient();
  const prompt = usePrompt();
  const inv = [rqk.assignments()];
  const accept = useAction(() => acceptAssignment(a.id), { invalidate: inv, success: `Accepted ${a.vendorDisplayName}.` });
  const decline = useAction((reason: string) => declineAssignment(a.id, reason || 'Rider declined in app'), { invalidate: inv, success: 'Job declined.' });
  const arrived = useAction(() => markAssignmentArrivedAtVendor(a.id), { invalidate: inv, success: 'Arrival recorded.' });
  const pickup = useAction(() => markAssignmentPickedUp(a.id), {
    success: `Picked up ${a.orderCount} order(s).`,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: rqk.assignments() });
      router.push('/deliveries');
    },
  });
  const accepted = a.status === 'accepted' || a.status === 'arrived_at_vendor';
  const items = a.orders.reduce((s, o) => s + o.items.reduce((x, i) => x + i.quantity, 0), 0);

  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={{ fontFamily: fonts.display, fontSize: 19, color: c.ink, flex: 1 }} numberOfLines={1}>{a.vendorDisplayName}</Text>
        <Badge status={a.status} label={titleize(a.status)} />
      </View>
      <Muted>
        {a.deliverySlotName} · {a.deliveryTime} · {formatDate(a.serviceDate)}
      </Muted>
      <View style={{ marginTop: space.sm }}>
        <KV label="Orders" value={`${a.orderCount} (${items} items)`} />
        <KV label="Deliver to" value={a.zoneName} />
        <KV label="You earn" value={formatKobo(a.deliveryEarningsKobo)} />
      </View>
      {accepted ? (
        <View style={{ marginTop: space.sm, padding: space.sm, borderRadius: 8, backgroundColor: c.primarySoft }}>
          <Text style={{ color: c.primaryText, fontFamily: fonts.semibold, fontSize: 13 }}>
            Show the vendor your name and selfie. Check every order number before you confirm pickup.
          </Text>
        </View>
      ) : null}
      <ButtonRow>
        {a.status === 'assigned' ? (
          <>
            <Button title="Accept" loading={accept.isPending} onPress={() => accept.run()} style={{ flex: 1 }} />
            <Button
              title="Decline"
              variant="secondary"
              loading={decline.isPending}
              style={{ flex: 1 }}
              onPress={() =>
                prompt({ title: 'Decline this job?', message: 'Optional: tell dispatch why.', placeholder: 'Reason (optional)', confirmLabel: 'Decline', danger: true, onConfirm: (r) => decline.run(r) })
              }
            />
          </>
        ) : null}
        {accepted ? (
          <>
            {a.status === 'accepted' ? <Button title="I have arrived" variant="secondary" loading={arrived.isPending} onPress={() => arrived.run()} style={{ flex: 1 }} /> : null}
            <Button
              title="Confirm pickup"
              loading={pickup.isPending}
              style={{ flex: 1 }}
              onPress={() =>
                prompt({
                  title: `Picked up all ${a.orderCount} order(s)?`,
                  message: 'Confirm only when every order from this vendor is with you.',
                  noInput: true,
                  confirmLabel: 'Confirm pickup',
                  onConfirm: () => pickup.run(),
                })
              }
            />
          </>
        ) : null}
      </ButtonRow>
      <ButtonRow>
        {a.vendorPhone ? <Button small variant="ghost" title="Call vendor" onPress={() => callPhone(a.vendorPhone)} /> : null}
        {accepted ? <Button small variant="ghost" title="Batch chat" onPress={() => router.push({ pathname: '/chat/[batchId]', params: { batchId: a.batchId, title: a.vendorDisplayName } })} /> : null}
        <Button small variant="ghost" title="Route" onPress={() => router.push(`/route/${a.id}`)} />
      </ButtonRow>
    </Card>
  );
}
