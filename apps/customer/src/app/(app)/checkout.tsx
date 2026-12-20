import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import { CreditCard, Wallet as WalletIcon } from 'lucide-react-native';
import { ApiError, formatDate, formatKobo } from '@mealdirect/core';
import {
  buildOrderPayload, createOrder, isHostel, quoteOrder, slotLabel, validatePromo, type PaymentMethod,
} from '@mealdirect/core/customer';
import {
  Button, Card, ErrorView, Heading, KV, Loading, Screen, SelectField, TextField, Toggle, Txt, radius, space, useTheme,
} from '@mealdirect/ui';
import { useCart } from '@/lib/cart';
import { cqk, useLocations, useMe, useSlots, useWallet } from '@/lib/customer';

export default function Checkout() {
  const { c } = useTheme();
  const router = useRouter();
  const qc = useQueryClient();
  const { profile, campusId } = useMe();
  const { cart, clear, date, slotId } = useCart();
  const locations = useLocations(campusId);
  const slots = useSlots(campusId, date);
  const wallet = useWallet();

  const [locationId, setLocationId] = useState(profile?.defaultLocationId ?? '');
  const [room, setRoom] = useState('');
  const [promoInput, setPromoInput] = useState('');
  const [promo, setPromo] = useState('');
  const [promoMsg, setPromoMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [promoBusy, setPromoBusy] = useState(false);
  const [pointDelivery, setPointDelivery] = useState(false);
  const [method, setMethod] = useState<PaymentMethod>('paystack');
  const [acceptSurcharge, setAcceptSurcharge] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);

  const location = locations.data?.find((l) => l.id === locationId);
  const slot = slots.data?.find((s) => s.id === slotId);
  const needRoom = isHostel(location);

  const payload = useMemo(
    () =>
      cart && locationId && slotId
        ? buildOrderPayload({ cart, campusId, locationId, promotionCode: promo, roomNumber: needRoom ? room : undefined, pointDelivery, paymentMethod: method })
        : null,
    [cart, campusId, locationId, slotId, promo, room, needRoom, pointDelivery, method],
  );
  // The quote ignores the room number; keep it out of the key so typing does not refetch.
  const quoteKey = payload ? JSON.stringify({ ...payload, roomNumber: undefined }) : '';
  const quote = useQuery({
    queryKey: cqk.quote(quoteKey),
    queryFn: () => quoteOrder({ ...payload!, roomNumber: undefined }),
    enabled: !!payload,
    retry: false,
    staleTime: 30_000,
  });

  // One idempotency key per distinct order: a retry after a network drop cannot make a second order.
  const idemKey = useRef<string>(Crypto.randomUUID());
  useEffect(() => {
    idemKey.current = Crypto.randomUUID();
  }, [quoteKey, room]);

  useEffect(() => {
    if (!quote.data?.exceedsStandardCap) setAcceptSurcharge(false);
  }, [quote.data?.exceedsStandardCap]);

  if (!cart) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Checkout' }} />
        <Txt muted>Your cart is empty.</Txt>
        <Button title="Browse kitchens" onPress={() => router.navigate('/')} style={{ marginTop: space.md }} />
      </Screen>
    );
  }
  if (locations.isLoading) return <Loading />;

  const q = quote.data;
  const unavailable = q ? q.items.filter((it) => (it.remainingQuantity ?? Infinity) < it.quantity) : [];
  const surchargeNeeded = !!q?.exceedsStandardCap && method === 'paystack';
  const w = wallet.data;
  const walletFrozen = w?.status === 'frozen';
  const walletShort = method === 'wallet' && !!w && !!q && w.balanceKobo < q.totalKobo;

  const blockers: string[] = [];
  if (!slotId) blockers.push('Pick a delivery time.');
  if (!locationId) blockers.push('Choose where to deliver.');
  if (needRoom && !room.trim()) blockers.push('Enter your room number.');
  if (unavailable.length) blockers.push('Some items are sold out for this time. Reduce them or pick another time.');
  if (surchargeNeeded && !acceptSurcharge) blockers.push('Accept the large-order fee to continue.');
  if (method === 'wallet' && walletFrozen) blockers.push('Your wallet is frozen. Pay with card or contact support.');
  if (walletShort) blockers.push('Your wallet balance is too low. Top up or pay with card.');
  if (payload && !q && !quote.isLoading) blockers.push('Could not confirm the price. Pull to retry.');

  const applyPromo = async () => {
    const code = promoInput.trim();
    if (!code) return;
    setPromoBusy(true);
    const res = await validatePromo(code, q?.foodSubtotalKobo ?? 0);
    setPromoBusy(false);
    if (res.valid) {
      setPromo(code);
      setPromoMsg({ ok: true, text: res.discountKobo ? `Code applied: ${formatKobo(res.discountKobo)} off.` : 'Code applied.' });
    } else {
      setPromo('');
      setPromoMsg({ ok: false, text: res.message || 'Invalid or expired code.' });
    }
  };

  const place = async () => {
    if (!payload || blockers.length || placing) return;
    setPlacing(true);
    setError(null);
    try {
      const body = { ...payload, ...(surchargeNeeded && acceptSurcharge ? { acceptLargeOrderSurcharge: true } : {}) };
      const created = await createOrder(body, idemKey.current);
      clear();
      void qc.invalidateQueries({ queryKey: cqk.orders() });
      void qc.invalidateQueries({ queryKey: cqk.wallet() });
      if (method === 'wallet') router.replace(`/orders/${created.orderId}?placed=1`);
      else router.replace(`/pay/${created.orderId}`);
    } catch (e) {
      const err = e instanceof ApiError ? e : null;
      const msg = err?.message || 'Could not place your order. Try again.';
      if (err?.status === 402 || err?.code === 'WALLET_INSUFFICIENT_BALANCE') {
        const short = (err.details as { shortfallKobo?: number } | undefined)?.shortfallKobo;
        setError(short ? `Your wallet is short by ${formatKobo(short)}. Top up or pay with card.` : 'Your wallet balance is too low. Top up or pay with card.');
        void wallet.refetch();
      } else if (/acceptLargeOrderSurcharge/i.test(msg)) {
        setAcceptSurcharge(false);
        setError('This order is above the standard ₦2,490 limit. Accept the large-order fee to continue.');
        void quote.refetch();
      } else {
        setError(msg);
        void quote.refetch();
      }
    } finally {
      setPlacing(false);
    }
  };

  const MethodCard = ({ value, title, sub, icon }: { value: PaymentMethod; title: string; sub: string; icon: ReactNode }) => {
    const on = method === value;
    const off = value === 'wallet' && !w;
    return (
      <Pressable
        onPress={off ? undefined : () => setMethod(value)}
        style={{ flex: 1, padding: space.md, borderRadius: radius.md, borderWidth: 1.5, borderColor: on ? c.primary : c.border, backgroundColor: on ? c.primarySoft : c.surface, opacity: off ? 0.5 : 1, gap: 4 }}
      >
        {icon}
        <Txt weight="bold">{title}</Txt>
        <Txt size="xs" muted>{sub}</Txt>
      </Pressable>
    );
  };

  return (
    <Screen refreshing={quote.isRefetching} onRefresh={() => { void quote.refetch(); void wallet.refetch(); }}>
      <Stack.Screen options={{ title: 'Checkout' }} />

      <Heading size="lg" style={{ marginBottom: space.sm }}>Delivery</Heading>
      <Card>
        <KV label="Kitchen" value={cart.vendorName} />
        <KV label="Day" value={formatDate(`${date}T12:00:00Z`)} />
        <KV label="Time" value={slot ? slotLabel(slot) : 'Not chosen'} />
        <View style={{ marginTop: space.md }}>
          <SelectField
            label="Deliver to"
            value={locationId}
            options={(locations.data ?? []).map((l) => ({ value: l.id, label: `${l.name} · ${l.zoneName}` }))}
            onChange={setLocationId}
          />
          {location?.deliveryInstructions ? <Txt muted size="xs">{location.deliveryInstructions}</Txt> : null}
          {needRoom ? <TextField label="Room number" value={room} onChangeText={setRoom} placeholder="e.g. B12" autoCapitalize="characters" maxLength={20} /> : null}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: space.sm, gap: space.md }}>
          <View style={{ flex: 1 }}>
            <Txt weight="semibold">Deliver to my exact spot</Txt>
            <Txt size="xs" muted>Adds a small point-delivery fee.</Txt>
          </View>
          <Toggle value={pointDelivery} onChange={setPointDelivery} />
        </View>
      </Card>

      <Heading size="lg" style={{ marginTop: space.xl, marginBottom: space.sm }}>Pay with</Heading>
      <View style={{ flexDirection: 'row', gap: space.md }}>
        <MethodCard value="paystack" title="Card / transfer" sub="Paystack: card, bank, USSD" icon={<CreditCard color={c.primaryText} size={20} />} />
        <MethodCard
          value="wallet"
          title="Wallet"
          sub={w ? `Balance ${formatKobo(w.balanceKobo)}` : wallet.isLoading ? 'Loading…' : 'Unavailable'}
          icon={<WalletIcon color={c.primaryText} size={20} />}
        />
      </View>
      {method === 'paystack' && q?.exceedsStandardCap && w && !walletFrozen ? (
        <Txt size="sm" style={{ color: c.primaryText, marginTop: 6 }}>Pay from your wallet to skip the {formatKobo(q.largeOrderSurchargeKobo)} large-order fee.</Txt>
      ) : null}
      {method === 'wallet' && (walletShort || walletFrozen) ? (
        <Button title="Top up wallet" variant="secondary" small style={{ marginTop: space.sm }} onPress={() => router.push('/wallet')} />
      ) : null}

      <Heading size="lg" style={{ marginTop: space.xl, marginBottom: space.sm }}>Promo code</Heading>
      <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <TextField value={promoInput} onChangeText={(v) => { setPromoInput(v.toUpperCase()); if (promo) { setPromo(''); setPromoMsg(null); } }} placeholder="Enter code" autoCapitalize="characters" />
        </View>
        <Button title="Apply" variant="secondary" onPress={applyPromo} loading={promoBusy} disabled={!promoInput.trim()} />
      </View>
      {promoMsg ? <Txt size="sm" style={{ color: promoMsg.ok ? c.success : c.danger, marginTop: -6 }}>{promoMsg.text}</Txt> : null}

      <Heading size="lg" style={{ marginTop: space.xl, marginBottom: space.sm }}>Summary</Heading>
      <Card>
        {quote.isLoading ? <Txt muted>Confirming prices and stock…</Txt> : null}
        {quote.isError ? <ErrorView error={quote.error} onRetry={() => void quote.refetch()} /> : null}
        {q ? (
          <>
            {q.items.map((it) => (
              <KV key={it.menuItemId} label={`${it.quantity} × ${it.name}`} value={formatKobo(it.lineTotalKobo)} />
            ))}
            <View style={{ height: 1, backgroundColor: c.border, marginVertical: space.sm }} />
            <KV label="Food" value={formatKobo(q.foodSubtotalKobo)} />
            <KV label="Delivery" value={formatKobo(q.deliveryFeeKobo)} />
            {q.serviceFeeKobo > 0 ? <KV label="Service fee" value={formatKobo(q.serviceFeeKobo)} /> : null}
            {q.largeOrderSurchargeKobo > 0 ? <KV label="Large-order fee" value={formatKobo(q.largeOrderSurchargeKobo)} /> : null}
            {q.discountKobo > 0 ? <KV label="Discount" value={`-${formatKobo(q.discountKobo)}`} /> : null}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: space.sm }}>
              <Txt weight="bold" size="lg">Total</Txt>
              <Txt weight="bold" size="lg" style={{ color: c.primaryText }}>{formatKobo(q.totalKobo)}</Txt>
            </View>
            {unavailable.map((it) => (
              <Txt key={it.menuItemId} size="sm" style={{ color: c.danger, marginTop: 4 }}>
                {it.name}: only {Math.max(0, it.remainingQuantity)} left for this time.
              </Txt>
            ))}
          </>
        ) : null}
      </Card>

      {surchargeNeeded ? (
        <Card style={{ marginTop: space.md, borderColor: c.warning }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <View style={{ flex: 1 }}>
              <Txt weight="semibold">Large order</Txt>
              <Txt size="sm" muted>
                Orders above ₦2,490 paid by card carry a {formatKobo(q?.largeOrderSurchargeKobo ?? 0)} fee. Accept to continue, or pay from your wallet.
              </Txt>
            </View>
            <Toggle value={acceptSurcharge} onChange={setAcceptSurcharge} />
          </View>
        </Card>
      ) : null}

      {blockers.length && payload && !quote.isLoading ? <Txt size="sm" style={{ color: c.warning, marginTop: space.md }}>{blockers[0]}</Txt> : null}
      {error ? <Txt size="sm" style={{ color: c.danger, marginTop: space.md }}>{error}</Txt> : null}

      <Button
        title={q ? `${method === 'wallet' ? 'Pay from wallet' : 'Pay'} ${formatKobo(q.totalKobo)}` : 'Place order'}
        style={{ marginTop: space.lg }}
        loading={placing}
        disabled={!!blockers.length || quote.isLoading}
        onPress={place}
      />
      <Txt muted size="xs" style={{ marginTop: space.sm, textAlign: 'center' }}>
        {method === 'wallet' ? 'Paid instantly from your Meal Direct wallet.' : 'You will finish payment securely with Paystack.'}
      </Txt>
    </Screen>
  );
}
