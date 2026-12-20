import { Text, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getNotificationPreferences, updateNotificationPreferences, type NotificationPreferences } from '@mealdirect/core/customer';
import { Card, ErrorView, Loading, Muted, Screen, Section, Toggle, fonts, space, useAction, useTheme } from '@mealdirect/ui';
import { Title } from '@/components/common';
import { cqk } from '@/lib/customer';

type Key = keyof NotificationPreferences;
const ROWS: { key: Key; label: string; hint: string }[] = [
  { key: 'inAppEnabled', label: 'In-app notifications', hint: 'The bell list in this app' },
  { key: 'emailEnabled', label: 'Email', hint: 'Receipts and important updates by email' },
  { key: 'orderUpdates', label: 'Order updates', hint: 'When the kitchen accepts and packs your order' },
  { key: 'deliveryUpdates', label: 'Delivery updates', hint: 'When your rider is on the way or arrives' },
  { key: 'paymentUpdates', label: 'Payments', hint: 'Payment and wallet notices' },
  { key: 'escalationUpdates', label: 'Support', hint: 'Replies to problems you report' },
  { key: 'batchChatEnabled', label: 'Rider chat', hint: 'Messages from your rider' },
  { key: 'promotionalPushEnabled', label: 'Offers', hint: 'Deals and promo codes' },
];

export default function Settings() {
  const { c } = useTheme();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: cqk.prefs(), queryFn: getNotificationPreferences });
  const save = useAction((body: Partial<Record<Key, boolean>>) => updateNotificationPreferences(body), {
    onSuccess: (p) => qc.setQueryData(cqk.prefs(), p),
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
            <Muted>Phone push alerts come in a later update. Orders refresh on their own every 15 seconds while the app is open.</Muted>
          </>
        )}
      </Screen>
    </>
  );
}
