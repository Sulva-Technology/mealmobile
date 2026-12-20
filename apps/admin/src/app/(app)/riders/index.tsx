import { useRouter } from 'expo-router';
import { RIDER_STATUSES, type RiderListItem } from '@mealdirect/core/admin';
import { Row } from '@mealdirect/ui';
import { useAdmin, useAdminApi } from '@/lib/admin';
import { FilteredList } from '@/components/FilteredList';
import { ListPage } from '@/components/Detail';

export default function Riders() {
  const api = useAdminApi();
  const router = useRouter();
  const { scopeCampusId, campusName } = useAdmin();
  return (
    <ListPage title="Riders">
      <FilteredList<RiderListItem>
        baseKey="riders"
        fetch={(q) => api.getRiders(q)}
        params={{ campusId: scopeCampusId ?? undefined }}
        statuses={RIDER_STATUSES}
        searchPlaceholder="Search riders…"
        emptyText="No riders match."
        keyExtractor={(r) => r.id}
        renderItem={(r) => (
          <Row
            title={r.displayName}
            subtitle={r.phone ?? 'No phone'}
            meta={`${r.campusId ? campusName(r.campusId) : 'Not onboarded'} · ${r.available ? 'available' : 'off shift'}`}
            status={r.status}
            onPress={() => router.push(`/riders/${r.id}`)}
          />
        )}
      />
    </ListPage>
  );
}
