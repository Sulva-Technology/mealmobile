import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { formatKobo, titleize, todayISO } from '@mealdirect/core';
import {
  Badge, Card, ErrorView, FilterBar, KV, ListCard, Loading, Muted, PageHeader, Row, Screen, Section, SelectField, Stat, StatGrid,
  DateStepper, fonts, font, radius, space, useTheme,
} from '@mealdirect/ui';
import { useAdmin, useAdminApi } from '@/lib/admin';
import { APP_PAGES } from '@/lib/routes';
import { CampusPicker } from '@/components/CampusPicker';
import { QUEUES } from '@/lib/constants';


const SHORTCUTS = ['/batches', '/escalations', '/map', '/refunds', '/settlements', '/vendors', '/riders', '/analytics'];

function alertText(a: unknown): string {
  if (typeof a === 'string') return a;
  if (a && typeof a === 'object') {
    const o = a as Record<string, unknown>;
    const msg = o.message ?? o.title ?? o.description;
    if (typeof msg === 'string') return msg;
  }
  return JSON.stringify(a);
}

export default function Dashboard() {
  const api = useAdminApi();
  const router = useRouter();
  const { c } = useTheme();
  const { scopeCampusId, session, can, hasAnyRole } = useAdmin();
  const [date, setDate] = useState(todayISO());
  const [queue, setQueue] = useState('');

  const dash = useQuery({
    queryKey: ['dashboard', scopeCampusId, date],
    queryFn: () => api.getDashboard({ campusId: scopeCampusId ?? undefined, date }),
  });
  const showHealth = hasAnyRole(['super_admin', 'finance_admin', 'operations_admin']);
  const health = useQuery({ queryKey: ['health'], queryFn: () => api.getSystemHealth(), enabled: showHealth });
  const showPayments = can('payment.review');
  const queues = useQuery({
    queryKey: ['payment-queues', queue || 'all'],
    queryFn: () => api.getPaymentQueues({ queue: queue || undefined, limit: 6 }),
    enabled: showPayments,
  });

  const d = dash.data?.data;
  const shortcuts = SHORTCUTS.map((h) => APP_PAGES.find((p) => p.route === h)).filter((p): p is (typeof APP_PAGES)[number] => !!p && hasAnyRole(p.roles));
  const refresh = () => {
    void dash.refetch();
    if (showHealth) void health.refetch();
    if (showPayments) void queues.refetch();
  };

  return (
    <Screen refreshing={dash.isRefetching} onRefresh={refresh}>
      <PageHeader title="Operations" subtitle={`Live snapshot · ${titleize(session?.role)}`} />
      <View style={{ marginHorizontal: -space.lg, marginTop: -space.sm, marginBottom: space.sm }}>
        <FilterBar>
          <DateStepper value={date} onChange={(v) => setDate(v || todayISO())} />
        </FilterBar>
        <FilterBar>
          <CampusPicker />
        </FilterBar>
      </View>

      {dash.isLoading ? (
        <Loading />
      ) : dash.isError ? (
        <ErrorView error={dash.error} onRetry={() => dash.refetch()} />
      ) : d ? (
        <>
          <StatGrid>
            <Stat label="Orders" value={d.orders.total} hint={`${d.orders.paid} paid`} />
            <Stat label="Batches" value={d.batches.total} hint={`${d.batches.open} open`} tone={d.batches.open ? 'info' : undefined} />
            <Stat label="Payments" value={d.payments.total} hint={`${d.payments.failed} failed`} tone={d.payments.failed ? 'danger' : undefined} />
            <Stat label="Open escalations" value={d.escalations.open} hint="needs support" tone={d.escalations.open ? 'warning' : undefined} />
            <Stat label="Payable" value={formatKobo(d.settlements.payableKobo)} hint="draft + approved" />
            <Stat label="Service date" value={d.date.slice(5)} hint={d.date} />
          </StatGrid>

          <Section title="Operational alerts">
            <Card>
              {d.alerts.length === 0 ? (
                <Muted>No active alerts for this date.</Muted>
              ) : (
                d.alerts.map((a, i) => (
                  <Text key={i} style={{ fontFamily: fonts.regular, fontSize: font.sm, color: c.ink, paddingVertical: 4 }}>
                    • {alertText(a)}
                  </Text>
                ))
              )}
            </Card>
          </Section>
        </>
      ) : null}

      {shortcuts.length ? (
        <Section title="Quick access">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {shortcuts.map((p) => {
              const Icon = p.icon;
              return (
                <Pressable
                  key={String(p.route)}
                  onPress={() => router.push(p.route as Href)}
                  style={({ pressed }) => ({
                    flexBasis: '23%',
                    flexGrow: 1,
                    alignItems: 'center',
                    gap: 6,
                    paddingVertical: space.md,
                    borderRadius: radius.lg,
                    backgroundColor: pressed ? c.primarySoft : c.surface,
                    borderWidth: 1,
                    borderColor: c.border,
                  })}
                >
                  <Icon color={c.primaryText} size={22} />
                  <Text style={{ fontFamily: fonts.medium, fontSize: font.xs, color: c.ink }} numberOfLines={1}>{p.name}</Text>
                </Pressable>
              );
            })}
          </View>
        </Section>
      ) : null}

      {showPayments ? (
        <Section title="Payment problems" right={<SelectField label="Queue" value={queue} options={QUEUES} onChange={setQueue} allLabel="All queues" />}>
          {queues.isLoading ? (
            <Loading />
          ) : (queues.data?.data.length ?? 0) === 0 ? (
            <Card>
              <Muted>No issues in this queue.</Muted>
            </Card>
          ) : (
            <ListCard>
              {queues.data!.data.map((q) => (
                <Row
                  key={q.id}
                  title={q.paymentReference}
                  subtitle={`${titleize(q.queue)} · ${q.customerName ?? q.customerEmail ?? 'Unknown customer'}`}
                  meta={q.suggestedAction}
                  right={formatKobo(q.amountKobo)}
                  badge={<Badge status={q.severity} tone={q.severity === 'critical' || q.severity === 'high' ? 'danger' : 'warning'} />}
                  onPress={q.paymentId ? () => router.push(`/payments/${q.paymentId}`) : undefined}
                />
              ))}
              <Row title="Open reconciliation" subtitle="All queues with actions" onPress={() => router.push('/reconciliation')} />
            </ListCard>
          )}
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
