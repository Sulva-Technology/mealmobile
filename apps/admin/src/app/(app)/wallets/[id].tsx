import { Stack, useLocalSearchParams } from 'expo-router';
import { formatDateTime, formatKobo, titleize } from '@mealdirect/core';
import type { AdminWalletLedgerEntry } from '@mealdirect/core/admin';
import { PagedList, Row } from '@mealdirect/ui';
import { useAdminApi } from '@/lib/admin';

export default function WalletLedger() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const api = useAdminApi();
  return (
    <>
      <Stack.Screen options={{ title: name ? `Ledger · ${name}` : 'Wallet ledger' }} />
      <PagedList<AdminWalletLedgerEntry>
        queryKey={['wallet-ledger', id]}
        fetchPage={(cursor) => api.getWalletLedger(id, { cursor, limit: 50 })}
        keyExtractor={(e) => e.id}
        emptyText="No wallet activity yet."
        renderItem={(e) => (
          <Row
            title={e.orderNumber ? `Order ${e.orderNumber}` : e.reason ?? titleize(e.entryType)}
            subtitle={titleize(e.entryType)}
            meta={`${formatDateTime(e.createdAt)} · balance ${formatKobo(e.balanceAfterKobo)}`}
            right={`${e.amountKobo >= 0 ? '+' : ''}${formatKobo(e.amountKobo)}`}
          />
        )}
      />
    </>
  );
}
