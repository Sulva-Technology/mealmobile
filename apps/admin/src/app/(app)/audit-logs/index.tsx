import { useState } from 'react';
import { View } from 'react-native';
import { formatDateTime, shortId } from '@mealdirect/core';
import type { AuditLog } from '@mealdirect/core/admin';
import { Row, SearchField, space, useDebounced } from '@mealdirect/ui';
import { useAdmin, useAdminApi } from '@/lib/admin';
import { FilteredList } from '@/components/FilteredList';
import { ListPage } from '@/components/Detail';

export default function AuditLogs() {
  const api = useAdminApi();
  const { scopeCampusId } = useAdmin();
  const [entity, setEntity] = useState('');
  const entityQ = useDebounced(entity.trim());
  return (
    <ListPage title="Audit logs">
      <FilteredList<AuditLog>
        baseKey="audit-logs"
        fetch={(q) => {
          const { search, ...rest } = q;
          return api.getAuditLogs({ ...rest, action: search });
        }}
        params={{ campusId: scopeCampusId ?? undefined, entityType: entityQ || undefined }}
        searchPlaceholder="Filter by action…"
        top={
          <View style={{ paddingHorizontal: space.lg }}>
            <SearchField value={entity} onChangeText={setEntity} placeholder="Filter by entity type (order, payment…)" />
          </View>
        }
        emptyText="No audit entries match these filters."
        keyExtractor={(l) => l.id}
        renderItem={(l) => (
          <Row
            title={l.action}
            subtitle={`${l.entityType}${l.entityId ? ` · ${shortId(l.entityId)}` : ''}`}
            meta={`${formatDateTime(l.createdAt)} · by ${l.actorUserId ? shortId(l.actorUserId) : 'system'}${l.requestId ? ` · req ${shortId(l.requestId)}` : ''}`}
          />
        )}
      />
    </ListPage>
  );
}
