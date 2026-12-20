import { useRouter } from 'expo-router';
import { ACCOUNT_STATUSES, type UserRecord } from '@mealdirect/core/admin';
import { Row } from '@mealdirect/ui';
import { useAdminApi } from '@/lib/admin';
import { FilteredList } from '@/components/FilteredList';
import { ListPage } from '@/components/Detail';

export default function Users() {
  const api = useAdminApi();
  const router = useRouter();
  return (
    <ListPage title="Users">
      <FilteredList<UserRecord>
        baseKey="users"
        fetch={(q) => api.getUsers(q)}
        statuses={ACCOUNT_STATUSES}
        searchPlaceholder="Name, email or phone…"
        emptyText="No users match."
        keyExtractor={(u) => u.id}
        renderItem={(u) => (
          <Row
            title={u.displayName || u.email || 'Unnamed user'}
            subtitle={u.email ?? undefined}
            meta={u.phoneNumber ?? undefined}
            status={u.accountStatus}
            onPress={() => router.push(`/users/${u.id}`)}
          />
        )}
      />
    </ListPage>
  );
}
