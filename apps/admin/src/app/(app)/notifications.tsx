import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { timeAgo } from '@mealdirect/core';
import type { NotificationRecord } from '@mealdirect/core/admin';
import { Button, PagedList, Row, space, useAction } from '@mealdirect/ui';
import { useAdminApi } from '@/lib/admin';
import { ListPage } from '@/components/Detail';

/** Paths the mobile app can open; anything else just marks read. */
const OPENABLE = /^\/(orders|escalations|refunds|payments|vendors|riders|users|batches|settlements)\/[^/]+$/;

export default function Notifications() {
  const api = useAdminApi();
  const router = useRouter();
  const markRead = useAction((id: string) => api.markNotificationRead(id), { invalidate: [['notifications']] });
  const markAll = useAction(() => api.markAllNotificationsRead(), { invalidate: [['notifications']], success: 'All marked read.' });

  return (
    <ListPage title="Notifications">
      <PagedList<NotificationRecord>
        queryKey={['notifications']}
        fetchPage={(cursor) => api.getNotifications({ limit: 30, cursor })}
        keyExtractor={(n) => n.id}
        emptyText="No notifications."
        header={
          <View style={{ padding: space.lg, paddingBottom: space.sm }}>
            <Button title="Mark all read" variant="secondary" loading={markAll.isPending} onPress={() => markAll.run()} />
          </View>
        }
        renderItem={(n) => (
          <Row
            title={`${n.readAt ? '' : '● '}${n.title}`}
            subtitle={n.body}
            meta={timeAgo(n.createdAt)}
            onPress={() => {
              if (!n.readAt) markRead.run(n.id);
              if (n.linkPath && OPENABLE.test(n.linkPath)) router.push(n.linkPath as Href);
            }}
          />
        )}
      />
    </ListPage>
  );
}
