import { useState } from 'react';
import { useRouter } from 'expo-router';
import { formatKobo, timeAgo, titleize } from '@mealdirect/core';
import { PAYMENT_STATUSES, REFUND_STATUSES, type PaymentListItem } from '@mealdirect/core/admin';
import { Badge, DateField, Row, SelectField } from '@mealdirect/ui';
import { useAdmin, useAdminApi } from '@/lib/admin';
import { FilteredList } from '@/components/FilteredList';
import { CampusPicker } from '@/components/CampusPicker';

export default function Payments() {
  const api = useAdminApi();
  const router = useRouter();
  const { scopeCampusId } = useAdmin();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [refundStatus, setRefundStatus] = useState('');
  const [webhook, setWebhook] = useState('');
  const [review, setReview] = useState('');

  return (
    <FilteredList<PaymentListItem>
      baseKey="payments"
      fetch={(q) => api.getPayments(q)}
      params={{
        campusId: scopeCampusId ?? undefined,
        from: from || undefined,
        to: to || undefined,
        refundStatus: refundStatus || undefined,
        webhookReceived: webhook || undefined,
        requiresReview: review || undefined,
      }}
      statuses={PAYMENT_STATUSES}
      searchPlaceholder="Reference, email or phone…"
      emptyText="No payments match."
      keyExtractor={(p) => p.id}
      filters={
        <>
          <DateField label="From" value={from} onChange={setFrom} clearable emptyLabel="any" />
          <DateField label="To" value={to} onChange={setTo} clearable emptyLabel="any" />
          <CampusPicker />
          <SelectField label="Refund" value={refundStatus} options={REFUND_STATUSES} onChange={setRefundStatus} allLabel="Any refund" />
          <SelectField
            label="Webhook"
            value={webhook}
            options={[{ value: 'true', label: 'Received' }, { value: 'false', label: 'Not received' }]}
            onChange={setWebhook}
            allLabel="Any webhook"
          />
          <SelectField label="Review" value={review} options={[{ value: 'true', label: 'Needs review' }]} onChange={setReview} allLabel="Any review state" />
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
