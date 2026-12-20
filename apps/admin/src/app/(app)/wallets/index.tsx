import { useState } from 'react';
import { useRouter } from 'expo-router';
import { formatDateTime, formatKobo } from '@mealdirect/core';
import type { AdminWallet } from '@mealdirect/core/admin';
import { Badge, Button, Muted, Sheet, TextField, space, useAction, usePrompt } from '@mealdirect/ui';
import { useAdmin, useAdminApi } from '@/lib/admin';
import { FilteredList } from '@/components/FilteredList';
import { ListPage } from '@/components/Detail';
import { ItemCard } from '@/components/ItemCard';

export default function Wallets() {
  const api = useAdminApi();
  const router = useRouter();
  const prompt = usePrompt();
  const { can } = useAdmin();
  const [adjusting, setAdjusting] = useState<AdminWallet | null>(null);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const amountKobo = Math.round(Number(amount) * 100);
  const invalid = !amount || Number.isNaN(amountKobo) || amountKobo === 0 || !reason.trim();

  const adjust = useAction(() => api.adjustWallet(adjusting!.id, { amountKobo, reason: reason.trim() }), {
    invalidate: [['wallets']],
    success: 'Wallet adjusted.',
    onSuccess: () => {
      setAdjusting(null);
      setAmount('');
      setReason('');
    },
  });
  const freeze = useAction(({ w, reason: r }: { w: AdminWallet; reason: string }) => api.freezeWallet(w.id, { frozen: w.status !== 'frozen', reason: r || undefined }), {
    invalidate: [['wallets']],
    success: 'Wallet updated.',
  });

  return (
    <ListPage title="Wallets">
      <FilteredList<AdminWallet>
        baseKey="wallets"
        fetch={(q) => api.getWallets(q)}
        emptyText="No wallets found."
        keyExtractor={(w) => w.id}
        renderItem={(w) => (
          <ItemCard
            title={w.userDisplayName ?? w.userEmail ?? w.userId}
            subtitle={w.userEmail ?? w.userId}
            meta={`${w.accountNumber ? `Top-up acct ${w.accountNumber}` : 'Top-up account not provisioned'} · updated ${formatDateTime(w.updatedAt)}`}
            right={formatKobo(w.balanceKobo)}
            badges={
              <>
                <Badge status={w.status} tone={w.status === 'frozen' ? 'warning' : 'neutral'} />
                {w.overCap ? <Badge label="Over cap" tone="warning" /> : null}
              </>
            }
            onPress={() => router.push({ pathname: '/wallets/[id]', params: { id: w.id, name: w.userEmail ?? w.userDisplayName ?? '' } })}
            actions={
              <>
                {can('wallet.adjust') ? (
                  <Button
                    small
                    variant="secondary"
                    title="Adjust"
                    onPress={() => {
                      setAmount('');
                      setReason('');
                      setAdjusting(w);
                    }}
                  />
                ) : null}
                {can('wallet.freeze') ? (
                  <Button
                    small
                    variant={w.status === 'frozen' ? 'secondary' : 'danger'}
                    title={w.status === 'frozen' ? 'Unfreeze' : 'Freeze'}
                    onPress={() =>
                      prompt({
                        title: w.status === 'frozen' ? 'Unfreeze wallet' : 'Freeze wallet',
                        message:
                          w.status === 'frozen'
                            ? 'Unfreezing lets this customer pay for orders from their wallet again.'
                            : 'Freezing blocks wallet order payments. Incoming top-ups and refunds still land.',
                        placeholder: 'Reason (optional, audited)',
                        danger: w.status !== 'frozen',
                        confirmLabel: w.status === 'frozen' ? 'Unfreeze' : 'Freeze',
                        onConfirm: (r) => freeze.run({ w, reason: r }),
                      })
                    }
                  />
                ) : null}
                <Button small variant="ghost" title="Ledger" onPress={() => router.push({ pathname: '/wallets/[id]', params: { id: w.id, name: w.userEmail ?? w.userDisplayName ?? '' } })} />
              </>
            }
          />
        )}
      />
      <Sheet
        visible={!!adjusting}
        onClose={() => setAdjusting(null)}
        title="Adjust wallet balance"
        footer={
          <>
            <Button title="Cancel" variant="secondary" onPress={() => setAdjusting(null)} style={{ flex: 1 }} />
            <Button title="Apply" disabled={invalid} loading={adjust.isPending} onPress={() => adjust.run()} style={{ flex: 1 }} />
          </>
        }
      >
        <Muted style={{ marginBottom: space.md }}>
          {adjusting?.userEmail ?? adjusting?.userId} · current balance {formatKobo(adjusting?.balanceKobo)}
        </Muted>
        <TextField label="Amount (₦, negative to debit)" value={amount} onChangeText={setAmount} keyboardType="numbers-and-punctuation" placeholder="e.g. 1000 or -500" />
        {amount && !Number.isNaN(amountKobo) ? (
          <Muted style={{ marginTop: -6, marginBottom: space.md }}>
            = {formatKobo(amountKobo)} ({amountKobo >= 0 ? 'credit' : 'debit'})
          </Muted>
        ) : null}
        <TextField label="Reason (required, audited)" value={reason} onChangeText={setReason} multiline style={{ minHeight: 70, textAlignVertical: 'top' }} />
      </Sheet>
    </ListPage>
  );
}
