import { useRouter } from 'expo-router';
import { timeAgo, titleize } from '@mealdirect/core';
import { ESCALATION_STATUSES, type EscalationListItem } from '@mealdirect/core/admin';
import { Row } from '@mealdirect/ui';
import { useAdmin, useAdminApi } from '@/lib/admin';
import { FilteredList } from '@/components/FilteredList';
import { CampusPicker } from '@/components/CampusPicker';
import { ListPage } from '@/components/Detail';

export default function Escalations() {
  const api = useAdminApi();
  const router = useRouter();
  const { scopeCampusId, campusName } = useAdmin();
  return (
    <ListPage title="Escalations">
    <FilteredList<EscalationListItem>
      baseKey="escalations"
      fetch={(q) => api.getEscalations(q)}
      params={{ campusId: scopeCampusId ?? undefined }}
      statuses={ESCALATION_STATUSES}
      emptyText="No escalations. All clear."
      keyExtractor={(e) => e.id}
      filters={<CampusPicker />}
      renderItem={(e) => (
        <Row
          title={titleize(e.category)}
          subtitle={e.description}
          meta={`${campusName(e.campusId)} · opened ${timeAgo(e.openedAt)}`}
          status={e.status}
          onPress={() => router.push(`/escalations/${e.id}`)}
        />
      )}
    />
    </ListPage>
  );
}
