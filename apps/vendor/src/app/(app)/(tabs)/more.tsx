import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import Constants from 'expo-constants';
import { titleize } from '@mealdirect/core';
import { Button, Card, KV, ListCard, Row, Screen, Section, Segmented, useAuth, usePrompt, useTheme, type ThemeMode } from '@mealdirect/ui';
import { useProfile, useVendorRole } from '@/lib/vendor';

type Link = { title: string; subtitle: string; href: Href };

const GROUPS: { label: string; links: Link[] }[] = [
  {
    label: 'Kitchen',
    links: [
      { title: 'Batches', subtitle: 'Rider pickups grouped by slot', href: '/batches' },
      { title: 'Inventory', subtitle: 'Stock per dish and delivery slot', href: '/inventory' },
      { title: 'Soup options', subtitle: 'Soups customers pick with swallows', href: '/menu/soups' },
    ],
  },
  {
    label: 'Store',
    links: [
      { title: 'Availability', subtitle: 'Open, pause, sold out and weekly slots', href: '/availability' },
      { title: 'Store settings', subtitle: 'Profile, logo, takeaway fee, payout account', href: '/settings' },
    ],
  },
  {
    label: 'Money and feedback',
    links: [
      { title: 'Payouts', subtitle: 'Withdraw and see settlements', href: '/settlements' },
      { title: 'Reviews', subtitle: 'What customers say', href: '/reviews' },
      { title: 'Notifications', subtitle: 'Order and payout alerts', href: '/notifications' },
    ],
  },
];

export default function More() {
  const router = useRouter();
  const { logout, user } = useAuth();
  const prompt = usePrompt();
  const { mode, setMode } = useTheme();
  const { profile } = useProfile();
  const { role } = useVendorRole();

  return (
    <Screen>
      {GROUPS.map((g) => (
        <Section key={g.label} title={g.label}>
          <ListCard>
            {g.links.map((l) => (
              <Row key={l.title} title={l.title} subtitle={l.subtitle} onPress={() => router.push(l.href)} />
            ))}
          </ListCard>
        </Section>
      ))}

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
        <Card>
          <KV label="Store" value={profile?.displayName ?? '—'} />
          <KV label="Status" value={titleize(profile?.status)} />
          <KV label="Email" value={user?.email ?? '—'} />
          <KV label="Role" value={titleize(role)} />
          <KV label="App version" value={Constants.expoConfig?.version ?? '—'} />
        </Card>
        <View style={{ height: 8 }} />
        <Button
          title="Sign out"
          variant="secondary"
          onPress={() =>
            prompt({
              title: 'Sign out?',
              message: 'You will need your email and password to sign back in.',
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
