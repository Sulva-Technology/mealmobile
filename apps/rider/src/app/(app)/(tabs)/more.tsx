import { Image, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { titleize } from '@mealdirect/core';
import { getMyAccountProfile } from '@mealdirect/core/rider';
import { Badge, Button, Card, ListCard, Row, Screen, Section, Segmented, fonts, radius, space, useAuth, usePrompt, useTheme, type ThemeMode } from '@mealdirect/ui';
import { useRider } from '@/lib/rider';

const LINKS: { title: string; subtitle: string; href: Href }[] = [
  { title: 'Earnings', subtitle: 'Per batch and per day', href: '/earnings' },
  { title: 'Payouts', subtitle: 'Withdraw, settlements and bank account', href: '/payout' },
  { title: 'Notifications', subtitle: 'Job and payout alerts', href: '/notifications' },
  { title: 'Profile', subtitle: 'Name, phone and selfie', href: '/profile' },
  { title: 'Notification settings', subtitle: 'What you get told about', href: '/settings' },
];

export default function More() {
  const { c } = useTheme();
  const router = useRouter();
  const prompt = usePrompt();
  const { logout, user } = useAuth();
  const { mode, setMode } = useTheme();
  const { profile } = useRider();
  const account = useQuery({ queryKey: ['rider', 'account'], queryFn: getMyAccountProfile });

  return (
    <Screen>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          {account.data?.avatarUrl ? (
            <Image source={{ uri: account.data.avatarUrl }} style={{ width: 56, height: 56, borderRadius: radius.pill }} />
          ) : (
            <View style={{ width: 56, height: 56, borderRadius: radius.pill, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontFamily: fonts.display, fontSize: 22, color: c.primaryText }}>{(profile?.displayName ?? 'R').slice(0, 1)}</Text>
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: fonts.semibold, fontSize: 16, color: c.ink }}>{profile?.displayName}</Text>
            <Text style={{ color: c.muted, fontFamily: fonts.regular }}>{user?.email}</Text>
          </View>
          <Badge status={profile?.status} label={titleize(profile?.status)} />
        </View>
      </Card>
      <Section title="Menu">
        <ListCard>
          {LINKS.map((l) => (
            <Row key={l.title} title={l.title} subtitle={l.subtitle} onPress={() => router.push(l.href)} />
          ))}
        </ListCard>
      </Section>
      <Section title="Appearance">
        <Segmented<ThemeMode>
          value={mode}
          onChange={setMode}
          options={[
            { value: 'system', label: 'Auto' },
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
          ]}
        />
      </Section>
      <Section title="Account">
        <Text style={{ color: c.muted, fontFamily: fonts.regular, marginBottom: space.sm }}>App version {Constants.expoConfig?.version ?? '—'}</Text>
        <Button
          title="Sign out"
          variant="secondary"
          onPress={() =>
            prompt({
              title: 'Sign out?',
              message: 'You will go offline for jobs on this phone until you sign back in.',
              noInput: true,
              confirmLabel: 'Sign out',
              danger: true,
              onConfirm: () => void logout(),
            })
          }
        />
      </Section>
    </Screen>
  );
}
