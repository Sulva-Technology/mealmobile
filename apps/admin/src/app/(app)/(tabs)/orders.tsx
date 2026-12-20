import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { formatKobo, formatTime, todayISO, titleize } from '@mealdirect/core';
import { ORDER_STATUSES, type OrderListItem } from '@mealdirect/core/admin';
import { Chips, Row, space } from '@mealdirect/ui';
import { useAdmin, useAdminApi } from '@/lib/admin';
import { FilteredList } from '@/components/FilteredList';
import { CampusPicker } from '@/components/CampusPicker';

const RANGES = ['today'] as const;

export default function Orders() {
  const api = useAdminApi();
  const router = useRouter();
  const { scopeCampusId, campusName } = useAdmin();
  const [range, setRange] = useState<string>('today');

  return (
    <FilteredList<OrderListItem>
      baseKey="orders"
      fetch={(q) => api.getOrders(q)}
      params={{ campusId: scopeCampusId ?? undefined, date: range === 'today' ? todayISO() : undefined }}
      statuses={ORDER_STATUSES}
      searchPlaceholder="Search order number…"
      emptyText="No orders match these filters."
      keyExtractor={(o) => o.id}
      top={
        <View style={{ paddingHorizontal: space.lg }}>
          <CampusPicker />
          <View style={{ marginHorizontal: -space.lg, marginTop: -space.sm }}>
            <Chips options={RANGES} value={range} onChange={setRange} allLabel="All dates" />
          </View>
        </View>
      }
      renderItem={(o) => (
        <Row
          title={`#${o.orderNumber}`}
          subtitle={`${o.vendorDisplayName}${o.itemsSummary ? ` · ${o.itemsSummary}` : ''}`}
          meta={`${campusName(o.campusId)} · ${titleize(o.deliveryMode)} · ${formatTime(o.createdAt)}`}
          right={formatKobo(o.totalKobo)}
          status={o.orderStatus}
          onPress={() => router.push(`/orders/${o.id}`)}
        />
      )}
    />
  );
}
