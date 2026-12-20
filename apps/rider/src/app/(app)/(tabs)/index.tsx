import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { formatKobo, formatKoboShort, titleize } from '@mealdirect/core';
import { listAssignments } from '@mealdirect/core/rider';
import { Button, Empty, ErrorView, ListCard, Loading, Row, Screen, Section, Stat, StatGrid, fonts, space, useTheme } from '@mealdirect/ui';
import { ACTIVE, rqk, useRider } from '@/lib/rider';
import { AccessNotice, OnlineCard } from '@/components/Rider';

export default function Home() {
  const { c } = useTheme();
  const router = useRouter();
  const { profile, isVerified, refetch } = useRider();
  const q = useQuery({
    queryKey: rqk.assignments(),
    queryFn: () => listAssignments({ limit: 50 }),
    enabled: isVerified,
    refetchInterval: 45_000,
  });
  const all = q.data?.data ?? [];
  const active = all.filter((a) => ACTIVE.includes(a.status));
  const first = profile?.displayName?.split(' ')[0] || 'Rider';

  return (
    <Screen refreshing={q.isRefetching} onRefresh={() => { void refetch(); void q.refetch(); }}>
      <Text style={{ fontFamily: fonts.display, fontSize: 26, color: c.ink, marginBottom: space.md }}>Hi, {first}</Text>
      <OnlineCard />
      <View style={{ height: space.md }} />
      {!isVerified && profile ? (
        <AccessNotice status={profile.status} />
      ) : q.isLoading ? (
        <Loading />
      ) : q.isError ? (
        <ErrorView error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <>
          <StatGrid>
            <Stat label="Active jobs" value={active.length} tone={active.length ? 'info' : 'neutral'} />
            <Stat label="In transit" value={all.filter((a) => a.status === 'picked_up').length} tone="warning" />
            <Stat label="Completed" value={all.filter((a) => a.status === 'completed').length} tone="success" />
            <Stat label="Est. earnings" value={formatKoboShort(all.reduce((s, a) => s + (a.deliveryEarningsKobo || 0), 0))} />
          </StatGrid>
          <Section title="Active jobs">
            {active.length === 0 ? (
              <Empty text="No active jobs. Stay online and new pickups will show here." />
            ) : (
              <ListCard>
                {active.map((a) => (
                  <Row
                    key={a.id}
                    title={a.vendorDisplayName}
                    subtitle={`${a.orderCount} order${a.orderCount === 1 ? '' : 's'} → ${a.zoneName} · ${a.deliverySlotName} ${a.deliveryTime ?? ''}`}
                    meta={`Earn ${formatKobo(a.deliveryEarningsKobo)}`}
                    status={a.status}
                    right={titleize(a.status === 'picked_up' ? 'deliver' : 'pickup')}
                    onPress={() => router.push(a.status === 'picked_up' ? '/deliveries' : '/pickups')}
                  />
                ))}
              </ListCard>
            )}
          </Section>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Button title="Pickup queue" style={{ flex: 1 }} onPress={() => router.push('/pickups')} />
            <Button title="Earnings" variant="secondary" style={{ flex: 1 }} onPress={() => router.push('/earnings')} />
          </View>
        </>
      )}
    </Screen>
  );
}
