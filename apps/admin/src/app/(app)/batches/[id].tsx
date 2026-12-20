import { useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { formatDate, formatKobo, formatTime, shortId, titleize } from '@mealdirect/core';
import type { Batch, RiderListItem } from '@mealdirect/core/admin';
import { Badge, Button, ButtonRow, Card, Empty, KV, Loading, Muted, Row, Section, font, radius, space, useAction, usePrompt, fonts, makeStyles, useTheme } from '@mealdirect/ui';
import { useAdmin, useAdminApi } from '@/lib/admin';
import { Detail } from '@/components/Detail';

export default function BatchDetail() {
  const { c } = useTheme();
  const s = useSStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const api = useAdminApi();
  const router = useRouter();
  const { can, campusName } = useAdmin();
  const prompt = usePrompt();
  const [picker, setPicker] = useState<null | { reassign: boolean; campusId: string }>(null);
  const [draft, setDraft] = useState('');
  const invalidate = [['batch', id], ['batches']];

  const chat = useQuery({ queryKey: ['batch-chat', id], queryFn: () => api.getBatchChat(id, { limit: 100 }), refetchInterval: 15_000 });
  const assign = useAction(
    (a: { riderId: string; reassign: boolean }) => (a.reassign ? api.reassignRider(id, a.riderId) : api.assignRider(id, a.riderId)),
    { invalidate, success: 'Rider assigned.' },
  );
  const vendorDelivery = useAction((vendorId: string) => api.assignVendorDelivery(id, vendorId), { invalidate, success: 'Vendor will deliver.' });
  const cancelAssignment = useAction(() => api.cancelBatchAssignment(id), { invalidate, success: 'Assignment cancelled.' });
  const close = useAction(() => api.closeBatch(id), { invalidate, success: 'Batch closed.' });
  const send = useAction((body: string) => api.sendBatchChat(id, body), {
    invalidate: [['batch-chat', id]],
    onSuccess: () => setDraft(''),
  });
  const manage = can('rider.manage');

  return (
    <Detail<Batch> title="Batch" queryKey={['batch', id]} fetch={() => api.getBatch(id)}>
      {(b) => (
        <>
          <Card>
            <Text style={{ fontSize: 22, fontFamily: fonts.display, color: c.ink }}>Batch {b.batchNumber}</Text>
            <Muted style={{ marginBottom: 8 }}>{b.vendorDisplayName}</Muted>
            <ButtonRow>
              <Badge status={b.status} />
              {b.assignmentStatus ? <Badge status={b.assignmentStatus} label={`Rider: ${titleize(b.assignmentStatus)}`} /> : null}
            </ButtonRow>
          </Card>
          <Section title="Details">
            <Card>
              <KV label="Campus" value={campusName(b.campusId)} />
              <KV label="Service date" value={formatDate(b.serviceDate)} />
              <KV label="Delivery" value={titleize(b.deliveryMode)} />
              <KV label="Orders" value={b.orderCount} />
              <KV label="Rider earnings" value={formatKobo(b.deliveryEarningsKobo)} />
              <KV label="Rider" value={b.riderId ? shortId(b.riderId) : 'Unassigned'} mono={!!b.riderId} />
            </Card>
            {b.riderId ? (
              <ButtonRow>
                <Button title="Open rider" variant="secondary" onPress={() => router.push(`/riders/${b.riderId}`)} />
              </ButtonRow>
            ) : null}
          </Section>

          {manage ? (
            <Section title="Dispatch">
              <ButtonRow>
                <Button
                  title={b.riderId ? 'Reassign rider' : 'Assign rider'}
                  loading={assign.isPending}
                  onPress={() => setPicker({ reassign: !!b.riderId, campusId: b.campusId })}
                />
                <Button
                  title="Vendor delivers"
                  variant="secondary"
                  loading={vendorDelivery.isPending}
                  onPress={() =>
                    prompt({
                      title: `Let ${b.vendorDisplayName} deliver?`,
                      noInput: true,
                      confirmLabel: 'Confirm',
                      onConfirm: () => vendorDelivery.run(b.vendorId),
                    })
                  }
                />
                {b.assignmentId ? (
                  <Button
                    title="Cancel assignment"
                    variant="secondary"
                    loading={cancelAssignment.isPending}
                    onPress={() => prompt({ title: 'Cancel rider assignment?', noInput: true, danger: true, confirmLabel: 'Cancel assignment', onConfirm: () => cancelAssignment.run() })}
                  />
                ) : null}
                <Button
                  title="Close batch"
                  variant="danger"
                  loading={close.isPending}
                  onPress={() => prompt({ title: 'Close this batch?', message: 'No more orders will join it.', noInput: true, danger: true, confirmLabel: 'Close batch', onConfirm: () => close.run() })}
                />
              </ButtonRow>
            </Section>
          ) : null}

          <Section title={`Orders (${b.orders?.length ?? 0})`}>
            <Card style={{ padding: 0, overflow: 'hidden' }}>
              {b.orders?.length ? (
                b.orders.map((o) => (
                  <Row
                    key={o.id}
                    title={`#${o.orderNumber}`}
                    subtitle={`${o.locationName}${o.roomNumber ? ` · Room ${o.roomNumber}` : ''}`}
                    right={formatKobo(o.totalKobo)}
                    status={o.orderStatus}
                    onPress={() => router.push(`/orders/${o.id}`)}
                  />
                ))
              ) : (
                <Empty text="No orders in this batch." />
              )}
            </Card>
          </Section>

          <Section title="Delivery chat">
            <Card>
              {chat.data?.data.length ? (
                chat.data.data.map((m) => (
                  <View key={m.id} style={[s.msg, m.mine ? s.mine : s.theirs]}>
                    <Text style={s.msgMeta}>
                      {m.senderLabel} · {titleize(m.senderRole)} · {formatTime(m.createdAt)}
                    </Text>
                    <Text style={s.msgBody}>{m.body}</Text>
                  </View>
                ))
              ) : (
                <Muted>No messages yet.</Muted>
              )}
              <View style={s.composer}>
                <TextInput
                  value={draft}
                  onChangeText={setDraft}
                  placeholder="Message rider, vendor and customers…"
                  placeholderTextColor={c.muted}
                  style={s.input}
                  multiline
                />
                <Button title="Send" onPress={() => draft.trim() && send.run(draft.trim())} loading={send.isPending} disabled={!draft.trim()} />
              </View>
            </Card>
          </Section>

          <RiderPicker
            visible={!!picker}
            campusId={picker?.campusId}
            onClose={() => setPicker(null)}
            onPick={(r) => {
              const reassign = !!picker?.reassign;
              setPicker(null);
              prompt({
                title: `${reassign ? 'Reassign' : 'Assign'} to ${r.displayName}?`,
                noInput: true,
                confirmLabel: 'Assign',
                onConfirm: () => assign.run({ riderId: r.id, reassign }),
              });
            }}
          />
        </>
      )}
    </Detail>
  );
}

function RiderPicker({
  visible,
  campusId,
  onClose,
  onPick,
}: {
  visible: boolean;
  campusId?: string;
  onClose: () => void;
  onPick: (r: RiderListItem) => void;
}) {
  const { c } = useTheme();
  const s = useSStyles();
  const api = useAdminApi();
  const q = useQuery({
    queryKey: ['riders', 'verified', campusId],
    queryFn: () => api.getRiders({ campusId, status: 'verified', limit: 100 }),
    enabled: visible && !!campusId,
  });
  const riders = [...(q.data?.data ?? [])].sort((a, b) => Number(b.available) - Number(a.available));
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} transparent>
      <View style={s.backdrop}>
        <View style={s.sheet}>
          <View style={s.sheetHead}>
            <Text style={s.sheetTitle}>Choose a verified rider</Text>
            <Pressable onPress={onClose} hitSlop={12}>
              <Text style={{ color: c.primaryText, fontFamily: fonts.bold, fontSize: font.md }}>Close</Text>
            </Pressable>
          </View>
          {q.isLoading ? (
            <Loading />
          ) : (
            <FlatList
              data={riders}
              keyExtractor={(r) => r.id}
              ListEmptyComponent={<Empty text="No verified riders on this campus." />}
              renderItem={({ item }) => (
                <Row
                  title={item.displayName}
                  subtitle={item.phone ?? undefined}
                  status={item.available ? 'available' : 'neutral'}
                  onPress={() => onPick(item)}
                />
              )}
            />
          )}
        </View>
      </View>
    </Modal>
  );
}

const useSStyles = makeStyles((c) => ({
  msg: { padding: space.md, borderRadius: radius.md, marginBottom: space.sm, maxWidth: '90%' },
  mine: { backgroundColor: c.primarySoft, alignSelf: 'flex-end' },
  theirs: { backgroundColor: c.canvas, alignSelf: 'flex-start' },
  msgMeta: { fontSize: font.xs, color: c.muted, marginBottom: 2 },
  msgBody: { fontSize: font.md, color: c.ink },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, marginTop: space.md },
  input: {
    flex: 1,
    minHeight: 46,
    maxHeight: 120,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: 10,
    fontSize: font.md,
    color: c.ink,
  },
  backdrop: { flex: 1, backgroundColor: 'rgba(16,35,28,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: c.surface, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, maxHeight: '80%', minHeight: '50%' },
  sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: space.lg, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border },
  sheetTitle: { fontSize: font.lg, fontFamily: fonts.display, color: c.ink },
}));
