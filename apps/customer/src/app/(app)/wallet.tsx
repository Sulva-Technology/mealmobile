import { useState } from 'react';
import { View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { Copy, Landmark, Plus } from 'lucide-react-native';
import { ApiError, formatDateTime, formatKobo, nairaToKobo } from '@mealdirect/core';
import { getTopupQuote, ledgerLabel, listWalletLedger, requestDedicatedAccount, startTopup, type WalletLedgerEntry } from '@mealdirect/core/customer';
import {
  Badge, Button, Card, ErrorView, Heading, KV, Loading, PagedList, Row, Sheet, TextField, Txt, space, useAction, useDebounced, useTheme, useToast,
} from '@mealdirect/ui';
import { Title } from '@/components/common';
import { PaystackSheet, type PaystackExit } from '@/components/PaystackSheet';
import { cqk, useWallet } from '@/lib/customer';

export default function WalletScreen() {
  const { c } = useTheme();
  const qc = useQueryClient();
  const toast = useToast();
  const wallet = useWallet();
  const [topupOpen, setTopupOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [starting, setStarting] = useState(false);
  const [payUrl, setPayUrl] = useState<string | null>(null);
  const amountKobo = nairaToKobo(amount || '0');
  const debounced = useDebounced(amountKobo, 400);
  const w = wallet.data;
  const min = w?.minTopupKobo ?? 0;
  const max = w ? Math.max(0, w.maxBalanceKobo - w.balanceKobo) : 0;
  const amountOk = amountKobo > 0 && amountKobo >= min && (!w?.maxBalanceKobo || amountKobo <= max);
  const quote = useQuery({
    queryKey: ['customer', 'topup-quote', debounced],
    queryFn: () => getTopupQuote(debounced),
    enabled: topupOpen && debounced > 0 && debounced >= min,
    retry: false,
  });

  const dedicated = useAction(() => requestDedicatedAccount(), { invalidate: [cqk.wallet()], success: 'Account requested. It can take a minute.' });

  const refreshAll = () => {
    void qc.invalidateQueries({ queryKey: cqk.wallet() });
    void qc.invalidateQueries({ queryKey: cqk.ledger() });
  };

  const begin = async () => {
    if (!amountOk || starting) return;
    setStarting(true);
    try {
      const res = await startTopup(amountKobo);
      setTopupOpen(false);
      setPayUrl(res.authorizationUrl);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Could not start the top-up.');
    } finally {
      setStarting(false);
    }
  };

  const onExit = (how: PaystackExit) => {
    setPayUrl(null);
    if (how !== 'closed') toast.success('Top-up received. Your balance updates as soon as Paystack confirms.');
    refreshAll();
    // The webhook usually lands within seconds.
    setTimeout(refreshAll, 4000);
    setTimeout(refreshAll, 12000);
  };

  if (wallet.isLoading) return <Loading />;
  if (!w) return <ErrorView error={wallet.error ?? new Error('Wallet unavailable.')} onRetry={() => void wallet.refetch()} />;

  const acct = w.dedicatedAccount;
  const acctStatus = w.dedicatedAccountStatus ?? (acct ? 'active' : 'none');

  const header = (
    <View style={{ padding: space.lg, gap: space.md }}>
      <Card style={{ backgroundColor: c.primary, borderColor: c.primary }}>
        <Txt size="sm" style={{ color: '#CFE6DC' }}>Wallet balance</Txt>
        <Heading size="xxxl" style={{ color: c.white }}>{formatKobo(w.balanceKobo)}</Heading>
        {w.status === 'frozen' ? <Badge label="Frozen" tone="danger" /> : null}
        <Button
          title="Top up"
          variant="secondary"
          icon={<Plus color={c.ink} size={16} />}
          style={{ marginTop: space.md }}
          disabled={w.status === 'frozen'}
          onPress={() => setTopupOpen(true)}
        />
      </Card>

      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: space.sm }}>
          <Landmark color={c.primaryText} size={18} />
          <Txt weight="bold">Your bank account for top-ups</Txt>
        </View>
        {acct && acctStatus === 'active' ? (
          <>
            <KV label="Bank" value={acct.bankName} />
            <KV label="Account name" value={acct.accountName} />
            <KV label="Account number" value={acct.accountNumber} mono />
            <Button
              title="Copy account number"
              variant="secondary"
              small
              icon={<Copy color={c.ink} size={14} />}
              style={{ marginTop: space.sm }}
              onPress={() => void Clipboard.setStringAsync(acct.accountNumber).then(() => toast.success('Copied'))}
            />
            <Txt muted size="xs" style={{ marginTop: space.sm }}>
              Transfer from any bank app and your wallet is credited automatically.
              {w.dedicatedAccountFeeBps ? ` A ${(w.dedicatedAccountFeeBps / 100).toFixed(2).replace(/\.00$/, '')}% fee applies${w.dedicatedAccountFeeCapKobo ? `, capped at ${formatKobo(w.dedicatedAccountFeeCapKobo)}` : ''}.` : ''}
            </Txt>
          </>
        ) : acctStatus === 'pending' ? (
          <Txt muted>Your account is being created. Pull down to refresh in a minute.</Txt>
        ) : (
          <>
            <Txt muted size="sm">Get a personal account number. Any transfer to it lands in your wallet.</Txt>
            {acctStatus === 'failed' && w.dedicatedAccountError ? <Txt size="sm" style={{ color: c.danger, marginTop: 4 }}>{w.dedicatedAccountError}</Txt> : null}
            <Button
              title={acctStatus === 'failed' ? 'Try again' : 'Get my account number'}
              small
              style={{ marginTop: space.sm }}
              loading={dedicated.isPending}
              onPress={() => dedicated.run()}
            />
          </>
        )}
      </Card>
      <Heading size="lg">History</Heading>
    </View>
  );

  return (
    <>
      <Title title="Wallet" />
      <PagedList<WalletLedgerEntry>
        queryKey={cqk.ledger()}
        fetchPage={(cursor) => listWalletLedger(cursor)}
        keyExtractor={(e) => e.id}
        header={header}
        emptyText="No wallet activity yet."
        renderItem={(e) => (
          <Row
            title={ledgerLabel(e.entryType)}
            subtitle={e.orderNumber ? `Order #${e.orderNumber}` : e.reason ?? undefined}
            meta={formatDateTime(e.createdAt)}
            right={`${e.amountKobo > 0 ? '+' : ''}${formatKobo(e.amountKobo)}`}
          />
        )}
      />

      <Sheet
        visible={topupOpen}
        onClose={() => setTopupOpen(false)}
        title="Top up wallet"
        footer={<Button title={quote.data ? `Pay ${formatKobo(quote.data.chargeKobo)}` : 'Continue'} style={{ flex: 1 }} disabled={!amountOk} loading={starting} onPress={begin} />}
      >
        <TextField label="Amount (₦)" value={amount} onChangeText={(v) => setAmount(v.replace(/[^0-9.]/g, ''))} keyboardType="numeric" placeholder="2000" />
        <View style={{ flexDirection: 'row', gap: space.sm, marginBottom: space.md }}>
          {[1000, 2000, 5000].map((n) => (
            <Button key={n} title={`₦${n.toLocaleString()}`} small variant="secondary" onPress={() => setAmount(String(n))} />
          ))}
        </View>
        {min ? <Txt muted size="xs">Minimum {formatKobo(min)}.{w.maxBalanceKobo ? ` You can add up to ${formatKobo(max)}.` : ''}</Txt> : null}
        {quote.data ? (
          <View style={{ marginTop: space.sm }}>
            <KV label="Added to wallet" value={formatKobo(quote.data.amountKobo)} />
            <KV label="Paystack fee" value={formatKobo(quote.data.feeKobo)} />
            <KV label="You pay" value={formatKobo(quote.data.chargeKobo)} />
          </View>
        ) : null}
      </Sheet>
      <PaystackSheet url={payUrl} onExit={onExit} />
    </>
  );
}
