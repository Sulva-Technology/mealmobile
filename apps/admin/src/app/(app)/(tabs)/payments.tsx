import { useState } from 'react';
import { useRouter } from 'expo-router';
import { formatKobo, timeAgo, titleize } from '@mealdirect/core';
import { PAYMENT_STATUSES, type PaymentListItem } from '@mealdirect/core/admin';
import { Badge, DateField, Row } from '@mealdirect/ui';
import { useAdmin, useAdminApi } from '@/lib/admin';
import { FilteredList } from '@/components/FilteredList';
import { CampusPicker } from '@/components/CampusPicker';

export default function Payments() {
  const api = useAdminApi();
  const router = useRouter();
  const { scopeCampusId } = useAdmin();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  return (
    <FilteredList<PaymentListItem>
      baseKey="payments"
      // The backend filters payments by exact reference only (no free-text search).
      fetch={({ search, ...q }) => api.getPayments({ ...q, reference: search })}
      params={{ campusId: scopeCampusId ?? undefined, dateFrom: from || undefined, dateTo: to || undefined }}
      statuses={PAYMENT_STATUSES}
      searchPlaceholder="Payment reference…"
      emptyText="No payments match."
      keyExtractor={(p) => p.id}
      filters={
        <>
          <DateField label="From" value={from} onChange={setFrom} clearable emptyLabel="any" />
          <DateField label="To" value={to} onChange={setTo} clearable emptyLabel="any" />
          <CampusPicker />
        </>
      }
      renderItem={(p) => (
        <Row
          title={p.customerName ?? p.customerEmail ?? p.paymentReference}
          subtitle={`${p.vendorDisplayName}${p.orderNumber ? ` · #${p.orderNumber}` : ''} · Order ${titleize(p.orderStatus)}`}
          meta={`${p.paymentReference} · ${timeAgo(p.createdAt)}${p.webhookReceived ? '' : ' · no webhook'}${p.requiresAdminReview ? ' · needs review' : ''}`}
          right={formatKobo(p.amountPaidKobo || p.amountExpectedKobo)}
          status={p.paymentStatus}
          badge={p.refundStatus && p.refundStatus !== 'none' ? <Badge status={p.refundStatus} /> : undefined}
          onPress={() => router.push(`/payments/${p.id}`)}
        />
      )}
    />
  );
}
