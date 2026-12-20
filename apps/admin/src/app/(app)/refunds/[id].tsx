import { Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { formatDateTime, formatKobo, nairaToKobo, koboToNaira } from '@mealdirect/core';
import type { RefundDetail } from '@mealdirect/core/admin';
import { Badge, Button, ButtonRow, Card, KV, Muted, Section, useAction, usePrompt, fonts, useTheme } from '@mealdirect/ui';
import { useAdmin, useAdminApi } from '@/lib/admin';
import { Detail } from '@/components/Detail';

export default function RefundDetailScreen() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const api = useAdminApi();
  const router = useRouter();
  const { can } = useAdmin();
  const prompt = usePrompt();
  const invalidate = [['refund', id], ['refunds'], ['payments']];

  const approve = useAction((note: string) => api.approveRefund(id, { note: note || undefined }), { invalidate, success: 'Refund approved.' });
  const reject = useAction((reason: string) => api.rejectRefund(id, { reason }), { invalidate, success: 'Refund rejected.' });
  const initiate = useAction((a: { amountKobo: number; reason: string }) => api.initiateRefund(id, a), { invalidate, success: 'Refund initiated.' });
  const retry = useAction(() => api.retryRefund(id), { invalidate, success: 'Retry started.' });
  const resolve = useAction((note: string) => api.markRefundManuallyResolved(id, { note }), { invalidate, success: 'Marked resolved.' });
  const note = useAction((text: string) => api.addRefundNote(id, { note: text }), { invalidate, success: 'Note added.' });

  return (
    <Detail<RefundDetail> title="Refund" queryKey={['refund', id]} fetch={() => api.getRefund(id)}>
      {(r) => (
        <>
          <Card>
            <Text style={{ fontSize: 26, fontFamily: fonts.display, color: c.ink }}>{formatKobo(r.amountKobo)}</Text>
            <Muted style={{ marginBottom: 8 }}>{r.customerName ?? r.customerEmail ?? 'Unknown customer'} · {r.vendorDisplayName}</Muted>
            <Badge status={r.status} />
          </Card>
          {r.settlementImpact?.affected ? (
            <Card style={{ backgroundColor: '#FCF0DD' }}>
              <Text style={{ color: c.warning, fontFamily: fonts.bold }}>Settlement impact</Text>
              <Muted>{r.settlementImpact.warning ?? 'This refund affects a settlement.'}</Muted>
            </Card>
          ) : null}
          <Section title="Details">
            <Card>
              <KV label="Reason" value={r.customerReason ?? r.reason} />
              <KV label="Eligibility" value={r.eligibilityState} />
              <KV label="Paystack status" value={r.paystackRefundStatus ?? 'Not returned'} />
              <KV label="Payment ref" value={r.paymentReference} mono />
              <KV label="Order" value={r.orderSummary?.orderNumber ? `#${r.orderSummary.orderNumber}` : r.orderId.slice(0, 8)} />
              <KV label="Requested" value={formatDateTime(r.requestedAt)} />
              <KV label="Processed" value={formatDateTime(r.processedAt)} />
            </Card>
            <ButtonRow>
              <Button title="Open order" variant="secondary" onPress={() => router.push(`/orders/${r.orderId}`)} />
              {r.paymentId ? <Button title="Open payment" variant="secondary" onPress={() => router.push(`/payments/${r.paymentId}`)} /> : null}
            </ButtonRow>
          </Section>

          {r.timeline?.length ? (
            <Section title="Timeline">
              <Card>
                {r.timeline.map((ev) => (
                  <KV key={ev.id} label={formatDateTime(ev.createdAt)} value={`${ev.type}${ev.message ? `: ${ev.message}` : ''}`} />
                ))}
              </Card>
            </Section>
          ) : null}
          {r.adminNotes?.length ? (
            <Section title="Notes">
              <Card>
                {r.adminNotes.map((n) => (
                  <KV key={n.id} label={formatDateTime(n.createdAt)} value={n.note} />
                ))}
              </Card>
            </Section>
          ) : null}

          <Section title="Actions">
            <ButtonRow>
              {can('refund.approve') ? (
                <Button title="Approve" loading={approve.isPending} onPress={() => prompt({ title: 'Approve refund', placeholder: 'Note (optional)', confirmLabel: 'Approve', onConfirm: approve.run })} />
              ) : null}
              {can('refund.reject') ? (
                <Button title="Reject" variant="secondary" loading={reject.isPending} onPress={() => prompt({ title: 'Reject refund', placeholder: 'Reason', required: true, confirmLabel: 'Reject', danger: true, onConfirm: reject.run })} />
              ) : null}
              {can('refund.initiate') ? (
                <Button
                  title="Initiate"
                  variant="danger"
                  loading={initiate.isPending}
                  onPress={() =>
                    prompt({
                      title: 'Amount to refund (₦)',
                      message: `Maximum ${formatKobo(r.amountKobo)}. Money moves once confirmed.`,
                      keyboardType: 'numeric',
                      initialValue: String(koboToNaira(r.amountKobo)),
                      required: true,
                      confirmLabel: 'Next',
                      onConfirm: (amount) => {
                        const amountKobo = nairaToKobo(amount);
                        if (amountKobo <= 0 || amountKobo > r.amountKobo) return;
                        prompt({
                          title: `Refund ${formatKobo(amountKobo)}?`,
                          placeholder: 'Reason',
                          required: true,
                          danger: true,
                          confirmLabel: 'Initiate refund',
                          onConfirm: (reason) => initiate.run({ amountKobo, reason }),
                        });
                      },
                    })
                  }
                />
              ) : null}
              {can('refund.retry') ? <Button title="Retry" variant="secondary" loading={retry.isPending} onPress={() => retry.run()} /> : null}
              {can('refund.resolve') ? (
                <Button title="Mark resolved" variant="secondary" loading={resolve.isPending} onPress={() => prompt({ title: 'Mark manually resolved', placeholder: 'What was done?', required: true, onConfirm: resolve.run })} />
              ) : null}
              {can('support.note') ? (
                <Button title="Add note" variant="secondary" loading={note.isPending} onPress={() => prompt({ title: 'Internal note', required: true, onConfirm: note.run })} />
              ) : null}
            </ButtonRow>
          </Section>
        </>
      )}
    </Detail>
  );
}
