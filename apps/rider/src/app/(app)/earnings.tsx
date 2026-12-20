import { useState } from 'react';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { addDaysISO, formatDate, formatKobo, todayISO } from '@mealdirect/core';
import { getEarnings } from '@mealdirect/core/rider';
import { Empty, ErrorView, ListCard, Loading, Row, Screen, Section, Segmented, Stat, StatGrid, space } from '@mealdirect/ui';
import { View } from 'react-native';
import { Title } from '@/components/common';
import { rqk } from '@/lib/rider';

type Range = 'all' | '7d' | '30d';

export default function Earnings() {
  const router = useRouter();
  const [range, setRange] = useState<Range>('7d');
  const q = useQuery({
    queryKey: rqk.earnings(range),
    queryFn: () => (range === 'all' ? getEarnings() : getEarnings({ dateFrom: addDaysISO(todayISO(), range === '7d' ? -7 : -30), dateTo: todayISO() })),
  });
  const e = q.data;
  const batches = [...(e?.batches ?? [])].sort((a, b) => b.serviceDate.localeCompare(a.serviceDate));
  return (
    <>
      <Title title="Earnings" />
      <Screen refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
        <Segmented<Range>
          value={range}
          onChange={setRange}
          options={[
            { value: '7d', label: '7 days' },
            { value: '30d', label: '30 days' },
            { value: 'all', label: 'All time' },
          ]}
        />
        <View style={{ height: space.md }} />
        {q.isLoading ? (
          <Loading />
        ) : q.isError || !e ? (
          <ErrorView error={q.error} onRetry={() => void q.refetch()} />
        ) : (
          <>
            <StatGrid>
              <Stat label="Total" value={formatKobo(e.totalAmountKobo)} />
              <Stat label="Pending" value={formatKobo(e.pendingAmountKobo)} tone="warning" />
              <Stat label="Settled" value={formatKobo(e.settledAmountKobo)} tone="success" />
              <Stat label="Delivered" value={e.deliveredOrderCount} hint={`${formatKobo(e.ratePerOrderKobo)} per order`} />
            </StatGrid>
            <Section title="By batch">
              {batches.length === 0 ? (
                <Empty text="No earnings in this period yet." />
              ) : (
                <ListCard>
                  {batches.map((b) => (
                    <Row
                      key={b.assignmentId}
                      title={b.vendorDisplayName}
                      subtitle={`${b.deliveredOrderCount} delivered · ${b.confirmedOrderCount} confirmed`}
                      meta={formatDate(b.serviceDate)}
                      right={formatKobo(b.totalAmountKobo)}
                      status={b.settlementStatus ?? (b.pendingAmountKobo > 0 ? 'pending' : undefined)}
                      onPress={b.settlementId ? () => router.push(`/settlements/${b.settlementId}`) : undefined}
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
