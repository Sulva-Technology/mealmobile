import { useState } from 'react';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { formatDate, formatTime, titleize, todayISO } from '@mealdirect/core';
import { batchesApi, qk } from '@mealdirect/core/vendor';
import { Chips, DateStepper, Empty, ErrorView, ListCard, Loading, Row, Screen } from '@mealdirect/ui';
import { Title } from '@/components/common';

const STATUSES = ['open', 'closed', 'assigned', 'in_progress', 'completed', 'cancelled'] as const;

export default function Batches() {
  const router = useRouter();
  const [date, setDate] = useState(todayISO());
  const [status, setStatus] = useState('');
  const q = useQuery({
    queryKey: [...qk.batches(), { date, status }],
    queryFn: () => batchesApi.listAll({ date: date || undefined, status: status || undefined }),
    refetchInterval: 60_000,
  });
  const rows = [...(q.data ?? [])].sort((a, b) => (a.pickupTime ?? a.cutoffAt).localeCompare(b.pickupTime ?? b.cutoffAt));
  return (
    <>
      <Title title="Batches" />
      <Screen refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
        <DateStepper value={date} onChange={setDate} clearable />
        <Chips options={STATUSES} value={status} onChange={setStatus} />
        {q.isLoading ? (
          <Loading />
        ) : q.isError ? (
          <ErrorView error={q.error} onRetry={() => void q.refetch()} />
        ) : rows.length === 0 ? (
          <Empty text="No batches for this filter. Batches appear when orders close for a slot." />
        ) : (
          <ListCard>
            {rows.map((b) => (
              <Row
                key={b.id}
                title={`Batch ${b.batchNumber}`}
                subtitle={`${b.orderCount} order${b.orderCount === 1 ? '' : 's'} · Pickup ${formatTime(b.pickupTime ?? b.cutoffAt)}`}
                meta={`${formatDate(b.serviceDate)}${b.riderName ? ` · Rider ${b.riderName}` : ''}`}
                status={b.status}
                right={titleize(b.deliveryMode === 'vendor_delivery' ? 'self delivery' : '')}
                onPress={() => router.push(`/batches/${b.id}`)}
              />
            ))}
          </ListCard>
        )}
      </Screen>
    </>
  );
}
