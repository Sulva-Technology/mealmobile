import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { formatDateTime, timeAgo, titleize } from '@mealdirect/core';
import type { WebhookEvent } from '@mealdirect/core/admin';
import { Badge, Card, KV, Row, Section, space } from '@mealdirect/ui';
import { useAdminApi } from '@/lib/admin';
import { FilteredList } from '@/components/FilteredList';
import { ListPage } from '@/components/Detail';

const WEBHOOK_STATUSES = ['processed', 'failed', 'pending', 'reviewed'] as const;

export default function Health() {
  const api = useAdminApi();
  const router = useRouter();
  const health = useQuery({ queryKey: ['health'], queryFn: () => api.getSystemHealth() });
  const h = health.data?.data;

  return (
    <ListPage title="System health">
      <FilteredList<WebhookEvent>
        baseKey="webhooks"
        fetch={(q) => api.getWebhooks(q)}
        statuses={WEBHOOK_STATUSES}
        emptyText="No webhook events."
        keyExtractor={(w) => w.id}
        top={
          h ? (
            <View style={{ paddingHorizontal: space.lg }}>
              <Card>
                <KV label="API" value={<Badge status={h.api} />} />
                <KV label="Database" value={<Badge status={h.database} />} />
                <KV label="Paystack" value={<Badge status={h.paystack} />} />
                <KV label="Last good webhook" value={formatDateTime(h.lastSuccessfulWebhookAt)} />
                <KV label="Last failed webhook" value={formatDateTime(h.lastFailedWebhookAt)} />
                <KV label="Failed webhooks" value={h.failedWebhookCount} />
                <KV label="Pending reconciliation" value={h.pendingReconciliationCount} />
                {h.failedJobsCount != null ? <KV label="Failed jobs" value={h.failedJobsCount} /> : null}
              </Card>
              <Section title="Webhook events">{null}</Section>
            </View>
          ) : undefined
        }
        renderItem={(w) => (
          <Row
            title={titleize(w.eventType)}
            subtitle={w.paymentReference ?? undefined}
            meta={`${timeAgo(w.receivedAt)}${w.retryCount ? ` · ${w.retryCount} retries` : ''}${w.failureReason ? ` · ${w.failureReason}` : ''}`}
            status={w.processingStatus}
            onPress={() => router.push(`/health/webhooks/${w.id}`)}
          />
        )}
      />
    </ListPage>
  );
}
