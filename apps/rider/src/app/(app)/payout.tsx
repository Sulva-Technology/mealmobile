import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { formatDate, formatKobo, titleize } from '@mealdirect/core';
import { getRiderPayoutAccount, getRiderWithdrawalBalance, listSettlements, requestRiderWithdrawal, updateRiderPayoutAccount } from '@mealdirect/core/rider';
import { Button, Card, Empty, ErrorView, KV, ListCard, Loading, Muted, Row, Screen, Section, Sheet, TextField, WithdrawalCard, space, useAction } from '@mealdirect/ui';
import { Title } from '@/components/common';
import { rqk } from '@/lib/rider';

export default function Payout() {
  const router = useRouter();
  const s = useQuery({ queryKey: rqk.settlements(), queryFn: () => listSettlements({ limit: 50 }) });
  const rows = [...(s.data?.data ?? [])].sort((a, b) => b.settlementDate.localeCompare(a.settlementDate));
  return (
    <>
      <Title title="Payouts" />
      <Screen refreshing={s.isRefetching} onRefresh={() => void s.refetch()}>
        <WithdrawalCard
          queryKey={rqk.withdrawal()}
          fetchBalance={getRiderWithdrawalBalance}
          request={requestRiderWithdrawal}
          invalidate={[rqk.settlements()]}
          settingsHint="Add one below."
        />
        <AccountCard />
        <Section title="Settlements">
          {s.isLoading ? (
            <Loading />
          ) : s.isError ? (
            <ErrorView error={s.error} onRetry={() => void s.refetch()} />
          ) : rows.length === 0 ? (
            <Empty text="No settlements yet." />
          ) : (
            <ListCard>
              {rows.map((x) => (
                <Row
                  key={x.id}
                  title={formatDate(x.settlementDate)}
                  subtitle={`${x.lineCount} line${x.lineCount === 1 ? '' : 's'}${x.kind === 'on_demand' ? ' · Withdrawal' : ''}`}
                  meta={x.paidAt ? `Paid ${formatDate(x.paidAt)}` : undefined}
                  right={formatKobo(x.payableKobo)}
                  status={x.status}
                  onPress={() => router.push(`/settlements/${x.id}`)}
                />
              ))}
            </ListCard>
          )}
        </Section>
      </Screen>
    </>
  );
}

function AccountCard() {
  const q = useQuery({ queryKey: rqk.payoutAccount(), queryFn: getRiderPayoutAccount });
  const [open, setOpen] = useState(false);
  const a = q.data;
  return (
    <Section title="Bank account">
      <Card>
        {q.isLoading ? (
          <Loading />
        ) : a ? (
          <>
            <KV label="Bank" value={a.bankName} />
            <KV label="Account name" value={a.accountName} />
            <KV label="Account number" value={a.maskedAccountNumber} mono />
            {a.status ? <KV label="Status" value={titleize(a.status)} /> : null}
          </>
        ) : (
          <Muted>No bank account yet. Add one so you can withdraw.</Muted>
        )}
        <View style={{ marginTop: space.md }}>
          <Button title={a ? 'Change account' : 'Add bank account'} variant={a ? 'secondary' : 'primary'} onPress={() => setOpen(true)} />
        </View>
      </Card>
      {open ? <AccountSheet onClose={() => setOpen(false)} /> : null}
    </Section>
  );
}

function AccountSheet({ onClose }: { onClose: () => void }) {
  const [bankName, setBankName] = useState('');
  const [bankCode, setBankCode] = useState('');
  const [accountName, setAccountName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const valid = bankName.trim() && accountName.trim() && /^\d{10}$/.test(accountNumber);
  const save = useAction(
    () => updateRiderPayoutAccount({ bankName: bankName.trim(), bankCode: bankCode.trim() || undefined, accountName: accountName.trim(), accountNumber }),
    { invalidate: [rqk.payoutAccount(), rqk.withdrawal()], success: 'Bank account saved.', onSuccess: onClose },
  );
  return (
    <Sheet
      visible
      onClose={onClose}
      title="Bank account"
      footer={
        <>
          <Button title="Cancel" variant="secondary" onPress={onClose} style={{ flex: 1 }} />
          <Button title="Save" disabled={!valid} loading={save.isPending} onPress={() => save.run()} style={{ flex: 1 }} />
        </>
      }
    >
      <View style={{ gap: space.md }}>
        <TextField label="Bank name" value={bankName} onChangeText={setBankName} placeholder="e.g. Opay, GTBank" />
        <TextField label="Bank code (optional)" value={bankCode} onChangeText={(v) => setBankCode(v.replace(/[^0-9]/g, ''))} keyboardType="number-pad" />
        <TextField label="Account name" value={accountName} onChangeText={setAccountName} />
        <TextField label="Account number (10 digits)" value={accountNumber} onChangeText={(v) => setAccountNumber(v.replace(/[^0-9]/g, '').slice(0, 10))} keyboardType="number-pad" />
        <Muted>Use an account in your own name. Payouts go here.</Muted>
      </View>
    </Sheet>
  );
}
