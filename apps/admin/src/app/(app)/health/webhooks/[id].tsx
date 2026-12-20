import { Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { formatDateTime, titleize } from '@mealdirect/core';
import type { WebhookDetail } from '@mealdirect/core/admin';
import { Badge, Button, ButtonRow, Card, KV, Muted, Section, fonts, useAction, usePrompt, useTheme } from '@mealdirect/ui';
import { useAdmin, useAdminApi } from '@/lib/admin';
import { Detail } from '@/components/Detail';

export default function WebhookDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const api = useAdminApi();
  const router = useRouter();
  const prompt = usePrompt();
  const { can } = useAdmin();
  const { c } = useTheme();
  const invalidate = [['webhook', id], ['webhooks'], ['health']];
  const retry = useAction(() => api.retryWebhook(id), { invalidate, success: 'Webhook retry requested.' });
  const review = useAction((note: string) => api.markWebhookReviewed(id, { note: note || 'Reviewed from admin mobile.' }), {
    invalidate,
    success: 'Webhook marked reviewed.',
  });

  return (
    <Detail<WebhookDetail> title="Webhook" queryKey={['webhook', id]} fetch={() => api.getWebhook(id)}>
      {(w) => (
        <>
          <Card>
            <Text style={{ fontSize: 20, fontFamily: fonts.display, color: c.ink }}>{titleize(w.eventType)}</Text>
            <Muted style={{ marginBottom: 8 }}>{w.id}</Muted>
            <Badge status={w.processingStatus} />
          </Card>
          <Section title="Details">
            <Card>
              <KV label="Payment" value={w.paymentReference ?? 'Not linked'} mono={!!w.paymentReference} />
              <KV label="Order" value={w.orderId ? w.orderId.slice(0, 8) : 'Not linked'} />
              <KV label="Signature verified" value={w.signatureVerified ? 'Yes' : 'No'} />
              <KV label="Retry count" value={w.retryCount} />
              <KV label="Received" value={formatDateTime(w.receivedAt)} />
              <KV label="Processed" value={formatDateTime(w.processedAt)} />
              <KV label="Failure reason" value={w.failureReason ?? 'None'} />
            </Card>
            <ButtonRow>
              {w.orderId ? <Button title="Open order" variant="secondary" onPress={() => router.push(`/orders/${w.orderId}`)} /> : null}
              {can('webhook.retry') ? (
                <Button
                  title="Retry"
                  loading={retry.isPending}
                  onPress={() => prompt({ title: 'Retry this webhook?', noInput: true, confirmLabel: 'Retry', onConfirm: () => retry.run() })}
                />
              ) : null}
              {can('webhook.review') ? (
                <Button
                  title="Mark reviewed"
                  variant="ghost"
                  loading={review.isPending}
                  onPress={() => prompt({ title: 'Mark as reviewed', placeholder: 'Note (optional)', confirmLabel: 'Mark reviewed', onConfirm: (t) => review.run(t) })}
                />
              ) : null}
            </ButtonRow>
          </Section>
          <Section title="Safe event summary">
            <Card>
              <Text selectable style={{ fontFamily: 'monospace', fontSize: 12, color: c.ink }}>
                {JSON.stringify(w.safeSummary ?? {}, null, 2)}
              </Text>
            </Card>
          </Section>
          {w.processingLogs?.length ? (
            <Section title="Processing logs">
              <Card>
                {w.processingLogs.map((ev) => (
                  <KV key={ev.id} label={formatDateTime(ev.createdAt)} value={`${ev.type}${ev.message ? `: ${ev.message}` : ''}`} />
                ))}
              </Card>
            </Section>
          ) : null}
        </>
      )}
    </Detail>
  );
}
