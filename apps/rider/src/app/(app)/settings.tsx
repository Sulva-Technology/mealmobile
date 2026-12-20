import { Text, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getNotificationPreferences, updateNotificationPreferences, type NotificationPreferences } from '@mealdirect/core/rider';
import { Card, ErrorView, Loading, Muted, Screen, Section, Toggle, fonts, space, useAction, useTheme } from '@mealdirect/ui';
import { Title } from '@/components/common';
import { rqk } from '@/lib/rider';

type Key = keyof Omit<NotificationPreferences, 'userId' | 'updatedAt'>;
const ROWS: { key: Key; label: string; hint: string }[] = [
  { key: 'inAppEnabled', label: 'In-app notifications', hint: 'The bell list in this app' },
  { key: 'emailEnabled', label: 'Email', hint: 'Important updates by email' },
  { key: 'deliveryUpdates', label: 'Delivery updates', hint: 'New jobs and changes to your batches' },
  { key: 'orderUpdates', label: 'Order updates', hint: 'Order status changes' },
  { key: 'settlementUpdates', label: 'Payouts', hint: 'Settlements and withdrawals' },
  { key: 'paymentUpdates', label: 'Payments', hint: 'Payment related notices' },
  { key: 'escalationUpdates', label: 'Issues', hint: 'Support follow-ups on reports' },
  { key: 'batchChatEnabled', label: 'Batch chat', hint: 'Messages from vendors and customers' },
];

export default function Settings() {
  const { c } = useTheme();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: rqk.prefs(), queryFn: getNotificationPreferences });
  const save = useAction((body: Partial<Record<Key, boolean>>) => updateNotificationPreferences(body), {
    onSuccess: (p) => qc.setQueryData(rqk.prefs(), p),
  });
  return (
    <>
      <Title title="Notification settings" />
      <Screen refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
        {q.isLoading ? (
          <Loading />
        ) : q.isError || !q.data ? (
          <ErrorView error={q.error} onRetry={() => void q.refetch()} />
        ) : (
          <>
            <Section title="What to tell me about">
              <Card>
                {ROWS.map((r, i) => (
                  <View
                    key={r.key}
                    style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.md, borderTopWidth: i ? 1 : 0, borderTopColor: c.border }}
                  >
                    <View style={{ flex: 1, marginRight: space.md }}>
                      <Text style={{ fontFamily: fonts.semibold, color: c.ink }}>{r.label}</Text>
                      <Muted>{r.hint}</Muted>
                    </View>
                    <Toggle value={!!q.data![r.key]} disabled={save.isPending} onChange={(v) => save.run({ [r.key]: v })} />
                  </View>
                ))}
              </Card>
            </Section>
            <Muted>Phone push alerts are not in this version yet. Keep the app open while on shift and pull to refresh, or check the bell.</Muted>
          </>
        )}
      </Screen>
    </>
  );
}
