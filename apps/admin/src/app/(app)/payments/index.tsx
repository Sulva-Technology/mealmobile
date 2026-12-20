import { useRouter } from 'expo-router';
import { formatKobo, timeAgo } from '@mealdirect/core';
import { PAYMENT_STATUSES, type PaymentListItem } from '@mealdirect/core/admin';
import { Row } from '@mealdirect/ui';
import { useAdmin, useAdminApi } from '@/lib/admin';
import { FilteredList } from '@/components/FilteredList';
import { ListPage } from '@/components/Detail';

export default function Payments() {
  const api = useAdminApi();
  const router = useRouter();
  const { scopeCampusId } = useAdmin();
  return (
    <ListPage title="Payments">
      <FilteredList<PaymentListItem>
        baseKey="payments"
        fetch={(q) => api.getPayments(q)}
        params={{ campusId: scopeCampusId ?? undefined }}
        statuses={PAYMENT_STATUSES}
        searchPlaceholder="Reference, email or phone…"
        emptyText="No payments match."
        keyExtractor={(p) => p.id}
        renderItem={(p) => (
          <Row
            title={p.customerName ?? p.customerEmail ?? p.paymentReference}
            subtitle={`${p.vendorDisplayName}${p.orderNumber ? ` · #${p.orderNumber}` : ''}`}
            meta={`${p.paymentReference} · ${timeAgo(p.createdAt)}${p.requiresAdminReview ? ' · needs review' : ''}`}
            right={formatKobo(p.amountPaidKobo || p.amountExpectedKobo)}
            status={p.paymentStatus}
            onPress={() => router.push(`/payments/${p.id}`)}
          />
        )}
      />
    </ListPage>
  );
}
