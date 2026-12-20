import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { timeAgo } from '@mealdirect/core';
import { listNotifications, markAllNotificationsRead, markNotificationRead, type NotificationRecord } from '@mealdirect/core/rider';
import { Button, PagedList, Row, space, useAction } from '@mealdirect/ui';
import { Title } from '@/components/common';
import { rqk } from '@/lib/rider';

function route(n: NotificationRecord): Href | null {
  const t = `${n.linkPath ?? ''} ${n.eventType}`;
  if (/settlement|payout|withdraw/.test(t)) return '/payout';
  if (/out_for_delivery|deliver|arrived_at_customer/.test(t)) return '/deliveries';
  if (/assign|batch|pickup/.test(t)) return '/pickups';
  return null;
}

export default function Notifications() {
  const router = useRouter();
  const markRead = useAction((id: string) => markNotificationRead(id), { invalidate: [rqk.notifications()] });
  const markAll = useAction(() => markAllNotificationsRead(), { invalidate: [rqk.notifications()], success: 'All marked read.' });
  return (
    <>
      <Title title="Notifications" />
      <PagedList<NotificationRecord>
        queryKey={rqk.notifications()}
        fetchPage={(cursor) => listNotifications({ limit: 30, cursor })}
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
              const r = route(n);
              if (r) router.push(r);
            }}
          />
        )}
      />
    </>
  );
}
