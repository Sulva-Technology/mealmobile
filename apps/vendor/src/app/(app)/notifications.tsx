import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { timeAgo } from '@mealdirect/core';
import { notificationsApi, qk } from '@mealdirect/core/vendor';
import { Button, Empty, ErrorView, ListCard, Loading, Row, Screen, space, useAction } from '@mealdirect/ui';
import { Title } from '@/components/common';

/** Links the app can open; anything else just marks read. */
function route(link?: string | null): Href | null {
  if (!link) return null;
  const m = link.match(/\/(orders|batches|settlements)\/([^/?#]+)/);
  if (m) return `/${m[1]}/${m[2]}` as Href;
  if (/\/menu\b/.test(link)) return '/menu';
  if (/\/inventory\b/.test(link)) return '/inventory';
  if (/\/(settlements|payouts|withdraw)/.test(link)) return '/settlements';
  if (/\/reviews\b/.test(link)) return '/reviews';
  return null;
}

export default function Notifications() {
  const router = useRouter();
  const q = useQuery({ queryKey: qk.notifications(), queryFn: notificationsApi.list, refetchInterval: 60_000 });
  const markRead = useAction((id: string) => notificationsApi.markRead(id), { invalidate: [qk.notifications()] });
  const markAll = useAction(() => notificationsApi.markAllRead(), { invalidate: [qk.notifications()], success: 'All marked read.' });
  const rows = [...(q.data ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const unread = rows.filter((n) => !n.readAt).length;
  return (
    <>
      <Title title="Notifications" />
      <Screen refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
        {unread ? (
          <View style={{ marginBottom: space.md }}>
            <Button title={`Mark all ${unread} read`} variant="secondary" loading={markAll.isPending} onPress={() => markAll.run()} />
          </View>
        ) : null}
        {q.isLoading ? (
          <Loading />
        ) : q.isError ? (
          <ErrorView error={q.error} onRetry={() => void q.refetch()} />
        ) : rows.length === 0 ? (
          <Empty text="No notifications." />
        ) : (
          <ListCard>
            {rows.map((n) => (
              <Row
                key={n.id}
                title={`${n.readAt ? '' : '● '}${n.title}`}
                subtitle={n.body}
                meta={timeAgo(n.createdAt)}
                onPress={() => {
                  if (!n.readAt) markRead.run(n.id);
                  const r = route(n.linkPath);
                  if (r) router.push(r);
                }}
              />
            ))}
          </ListCard>
        )}
      </Screen>
    </>
  );
}
