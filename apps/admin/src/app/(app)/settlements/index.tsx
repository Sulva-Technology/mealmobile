import { useRouter } from 'expo-router';
import { formatDate, formatKobo } from '@mealdirect/core';
import { SETTLEMENT_STATUSES, type SettlementListItem } from '@mealdirect/core/admin';
import { Row } from '@mealdirect/ui';
import { useAdmin, useAdminApi } from '@/lib/admin';
import { FilteredList } from '@/components/FilteredList';
import { ListPage } from '@/components/Detail';

export default function Settlements() {
  const api = useAdminApi();
  const router = useRouter();
  const { scopeCampusId, campusName } = useAdmin();
  return (
    <ListPage title="Settlements">
      <FilteredList<SettlementListItem>
        baseKey="settlements"
        fetch={(q) => api.getSettlements(q)}
        params={{ campusId: scopeCampusId ?? undefined }}
        statuses={SETTLEMENT_STATUSES}
        emptyText="No settlements match."
        keyExtractor={(s) => s.id}
        renderItem={(s) => (
          <Row
            title={s.vendorId ? 'Vendor settlement' : 'Rider settlement'}
            subtitle={`${formatDate(s.settlementDate)} · ${campusName(s.campusId)}`}
            meta={s.externalReference ? `Ref ${s.externalReference}` : undefined}
            right={formatKobo(s.payableKobo)}
            status={s.status}
            onPress={() => router.push(`/settlements/${s.id}`)}
          />
        )}
      />
    </ListPage>
  );
}
