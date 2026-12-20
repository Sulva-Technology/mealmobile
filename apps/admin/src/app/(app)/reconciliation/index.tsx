import { useRouter } from 'expo-router';
import { formatKobo, titleize } from '@mealdirect/core';
import type { PaymentQueueItem } from '@mealdirect/core/admin';
import { Badge, Button, useAction } from '@mealdirect/ui';
import { useAdmin, useAdminApi } from '@/lib/admin';
import { FilteredList } from '@/components/FilteredList';
import { ListPage } from '@/components/Detail';
import { ItemCard } from '@/components/ItemCard';
import { QUEUES } from '@/lib/constants';

function age(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

export default function Reconciliation() {
  const api = useAdminApi();
  const router = useRouter();
  const { can } = useAdmin();
  const verify = useAction((id: string) => api.verifyPayment(id), {
    invalidate: [['reconciliation'], ['payment-queues'], ['payments']],
    success: 'Payment verification requested.',
  });
  const review = useAction((id: string) => api.markPaymentQueueReviewed(id, { note: 'Reviewed from reconciliation queue.' }), {
    invalidate: [['reconciliation'], ['payment-queues'], ['payments']],
    success: 'Queue item marked as reviewed.',
  });
  return (
    <ListPage title="Reconciliation">
      <FilteredList<PaymentQueueItem>
        baseKey="reconciliation"
        fetch={(q) => api.getPaymentQueues(q)}
        statuses={QUEUES}
        statusParam="queue"
        statusLabel="Queue"
        emptyText="No reconciliation issues match this queue."
        keyExtractor={(q) => q.id}
        renderItem={(q) => (
          <ItemCard
            title={q.paymentReference}
            subtitle={`${titleize(q.queue)} · ${q.customerName ?? q.customerEmail ?? 'Unknown customer'}`}
            meta={`${age(q.issueAgeSeconds)} old · ${q.suggestedAction}`}
            right={formatKobo(q.amountKobo)}
            badges={<Badge status={q.severity} tone={q.severity === 'critical' || q.severity === 'high' ? 'danger' : 'warning'} />}
            onPress={() => router.push(`/payments/${q.paymentId ?? q.id}`)}
            actions={
              <>
                {can('payment.verify') ? <Button small variant="secondary" title="Verify with Paystack" loading={verify.isPending} onPress={() => verify.run(q.paymentId ?? q.id)} /> : null}
                {can('payment.review') ? <Button small variant="ghost" title="Mark reviewed" loading={review.isPending} onPress={() => review.run(q.id)} /> : null}
              </>
            }
          />
        )}
      />
    </ListPage>
  );
}
