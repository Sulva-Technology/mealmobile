import { useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { ApiError, formatKobo } from '@mealdirect/core';
import { Button, ButtonRow, Card, Muted, Section, useStyles } from './components';
import { useTheme } from './ThemeProvider';
import { fonts, space } from './theme';

export type WithdrawalBalance = {
  availableKobo: number;
  pendingKobo: number;
  processingKobo: number;
  minimumKobo: number;
  holdMinutes: number;
  withdrawalFeeKobo: number;
  receiveKobo: number;
  dailyLimitKobo: number;
  dailyRemainingKobo: number | null;
  payoutAccountReady: boolean;
  enabled: boolean;
  canWithdraw: boolean;
};

export type WithdrawalResult = { amountKobo: number; status: string };

function whyBlocked(b: WithdrawalBalance, settingsHint: string): string {
  if (!b.payoutAccountReady) return `An admin-approved payout bank account is required. ${settingsHint}`;
  if (b.availableKobo < b.minimumKobo) return `Minimum withdrawal is ${formatKobo(b.minimumKobo)}.`;
  if (b.dailyRemainingKobo !== null && b.availableKobo > b.dailyRemainingKobo) {
    return `This is above your daily limit. You can withdraw up to ${formatKobo(b.dailyRemainingKobo)} more today; contact support for a larger amount.`;
  }
  return '';
}

/**
 * Send available earnings to the approved bank account. Same rules as the web
 * card: hidden until withdrawals are on, one request at a time, confirm first.
 */
export function WithdrawalCard({
  queryKey,
  fetchBalance,
  request,
  invalidate = [],
  settingsHint = 'Add one in Settings.',
}: {
  queryKey: QueryKey;
  fetchBalance: () => Promise<WithdrawalBalance>;
  request: () => Promise<WithdrawalResult>;
  invalidate?: QueryKey[];
  settingsHint?: string;
}) {
  const { c } = useTheme();
  const qc = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'success' | 'info' | 'error'; text: string } | null>(null);
  const inFlight = useRef(false);
  const q = useQuery({ queryKey, queryFn: fetchBalance });
  const withdraw = useMutation({
    mutationFn: request,
    onSuccess: (r) => {
      const amount = formatKobo(r.amountKobo);
      setNotice(
        r.status === 'success'
          ? { tone: 'success', text: `${amount} was sent to your bank account.` }
          : { tone: 'info', text: `${amount} is on its way. Follow it in the history below.` },
      );
    },
    onError: (e) =>
      setNotice({
        tone: 'error',
        text: e instanceof ApiError ? e.message : 'We could not confirm the withdrawal. Check your history before trying again.',
      }),
    onSettled: () => {
      inFlight.current = false;
      setConfirming(false);
      void qc.invalidateQueries({ queryKey });
      invalidate.forEach((k) => void qc.invalidateQueries({ queryKey: k }));
    },
  });

  const b = q.data;
  if (!b || (!b.enabled && b.processingKobo === 0)) return null;
  const blocked = b.enabled && !b.canWithdraw ? whyBlocked(b, settingsHint) : '';
  const hold = Math.round(b.holdMinutes / 60) >= 1 ? `${Math.round(b.holdMinutes / 60)}h` : `${b.holdMinutes}m`;
  const color = notice?.tone === 'error' ? c.danger : notice?.tone === 'success' ? c.success : c.muted;

  return (
    <Section title="Withdraw earnings">
      <Card>
        <Muted>Earnings become withdrawable {hold} after delivery.</Muted>
        <View style={{ flexDirection: 'row', marginTop: space.md, gap: space.md }}>
          <Amount label="Available" value={b.availableKobo} strong />
          <Amount label="In hold" value={b.pendingKobo} />
          <Amount label="To bank" value={b.processingKobo} />
        </View>
        {b.availableKobo > 0 && b.withdrawalFeeKobo > 0 ? (
          <Muted style={{ marginTop: space.md }}>
            Withdrawing now: {formatKobo(b.withdrawalFeeKobo)} transfer fee, you receive {formatKobo(b.receiveKobo)}.
          </Muted>
        ) : null}
        {blocked ? <Muted style={{ marginTop: space.sm }}>{blocked}</Muted> : null}
        {notice ? <Text style={{ color, marginTop: space.sm, fontFamily: fonts.medium }}>{notice.text}</Text> : null}
        {b.canWithdraw ? (
          <View style={{ marginTop: space.md }}>
            {confirming ? (
              <>
                <Muted style={{ marginBottom: space.sm }}>
                  Send {formatKobo(b.receiveKobo)} to your approved payout account
                  {b.withdrawalFeeKobo > 0 ? ` (${formatKobo(b.withdrawalFeeKobo)} fee deducted)` : ''}?
                </Muted>
                <ButtonRow>
                  <Button
                    title="Confirm withdrawal"
                    loading={withdraw.isPending}
                    onPress={() => {
                      if (inFlight.current) return;
                      inFlight.current = true;
                      setNotice(null);
                      withdraw.mutate();
                    }}
                  />
                  <Button title="Cancel" variant="ghost" disabled={withdraw.isPending} onPress={() => setConfirming(false)} />
                </ButtonRow>
              </>
            ) : (
              <Button title={`Withdraw ${formatKobo(b.availableKobo)}`} onPress={() => setConfirming(true)} />
            )}
          </View>
        ) : null}
      </Card>
    </Section>
  );
}

function Amount({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  const { c } = useTheme();
  useStyles();
  return (
    <View style={{ flex: 1 }}>
      <Muted>{label}</Muted>
      <Text style={{ fontFamily: strong ? fonts.display : fonts.semibold, fontSize: strong ? 20 : 16, color: c.ink, marginTop: 2 }}>
        {formatKobo(value)}
      </Text>
    </View>
  );
}
