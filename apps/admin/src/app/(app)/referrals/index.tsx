import { useState } from 'react';
import { View } from 'react-native';
import { Stack } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { formatKobo } from '@mealdirect/core';
import { DateField, Empty, ErrorView, FilterBar, ListCard, Loading, Row, Screen, Section, SelectField, Stat, StatGrid, space } from '@mealdirect/ui';
import { useAdmin, useAdminApi } from '@/lib/admin';

const pct = (part: number, whole: number) => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : '—');

export default function Referrals() {
  const api = useAdminApi();
  const { campuses } = useAdmin();
  const [campusId, setCampusId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const q = useQuery({
    queryKey: ['referral-analytics', campusId, from, to],
    queryFn: () => api.getReferralAnalytics({ campusId: campusId || undefined, from: from || undefined, to: to || undefined, limit: 100 }),
  });
  const raw = q.data?.data;
  const d = raw && typeof raw === 'object' && !Array.isArray(raw)
    ? {
        summary: { referrers: 0, referredUsers: 0, payingReferredUsers: 0, paidOrders: 0, totalSpentKobo: 0, ...(raw.summary as Partial<typeof raw.summary> | undefined) },
        referrers: raw.referrers ?? [],
      }
    : undefined;
  return (
    <>
      <Stack.Screen options={{ title: 'Referrals' }} />
      <Screen refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
        <View style={{ marginHorizontal: -space.lg, marginTop: -space.sm, marginBottom: space.sm }}>
          <FilterBar>
            <SelectField label="Campus" value={campusId} options={campuses.map((c) => ({ value: c.id, label: c.name }))} onChange={setCampusId} allLabel="All campuses" />
            <DateField label="From" value={from} onChange={setFrom} clearable emptyLabel="any" />
            <DateField label="To" value={to} onChange={setTo} clearable emptyLabel="any" />
          </FilterBar>
        </View>
        {q.isLoading ? (
          <Loading />
        ) : q.isError || !d ? (
          <ErrorView error={q.error} onRetry={() => void q.refetch()} />
        ) : (
          <>
            <StatGrid>
              <Stat label="Referrers" value={d.summary.referrers} />
              <Stat label="Referred users" value={d.summary.referredUsers} />
              <Stat label="Paying referred" value={d.summary.payingReferredUsers} hint={`${pct(d.summary.payingReferredUsers, d.summary.referredUsers)} of referred`} />
              <Stat label="Paid orders" value={d.summary.paidOrders} />
              <Stat label="Total spent" value={formatKobo(d.summary.totalSpentKobo)} hint="paid, non-refunded" />
            </StatGrid>
            <Section title="Top referrers">
              {d.referrers.length === 0 ? (
                <Empty text="No referrals yet." />
              ) : (
                <ListCard>
                  {d.referrers.map((r) => (
                    <Row
                      key={r.referrerId}
                      title={r.referrerName ?? '—'}
                      subtitle={r.referrerEmail ?? r.referrerId}
                      meta={`${r.referredCount} referred · ${r.payingReferredCount} paying (${pct(r.payingReferredCount, r.referredCount)}) · ${r.paidOrders} orders`}
                      right={formatKobo(r.totalSpentKobo)}
                    />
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
