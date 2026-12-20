import { useRouter } from 'expo-router';
import { formatKobo, timeAgo } from '@mealdirect/core';
import type { PayoutTransferListItem } from '@mealdirect/core/admin';
import { Row } from '@mealdirect/ui';
import { useAdminApi } from '@/lib/admin';
import { FilteredList } from '@/components/FilteredList';
import { ListPage } from '@/components/Detail';

const PAYOUT_STATUSES = ['pending', 'success', 'failed', 'reversed', 'needs_admin'] as const;

export default function Payouts() {
  const api = useAdminApi();
  const router = useRouter();
  return (
    <ListPage title="Payouts">
      <FilteredList<PayoutTransferListItem>
        baseKey="payouts"
        fetch={(q) => api.getPayoutTransfers(q)}
        statuses={PAYOUT_STATUSES}
        emptyText="No payout transfers yet."
        keyExtractor={(p) => p.id}
        renderItem={(p) => (
          <Row
            title={p.reference}
            subtitle={`Attempt ${p.attempt}${p.needsAdmin ? ' · needs admin' : ''}`}
            meta={timeAgo(p.createdAt)}
            right={formatKobo(p.amountKobo)}
            status={p.status}
            onPress={() => router.push(`/settlements/${p.settlementId}`)}
          />
        )}
      />
    </ListPage>
  );
}
