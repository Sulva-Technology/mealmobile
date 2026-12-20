import { useRouter } from 'expo-router';
import { formatKobo, timeAgo } from '@mealdirect/core';
import { REFUND_STATUSES, type RefundListItem } from '@mealdirect/core/admin';
import { Row } from '@mealdirect/ui';
import { useAdmin, useAdminApi } from '@/lib/admin';
import { FilteredList } from '@/components/FilteredList';
import { ListPage } from '@/components/Detail';

export default function Refunds() {
  const api = useAdminApi();
  const router = useRouter();
  const { scopeCampusId } = useAdmin();
  return (
    <ListPage title="Refunds">
      <FilteredList<RefundListItem>
        baseKey="refunds"
        fetch={(q) => api.getRefunds(q)}
        params={{ campusId: scopeCampusId ?? undefined }}
        statuses={REFUND_STATUSES.filter((s) => s !== 'none')}
        emptyText="No refunds match."
        keyExtractor={(r) => r.id}
        renderItem={(r) => (
          <Row
            title={r.customerName ?? r.customerEmail ?? 'Unknown customer'}
            subtitle={`${r.vendorDisplayName} · ${r.reason}`}
            meta={`${r.paymentReference} · ${timeAgo(r.requestedAt)}${r.adminActionRequired ? ' · action required' : ''}`}
            right={formatKobo(r.amountKobo)}
            status={r.status}
            onPress={() => router.push(`/refunds/${r.id}`)}
          />
        )}
      />
    </ListPage>
  );
}
