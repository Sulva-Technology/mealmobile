import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Clock, XCircle } from 'lucide-react-native';
import { ApiError } from '@mealdirect/core';
import { getPaymentStatus, initializePaystack, paymentVerdict } from '@mealdirect/core/customer';
import { Button, Heading, Screen, Txt, space, useTheme } from '@mealdirect/ui';
import { PaystackSheet, type PaystackExit } from '@/components/PaystackSheet';
import { cqk } from '@/lib/customer';

type Phase = 'starting' | 'paying' | 'checking' | 'paid' | 'failed' | 'unfinished' | 'pending' | 'error';

const POLL_MS = 3000;
const MAX_POLLS = 20; // about a minute, like the web PaymentStatusView

/**
 * Paystack payment for an order. Payment truth comes from the backend (its first
 * status read actively verifies with Paystack), never from the checkout page itself.
 */
export default function PayOrder() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const { c } = useTheme();
  const router = useRouter();
  const qc = useQueryClient();
  const [phase, setPhase] = useState<Phase>('starting');
  const [url, setUrl] = useState<string | null>(null);
  const [sheetUrl, setSheetUrl] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const polls = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const alive = useRef(true);

  useEffect(() => () => {
    alive.current = false;
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const start = useCallback(async () => {
    setPhase('starting');
    setMessage(null);
    try {
      // Already paid (e.g. coming back to this screen)? Skip Paystack.
      const st = await getPaymentStatus(orderId).catch(() => null);
      if (paymentVerdict(st) === 'paid') return setPhase('paid');
      const init = await initializePaystack(orderId);
      if (!alive.current) return;
      setUrl(init.authorizationUrl);
      setSheetUrl(init.authorizationUrl);
      setPhase('paying');
    } catch (e) {
      setMessage(e instanceof ApiError ? e.message : 'Could not start payment.');
      setPhase('error');
    }
  }, [orderId]);

  useEffect(() => {
    void start();
  }, [start]);

  const check = useCallback(
    async (closedEarly: boolean) => {
      if (timer.current) clearTimeout(timer.current);
      const st = await getPaymentStatus(orderId).catch(() => null);
      if (!alive.current) return;
      const v = paymentVerdict(st);
      if (v === 'paid') {
        setPhase('paid');
        void qc.invalidateQueries({ queryKey: cqk.orders() });
        void qc.invalidateQueries({ queryKey: cqk.order(orderId) });
        return;
      }
      if (v === 'failed') return setPhase('failed');
      if (closedEarly) return setPhase('unfinished');
      polls.current += 1;
      if (polls.current >= MAX_POLLS) return setPhase('pending');
      timer.current = setTimeout(() => void check(false), POLL_MS);
    },
    [orderId, qc],
  );

  const onExit = (how: PaystackExit) => {
    setSheetUrl(null);
    polls.current = 0;
    setPhase('checking');
    // Closed with the X: check once; if nothing is paid, offer to continue.
    void check(how === 'closed');
  };

  const icon =
    phase === 'paid' ? <CheckCircle2 color={c.success} size={64} /> :
    phase === 'failed' || phase === 'error' ? <XCircle color={c.danger} size={64} /> :
    phase === 'pending' || phase === 'unfinished' ? <Clock color={c.warning} size={64} /> :
    <ActivityIndicator color={c.primaryText} size="large" />;

  const title = {
    starting: 'Starting secure payment…',
    paying: 'Complete payment in the Paystack window',
    checking: 'Confirming your payment…',
    paid: 'Payment confirmed',
    failed: 'Payment did not go through',
    unfinished: 'Payment not finished',
    pending: 'Still confirming',
    error: 'Could not start payment',
  }[phase];

  const body = {
    starting: 'Hold on a moment.',
    paying: 'Card, bank transfer and USSD are all supported.',
    checking: 'Checking with Paystack. This takes a few seconds.',
    paid: 'Your order is with the kitchen. You can follow it live.',
    failed: 'No money was taken for this attempt. You can try again.',
    unfinished: 'Your order is saved and waiting for payment. Continue when you are ready.',
    pending: 'Paystack has not confirmed yet. If you were charged, it will show here shortly, so do not pay twice.',
    error: message ?? 'Try again in a moment.',
  }[phase];

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Payment', headerBackVisible: phase !== 'checking' }} />
      <View style={{ alignItems: 'center', paddingTop: space.xxl * 1.5, gap: space.md }}>
        {icon}
        <Heading size="xl" style={{ textAlign: 'center' }}>{title}</Heading>
        <Txt muted style={{ textAlign: 'center', paddingHorizontal: space.lg }}>{body}</Txt>
      </View>
      <View style={{ gap: space.sm, marginTop: space.xl }}>
        {phase === 'paid' ? <Button title="Track my order" onPress={() => router.replace(`/orders/${orderId}?placed=1`)} /> : null}
        {phase === 'paying' && url ? <Button title="Open payment window" onPress={() => setSheetUrl(url)} /> : null}
        {phase === 'unfinished' && url ? <Button title="Continue payment" onPress={() => { setPhase('paying'); setSheetUrl(url); }} /> : null}
        {phase === 'failed' || phase === 'error' ? <Button title="Try again" onPress={() => void start()} /> : null}
        {phase === 'pending' ? <Button title="Check again" onPress={() => { polls.current = 0; setPhase('checking'); void check(false); }} /> : null}
        {phase !== 'paid' && phase !== 'starting' && phase !== 'checking' ? (
          <Button title="View order" variant="secondary" onPress={() => router.replace(`/orders/${orderId}`)} />
        ) : null}
      </View>
      <PaystackSheet url={sheetUrl} onExit={onExit} />
    </Screen>
  );
}
