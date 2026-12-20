import { useState } from 'react';
import { useRouter } from 'expo-router';
import { formatDate, formatKobo, todayISO, titleize } from '@mealdirect/core';
import { BATCH_STATUSES, type BatchListItem } from '@mealdirect/core/admin';
import { DateStepper, Row } from '@mealdirect/ui';
import { useAdmin, useAdminApi } from '@/lib/admin';
import { FilteredList } from '@/components/FilteredList';
import { ListPage } from '@/components/Detail';
import { CampusPicker } from '@/components/CampusPicker';

export default function Batches() {
  const api = useAdminApi();
  const router = useRouter();
  const { scopeCampusId } = useAdmin();
  const [date, setDate] = useState(todayISO());
  return (
    <ListPage title="Delivery batches">
      <FilteredList<BatchListItem>
        baseKey="batches"
        fetch={(q) => api.getBatches(q)}
        params={{ campusId: scopeCampusId ?? undefined, date: date || undefined }}
        statuses={BATCH_STATUSES}
        emptyText="No batches match."
        keyExtractor={(b) => b.id}
        filters={
          <>
            <DateStepper value={date} onChange={setDate} clearable />
            <CampusPicker />
          </>
        }
        renderItem={(b) => (
          <Row
            title={`Batch ${b.batchNumber}`}
            subtitle={`${b.vendorDisplayName} · ${b.orderCount} orders`}
            meta={`${formatDate(b.serviceDate)} · ${titleize(b.deliveryMode)}`}
            right={formatKobo(b.deliveryEarningsKobo)}
            status={b.status}
            onPress={() => router.push(`/batches/${b.id}`)}
          />
        )}
      />
    </ListPage>
  );
}
