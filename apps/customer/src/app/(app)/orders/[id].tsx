import { useEffect, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bike, CheckCircle2, MessageCircle, RotateCcw, Star } from 'lucide-react-native';
import { ApiError, formatDate, formatDateTime, formatKobo, formatTime } from '@mealdirect/core';
import {
  ESCALATION_CATEGORIES, STATUS_LABEL, STATUS_TONE, canPay, createEscalation, createReview, displayStatus,
  getOrder, getOrderTracking, isActiveOrder, isDoneOrder, listEscalations, orderTimeline,
} from '@mealdirect/core/customer';
import {
  Badge, Button, ButtonRow, Card, ErrorView, Heading, KV, Loading, Screen, Section, SelectField, Sheet, TextField, Txt,
  radius, space, usePrompt, useTheme, useToast,
} from '@mealdirect/ui';
import { cqk, kv } from '@/lib/customer';
import { useCart } from '@/lib/cart';

export default function OrderDetail() {
  const { id, placed } = useLocalSearchParams<{ id: string; placed?: string }>();
  const { c } = useTheme();
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();
  const prompt = usePrompt();
  const { cart, loadOrder } = useCart();

  const q = useQuery({
    queryKey: cqk.order(id),
    queryFn: () => getOrder(id),
    refetchInterval: (query) => (query.state.data && isActiveOrder(displayStatus(query.state.data)) ? 15_000 : false),
  });
  const o = q.data;
  const status = o ? displayStatus(o) : undefined;
  const tracking = useQuery({
    queryKey: cqk.tracking(id),
    queryFn: () => getOrderTracking(id),
    enabled: status === 'ready' || status === 'out_for_delivery',
    refetchInterval: 15_000,
    retry: false,
  });
  const escalations = useQuery({ queryKey: cqk.escalations(id), queryFn: () => listEscalations(id), enabled: !!o && !canPay(status!), retry: false });

  const [reviewed, setReviewed] = useState(false);
  const [rateOpen, setRateOpen] = useState(false);
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  const [issueOpen, setIssueOpen] = useState(false);
  const [category, setCategory] = useState('');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void kv.get(`md_reviewed_${id}`).then((v) => setReviewed(v === '1')).catch(() => {});
  }, [id]);

  if (q.isLoading) return <Loading />;
  if (!o || !status) return <ErrorView error={q.error ?? new Error('Order not found.')} onRetry={() => void q.refetch()} />;

  const t = tracking.data;
  const code = o.deliveryHandoff?.code ?? o.deliveryCode;
  const showCode = !!code && (status === 'paid' || status === 'ready' || status === 'out_for_delivery');
  const chatOpen = !!o.batchId && (status === 'ready' || status === 'out_for_delivery' || status === 'delivered');
  const canReport = !canPay(status) && status !== 'cancelled' && status !== 'expired' && status !== 'refunded';

  const reorder = () => {
    const go = () => {
      loadOrder(o);
      router.push('/cart');
    };
    if (cart && cart.items.length) {
      prompt({ title: 'Replace your cart?', message: 'Your current cart will be replaced with this order.', noInput: true, confirmLabel: 'Replace', onConfirm: go });
    } else go();
  };

  const submitReview = async () => {
    if (!stars) return;
    setBusy(true);
    try {
      await createReview(id, stars, comment);
      toast.success('Thanks for the rating!');
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 409)) {
        toast.error(e instanceof ApiError ? e.message : 'Could not send your rating.');
        setBusy(false);
        return;
      }
      toast.success('You already rated this order.');
    }
    await kv.set(`md_reviewed_${id}`, '1').catch(() => {});
    setReviewed(true);
    setRateOpen(false);
    setBusy(false);
  };

  const submitIssue = async () => {
    if (!category || details.trim().length < 10) return;
    setBusy(true);
    try {
      await createEscalation(id, category, details.trim());
      toast.success('Reported. Support will get back to you.');
      setIssueOpen(false);
      setDetails('');
      setCategory('');
      void escalations.refetch();
      void q.refetch();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Could not send your report.');
    } finally {
      setBusy(false);
    }
  };

  const mapUrl =
    t?.rider?.latitude != null && t.rider.longitude != null
      ? `https://www.google.com/maps/search/?api=1&query=${t.rider.latitude},${t.rider.longitude}`
      : null;

  return (
    <Screen refreshing={q.isRefetching} onRefresh={() => { void q.refetch(); void tracking.refetch(); }}>
      <Stack.Screen options={{ title: `Order #${o.orderNumber}` }} />

      {placed && status !== 'pending_payment' ? (
        <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center', backgroundColor: c.tones.success.bg, padding: space.md, borderRadius: radius.md, marginBottom: space.md }}>
          <CheckCircle2 color={c.success} size={20} />
          <Txt weight="semibold" style={{ color: c.tones.success.fg, flex: 1 }}>Order placed! The kitchen has it.</Txt>
        </View>
      ) : null}

      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Heading size="lg" style={{ flex: 1 }}>{o.vendorDisplayName}</Heading>
          <Badge label={STATUS_LABEL[status] ?? status} tone={STATUS_TONE[status] ?? 'neutral'} />
        </View>
        <KV label="Delivery" value={`${formatDate(`${o.serviceDate}T12:00:00Z`)} · ${o.deliverySlotName}`} />
        <KV label="To" value={`${o.locationName}${o.roomNumber ? `, room ${o.roomNumber}` : ''}`} />
        <KV label="Placed" value={formatDateTime(o.createdAt)} />
        {canPay(status) ? (
          <Button title={`Pay ${formatKobo(o.totalKobo)}`} style={{ marginTop: space.md }} onPress={() => router.push(`/pay/${o.id}`)} />
        ) : null}
      </Card>

      {showCode ? (
        <Card style={{ marginTop: space.md, alignItems: 'center', backgroundColor: c.primary, borderColor: c.primary }}>
          <Txt size="sm" style={{ color: '#CFE6DC' }}>Delivery code</Txt>
          <Txt selectable style={{ color: c.white, fontSize: 40, fontFamily: 'SpaceGrotesk_700Bold', letterSpacing: 8 }}>{code}</Txt>
          <Txt size="sm" style={{ color: '#CFE6DC', textAlign: 'center' }}>
            {o.deliveryHandoff?.instruction || 'Give this code to your rider only when your food is in your hands.'}
          </Txt>
        </Card>
      ) : null}

      {t && (status === 'ready' || status === 'out_for_delivery') ? (
        <Card style={{ marginTop: space.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <Bike color={c.primaryText} size={28} />
            <View style={{ flex: 1 }}>
              <Txt weight="bold" size="lg">
                {t.phase === 'on_the_way' ? (t.etaMinutes != null ? `Arriving in about ${Math.max(1, t.etaMinutes)} min` : 'On the way') : t.phase === 'awaiting_pickup' ? 'Waiting for pickup' : 'Preparing'}
              </Txt>
              <Txt muted size="sm">
                {t.rider ? `${t.rider.displayName} is your rider` : 'A rider will be assigned soon'}
                {t.stopsBeforeYou ? ` · ${t.stopsBeforeYou} stop${t.stopsBeforeYou === 1 ? '' : 's'} before you` : ''}
              </Txt>
              {t.rider?.stale ? <Txt size="xs" style={{ color: c.warning }}>Rider location last seen {formatTime(t.rider.lastSeenAt)}</Txt> : null}
            </View>
          </View>
          {mapUrl ? <Button title="See rider on map" variant="secondary" small style={{ marginTop: space.md }} onPress={() => void Linking.openURL(mapUrl)} /> : null}
        </Card>
      ) : null}

      <ButtonRow>
        {chatOpen ? <Button title="Chat with rider" small variant="secondary" icon={<MessageCircle color={c.ink} size={16} />} onPress={() => router.push(`/chat/${o.batchId}`)} /> : null}
        {isDoneOrder(status) && !reviewed ? <Button title="Rate order" small variant="secondary" icon={<Star color={c.ink} size={16} />} onPress={() => setRateOpen(true)} /> : null}
        <Button title="Reorder" small variant="secondary" icon={<RotateCcw color={c.ink} size={16} />} onPress={reorder} />
      </ButtonRow>

      <Section title="Progress">
        <Card>
          {orderTimeline(o).map((s, i, arr) => {
            const dot = s.state === 'done' ? c.success : s.state === 'current' ? c.primary : c.border;
            return (
              <View key={s.key} style={{ flexDirection: 'row', gap: space.md }}>
                <View style={{ alignItems: 'center', width: 16 }}>
                  <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: dot, marginTop: 3 }} />
                  {i < arr.length - 1 ? <View style={{ flex: 1, width: 2, backgroundColor: c.border, marginVertical: 2 }} /> : null}
                </View>
                <View style={{ flex: 1, paddingBottom: space.md }}>
                  <Txt weight={s.state === 'todo' ? 'regular' : 'semibold'} muted={s.state === 'todo'}>{s.title}</Txt>
                  <Txt size="sm" muted>{s.description}</Txt>
                  {s.at && s.state !== 'todo' ? <Txt size="xs" muted>{formatDateTime(s.at)}</Txt> : null}
                </View>
              </View>
            );
          })}
        </Card>
      </Section>

      <Section title="Items">
        <Card>
          {o.items.map((it) => (
            <KV key={it.id} label={`${it.quantity} × ${it.itemName}${it.soupName ? ` (${it.soupName})` : ''}`} value={formatKobo(it.lineTotalKobo)} />
          ))}
          <View style={{ height: 1, backgroundColor: c.border, marginVertical: space.sm }} />
          <KV label="Food" value={formatKobo(o.foodSubtotalKobo)} />
          <KV label="Delivery" value={formatKobo(o.deliveryFeeKobo)} />
          {o.serviceFeeKobo > 0 ? <KV label="Service fee" value={formatKobo(o.serviceFeeKobo)} /> : null}
          {o.largeOrderSurchargeKobo > 0 ? <KV label="Large-order fee" value={formatKobo(o.largeOrderSurchargeKobo)} /> : null}
          {o.discountKobo > 0 ? <KV label="Discount" value={`-${formatKobo(o.discountKobo)}`} /> : null}
          <KV label="Total" value={formatKobo(o.totalKobo)} />
          {o.latestPayment?.providerReference ? <KV label="Payment ref" value={o.latestPayment.providerReference} mono /> : null}
        </Card>
      </Section>

      {escalations.data?.length ? (
        <Section title="Support">
          <Card>
            {escalations.data.map((e) => (
              <View key={e.id} style={{ paddingVertical: space.sm }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Txt weight="semibold">{ESCALATION_CATEGORIES.find((x) => x.value === e.category)?.label ?? e.category}</Txt>
                  <Badge status={e.status} />
                </View>
                <Txt size="sm" muted>{e.description}</Txt>
                {e.resolution ? <Txt size="sm" style={{ marginTop: 4 }}>Reply: {e.resolution}</Txt> : null}
              </View>
            ))}
          </Card>
        </Section>
      ) : null}

      {canReport ? <Button title="Report a problem" variant="ghost" onPress={() => setIssueOpen(true)} /> : null}

      <Sheet
        visible={rateOpen}
        onClose={() => setRateOpen(false)}
        title="Rate this order"
        footer={<Button title="Send rating" style={{ flex: 1 }} disabled={!stars} loading={busy} onPress={submitReview} />}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: space.md, marginVertical: space.md }}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Pressable key={n} onPress={() => setStars(n)} accessibilityLabel={`${n} star${n > 1 ? 's' : ''}`} hitSlop={6}>
              <Star size={36} color={c.accent} fill={n <= stars ? c.accent : 'transparent'} />
            </Pressable>
          ))}
        </View>
        <TextField label="Comment (optional)" value={comment} onChangeText={setComment} multiline maxLength={1000} placeholder="How was the food and delivery?" />
      </Sheet>

      <Sheet
        visible={issueOpen}
        onClose={() => setIssueOpen(false)}
        title="Report a problem"
        footer={<Button title="Send report" style={{ flex: 1 }} disabled={!category || details.trim().length < 10} loading={busy} onPress={submitIssue} />}
      >
        <SelectField label="What went wrong?" value={category} options={ESCALATION_CATEGORIES} onChange={setCategory} />
        <TextField label="Details" value={details} onChangeText={setDetails} multiline maxLength={2000} placeholder="Tell us what happened (at least 10 characters)" />
      </Sheet>
    </Screen>
  );
}
