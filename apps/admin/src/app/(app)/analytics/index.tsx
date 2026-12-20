import { useState } from 'react';
import { View } from 'react-native';
import { Stack } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { addDaysISO, formatKobo, formatKoboShort, todayISO } from '@mealdirect/core';
import type { AnalyticsHourBucket } from '@mealdirect/core/admin';
import {
  Card, DateField, Empty, ErrorView, FilterBar, ListCard, Loading, Muted, Row, Screen, Section, Segmented, Stat, StatGrid, space,
} from '@mealdirect/ui';
import { useAdmin, useAdminApi } from '@/lib/admin';
import { CampusPicker } from '@/components/CampusPicker';
import { HBars, VBars } from '@/components/Charts';

function hourLabel(h: number): string {
  if (h === 0) return '12a';
  if (h === 12) return '12p';
  return h < 12 ? `${h}a` : `${h - 12}p`;
}

type Preset = '7' | '30' | '90' | 'all' | 'custom';

export default function Analytics() {
  const api = useAdminApi();
  const { scopeCampusId } = useAdmin();
  const [preset, setPreset] = useState<Preset>('30');
  const [from, setFrom] = useState(addDaysISO(todayISO(), -29));
  const [to, setTo] = useState(todayISO());

  const choose = (p: Preset) => {
    setPreset(p);
    if (p === 'all') {
      setFrom('');
      setTo('');
    } else if (p !== 'custom') {
      setFrom(addDaysISO(todayISO(), -(Number(p) - 1)));
      setTo(todayISO());
    }
  };
  const params = { campusId: scopeCampusId ?? undefined, dateFrom: from || undefined, dateTo: to || undefined };
  const summary = useQuery({ queryKey: ['analytics', params], queryFn: () => api.getAnalytics(params) });
  const insights = useQuery({ queryKey: ['analytics-insights', params], queryFn: () => api.getAnalyticsInsights(params) });
  const a = summary.data?.data ?? {};
  const raw = insights.data?.data;
  // Normalise so a partial response from the server never crashes the screen.
  const d = raw && typeof raw === 'object' && !Array.isArray(raw)
    ? {
        topItems: raw.topItems ?? [],
        ordersByHour: raw.ordersByHour ?? [],
        revenueByDay: raw.revenueByDay ?? [],
        customers: {
          totalCustomers: 0, newCustomers: 0, returningCustomers: 0, repeatRate: 0,
          avgOrderValueKobo: 0, avgSpendPerCustomerKobo: 0, ...(raw.customers as Partial<typeof raw.customers> | undefined),
          topSpenders: raw.customers?.topSpenders ?? [],
        },
      }
    : undefined;
  const peak = d?.ordersByHour.reduce<AnalyticsHourBucket | null>((m, b) => (!m || b.orders > m.orders ? b : m), null);

  return (
    <>
      <Stack.Screen options={{ title: 'Analytics' }} />
      <Screen refreshing={summary.isRefetching} onRefresh={() => { void summary.refetch(); void insights.refetch(); }}>
        <Segmented<Preset>
          value={preset}
          onChange={choose}
          options={[
            { value: '7', label: '7d' },
            { value: '30', label: '30d' },
            { value: '90', label: '90d' },
            { value: 'all', label: 'All' },
            { value: 'custom', label: 'Custom' },
          ]}
        />
        <View style={{ marginHorizontal: -space.lg, marginTop: -space.sm, marginBottom: space.sm }}>
          <FilterBar>
            <DateField
              label="From"
              value={from}
              clearable
              emptyLabel="start"
              onChange={(v) => {
                setFrom(v);
                setPreset('custom');
              }}
            />
            <DateField
              label="To"
              value={to}
              clearable
              emptyLabel="today"
              onChange={(v) => {
                setTo(v);
                setPreset('custom');
              }}
            />
            <CampusPicker />
          </FilterBar>
        </View>

        {summary.isLoading ? (
          <Loading />
        ) : summary.isError ? (
          <ErrorView error={summary.error} onRetry={() => void summary.refetch()} />
        ) : (
          <StatGrid>
            <Stat label="Orders" value={a.orderCount ?? 0} />
            <Stat label="Gross sales" value={formatKoboShort(a.grossSalesKobo)} hint={formatKobo(a.grossSalesKobo)} />
            <Stat label="Active vendors" value={a.activeVendorCount ?? 0} />
          </StatGrid>
        )}

        {insights.isLoading ? (
          <Loading />
        ) : insights.isError || !d ? (
          <ErrorView error={insights.error} onRetry={() => void insights.refetch()} />
        ) : (
          <>
            <Section title="Customers">
              <StatGrid>
                <Stat label="Customers" value={d.customers.totalCustomers} />
                <Stat label="New" value={d.customers.newCustomers} />
                <Stat label="Returning" value={d.customers.returningCustomers} />
                <Stat label="Repeat rate" value={`${d.customers.repeatRate}%`} />
                <Stat label="Avg order value" value={formatKobo(d.customers.avgOrderValueKobo)} />
                <Stat label="Avg spend / customer" value={formatKobo(d.customers.avgSpendPerCustomerKobo)} />
              </StatGrid>
            </Section>

            <Section title="Revenue trend">
              <Card>
                <Muted style={{ marginBottom: space.sm }}>Gross sales by service date.</Muted>
                {d.revenueByDay.length === 0 ? (
                  <Empty text="No data for this campus and range." />
                ) : (
                  <VBars
                    format={(v) => formatKobo(v)}
                    bars={d.revenueByDay.map((b) => ({ key: b.day, label: b.day.slice(5), value: b.revenueKobo, detail: `${b.orders} orders` }))}
                  />
                )}
              </Card>
            </Section>

            <Section title="Peak order times">
              <Card>
                <Muted style={{ marginBottom: space.sm }}>
                  Orders by hour paid (WAT).{peak ? ` Busiest: ${hourLabel(peak.hour)} (${peak.orders} orders).` : ''}
                </Muted>
                {d.ordersByHour.length === 0 ? (
                  <Empty text="No data for this campus and range." />
                ) : (
                  <VBars
                    height={120}
                    highlightKey={peak ? String(peak.hour) : undefined}
                    bars={d.ordersByHour.map((b) => ({ key: String(b.hour), label: hourLabel(b.hour), value: b.orders, detail: formatKobo(b.revenueKobo) }))}
                  />
                )}
              </Card>
            </Section>

            <Section title="Top-selling foods">
              <Card>
                {d.topItems.length === 0 ? (
                  <Empty text="No data for this campus and range." />
                ) : (
                  <HBars rows={d.topItems.map((it) => ({ key: it.menuItemId, label: it.itemName, value: it.quantity, hint: formatKobo(it.revenueKobo) }))} />
                )}
              </Card>
            </Section>

            <Section title="Top spenders">
              {d.customers.topSpenders.length === 0 ? (
                <Empty text="No data for this campus and range." />
              ) : (
                <ListCard>
                  {d.customers.topSpenders.map((s) => (
                    <Row key={s.customerId} title={s.displayName ?? 'Customer'} subtitle={s.email ?? s.customerId} meta={`${s.orders} orders`} right={formatKobo(s.spendKobo)} />
                  ))}
                </ListCard>
              )}
            </Section>
          </>
        )}
      </Screen>
    </>
  );
}
