import { Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { formatDateTime, formatKobo, titleize } from '@mealdirect/core';
import type { PaymentDetail } from '@mealdirect/core/admin';
import { Badge, Button, ButtonRow, Card, KV, Muted, Section, useAction, usePrompt, fonts, useTheme } from '@mealdirect/ui';
import { useAdmin, useAdminApi } from '@/lib/admin';
import { Detail } from '@/components/Detail';

export default function PaymentDetailScreen() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const api = useAdminApi();
  const router = useRouter();
  const { can, campusName } = useAdmin();
  const prompt = usePrompt();
  const invalidate = [['payment', id], ['payments'], ['payment-queues'], ['dashboard']];

  const verify = useAction(() => api.verifyPayment(id), { invalidate, success: 'Verified with Paystack.' });
  const review = useAction((note: string) => api.markPaymentForReview(id, { note: note || undefined }), { invalidate, success: 'Marked for review.' });
  const forcePaid = useAction((reason: string) => api.forcePaymentPaid(id, { reason }), { invalidate, success: 'Payment marked paid.' });
  const refund = useAction(
    (a: { amountKobo: number; reason: string; destination: 'wallet' | 'paystack' }) => api.createRefundForPayment(id, a),
    { invalidate: [...invalidate, ['refunds']], success: 'Refund created.' },
  );
  const note = useAction((text: string) => api.addPaymentNote(id, { note: text }), { invalidate, success: 'Note added.' });

  // Same as the web admin: refunds the full amount paid; the backend caps it.
  const startRefund = (p: PaymentDetail, destination: 'wallet' | 'paystack') =>
    prompt({
      title: `Refund ${formatKobo(p.amountPaidKobo)} to ${destination === 'wallet' ? 'customer wallet' : 'card (Paystack)'}?`,
      message: destination === 'wallet' ? 'Instant credit to the customer wallet.' : 'Real card refund via Paystack. Use for disputes and chargebacks.',
      placeholder: 'Reason',
      required: true,
      danger: true,
      confirmLabel: 'Create refund',
      onConfirm: (reason) => refund.run({ amountKobo: p.amountPaidKobo, reason, destination }),
    });

  return (
    <Detail<PaymentDetail> title="Payment" queryKey={['payment', id]} fetch={() => api.getPayment(id)}>
      {(p) => (
        <>
          <Card>
            <Text style={{ fontSize: 26, fontFamily: fonts.display, color: c.ink }}>{formatKobo(p.amountPaidKobo || p.amountExpectedKobo)}</Text>
            <Muted style={{ marginBottom: 8 }}>{p.customerName ?? p.customerEmail ?? 'Unknown customer'} · {p.vendorDisplayName}</Muted>
            <ButtonRow>
              <Badge status={p.paymentStatus} />
              <Badge status={p.verificationStatus} />
              {p.refundStatus && p.refundStatus !== 'none' ? <Badge status={p.refundStatus} label={`Refund: ${titleize(p.refundStatus)}`} /> : null}
            </ButtonRow>
          </Card>
          {p.amountExpectedKobo !== p.amountPaidKobo && p.amountPaidKobo > 0 ? (
            <Card style={{ backgroundColor: '#FBE7E5' }}>
              <Text style={{ color: c.danger, fontFamily: fonts.bold }}>Amount mismatch</Text>
              <Muted>Expected {formatKobo(p.amountExpectedKobo)}, received {formatKobo(p.amountPaidKobo)}.</Muted>
            </Card>
          ) : null}
          <Section title="Details">
            <Card>
              <KV label="Reference" value={p.paymentReference} mono />
              <KV label="Paystack ref" value={p.paystackReference ?? '—'} mono />
              <KV label="Order status" value={titleize(p.orderStatus)} />
              <KV label="Campus" value={p.campusName ?? campusName(p.campusId)} />
              <KV label="Webhook received" value={p.webhookReceived ? 'Yes' : 'No'} />
              <KV label="Needs review" value={p.requiresAdminReview ? 'Yes' : 'No'} />
              <KV label="Customer email" value={p.customerEmail ?? '—'} />
              <KV label="Customer phone" value={p.customerPhone ?? '—'} />
              <KV label="Created" value={formatDateTime(p.createdAt)} />
            </Card>
            <ButtonRow>
              <Button title="Open order" variant="secondary" onPress={() => router.push(`/orders/${p.orderId}`)} />
            </ButtonRow>
          </Section>

          {p.refundHistory?.length ? (
            <Section title="Refunds">
              <Card>
                {p.refundHistory.map((r) => (
                  <KV key={r.id} label={`${formatDateTime(r.requestedAt)} · ${titleize(r.status)}`} value={formatKobo(r.amountKobo)} />
                ))}
              </Card>
            </Section>
          ) : null}
          {p.timeline?.length ? (
            <Section title="Timeline">
              <Card>
                {p.timeline.map((ev) => (
                  <KV key={ev.id} label={formatDateTime(ev.createdAt)} value={`${ev.type}${ev.message ? `: ${ev.message}` : ''}`} />
                ))}
              </Card>
            </Section>
          ) : null}
          {p.adminNotes?.length ? (
            <Section title="Notes">
              <Card>
                {p.adminNotes.map((n) => (
                  <KV key={n.id} label={formatDateTime(n.createdAt)} value={n.note} />
                ))}
              </Card>
            </Section>
          ) : null}

          <Section title="Actions">
            <ButtonRow>
              {can('payment.verify') ? <Button title="Verify with Paystack" loading={verify.isPending} onPress={() => verify.run()} /> : null}
              {can('payment.review') ? (
                <Button title="Mark for review" variant="secondary" loading={review.isPending} onPress={() => prompt({ title: 'Mark for finance review', placeholder: 'Note (optional)', onConfirm: review.run })} />
              ) : null}
              {can('support.note') ? (
                <Button title="Add note" variant="secondary" loading={note.isPending} onPress={() => prompt({ title: 'Internal note', required: true, onConfirm: note.run })} />
              ) : null}
            </ButtonRow>
            {can('payment.verify') || can('refund.initiate') ? (
              <ButtonRow>
                {can('refund.initiate') && ['paid', 'refunded'].includes(String(p.paymentStatus)) && p.amountPaidKobo > 0 ? (
                  <>
                    <Button title="Refund to wallet" variant="secondary" loading={refund.isPending} onPress={() => startRefund(p, 'wallet')} />
                    <Button title="Refund to card" variant="secondary" loading={refund.isPending} onPress={() => startRefund(p, 'paystack')} />
                  </>
                ) : null}
                {can('payment.verify') && p.paymentStatus !== 'paid' ? (
                  <Button
                    title="Force paid"
                    variant="danger"
                    loading={forcePaid.isPending}
                    onPress={() =>
                      prompt({
                        title: 'Force this payment to paid?',
                        message: 'Only do this when you have confirmed the money arrived. It is audited.',
                        placeholder: 'Evidence / reason',
                        required: true,
                        danger: true,
                        confirmLabel: 'Force paid',
                        onConfirm: forcePaid.run,
                      })
                    }
                  />
                ) : null}
              </ButtonRow>
            ) : null}
          </Section>
        </>
      )}
    </Detail>
  );
}
