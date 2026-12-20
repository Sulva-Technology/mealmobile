import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { formatKobo, formatDate, todayISO, titleize } from '@mealdirect/core';
import { Card, ErrorView, KV, Loading, Muted, Row, Screen, Section, Stat, Badge } from '@mealdirect/ui';
import { useAdmin, useAdminApi } from '@/lib/admin';
import { CampusPicker } from '@/components/CampusPicker';

export default function Dashboard() {
  const api = useAdminApi();
  const router = useRouter();
  const { scopeCampusId, session, can, hasAnyRole } = useAdmin();
  const date = todayISO();

  const dash = useQuery({
    queryKey: ['dashboard', scopeCampusId, date],
    queryFn: () => api.getDashboard({ campusId: scopeCampusId ?? undefined, date }),
  });
  const showHealth = hasAnyRole(['super_admin', 'finance_admin', 'operations_admin']);
  const health = useQuery({ queryKey: ['health'], queryFn: () => api.getSystemHealth(), enabled: showHealth });
  const showPayments = can('payment.review');
  const queues = useQuery({
    queryKey: ['payment-queues', 'all'],
    queryFn: () => api.getPaymentQueues({ limit: 5 }),
    enabled: showPayments,
  });

  const d = dash.data?.data;
  const refresh = () => {
    void dash.refetch();
    if (showHealth) void health.refetch();
    if (showPayments) void queues.refetch();
  };

  return (
    <Screen refreshing={dash.isRefetching} onRefresh={refresh}>
      <Muted style={{ marginBottom: 8 }}>
        {formatDate(date)} · Signed in as {titleize(session?.role)}
      </Muted>
      <CampusPicker />

      {dash.isLoading ? (
        <Loading />
      ) : dash.isError ? (
        <ErrorView error={dash.error} onRetry={() => dash.refetch()} />
      ) : d ? (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
            <Stat label="Orders today" value={d.orders.total} />
            <Stat label="Paid" value={d.orders.paid} tone="success" />
            <Stat label="Open batches" value={`${d.batches.open}/${d.batches.total}`} tone="info" />
            <Stat label="Failed payments" value={d.payments.failed} tone={d.payments.failed ? 'danger' : undefined} />
            <Stat label="Open escalations" value={d.escalations.open} tone={d.escalations.open ? 'warning' : undefined} />
            <Stat label="Payable" value={formatKobo(d.settlements.payableKobo)} />
          </View>
          {d.alerts.length > 0 ? (
            <Section title="Alerts">
              <Card>
                {d.alerts.map((a, i) => (
                  <Muted key={i}>{typeof a === 'string' ? a : JSON.stringify(a)}</Muted>
                ))}
              </Card>
            </Section>
          ) : null}
        </>
      ) : null}

      {showPayments && (queues.data?.data.length ?? 0) > 0 ? (
        <Section title="Payment problems">
          <Card style={{ padding: 0, overflow: 'hidden' }}>
            {queues.data!.data.map((q) => (
              <Row
                key={q.id}
                title={titleize(q.queue)}
                subtitle={q.customerName ?? q.customerEmail ?? q.paymentReference}
                meta={q.suggestedAction}
                right={formatKobo(q.amountKobo)}
                status={q.severity}
                onPress={q.paymentId ? () => router.push(`/payments/${q.paymentId}`) : undefined}
              />
            ))}
          </Card>
        </Section>
      ) : null}

      {showHealth && health.data ? (
        <Section title="System health">
          <Card>
            <KV label="API" value={<Badge status={health.data.data.api} />} />
            <KV label="Database" value={<Badge status={health.data.data.database} />} />
            <KV label="Paystack" value={<Badge status={health.data.data.paystack} />} />
            <KV label="Failed webhooks" value={health.data.data.failedWebhookCount} />
            <KV label="Pending reconciliation" value={health.data.data.pendingReconciliationCount} />
          </Card>
        </Section>
      ) : null}
    </Screen>
  );
}
