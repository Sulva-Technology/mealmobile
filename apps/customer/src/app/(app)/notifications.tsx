import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { timeAgo } from '@mealdirect/core';
import { listNotifications, markAllNotificationsRead, markNotificationRead, type NotificationRecord } from '@mealdirect/core/customer';
import { Button, PagedList, Row, space, useAction } from '@mealdirect/ui';
import { Title } from '@/components/common';
import { cqk } from '@/lib/customer';

function route(n: NotificationRecord): Href | null {
  if (String(n.aggregateType).toLowerCase() === 'order' && n.aggregateId) return `/orders/${n.aggregateId}`;
  const t = `${n.linkPath ?? ''} ${n.eventType}`.toLowerCase();
  if (/wallet|topup|top_up/.test(t)) return '/wallet';
  if (/referral/.test(t)) return '/referrals';
  return null;
}

export default function Notifications() {
  const router = useRouter();
  const markRead = useAction((id: string) => markNotificationRead(id), { invalidate: [cqk.notifications()] });
  const markAll = useAction(() => markAllNotificationsRead(), { invalidate: [cqk.notifications()], success: 'All marked read.' });
  return (
    <>
      <Title title="Notifications" />
      <PagedList<NotificationRecord>
        queryKey={cqk.notifications()}
        fetchPage={(cursor) => listNotifications(cursor)}
        keyExtractor={(n) => n.id}
        emptyText="No notifications yet."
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
