import { Image, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import Constants from 'expo-constants';
import { formatKobo } from '@mealdirect/core';
import { Button, Card, ListCard, Row, Screen, Section, Segmented, fonts, radius, space, useAuth, usePrompt, useTheme, type ThemeMode } from '@mealdirect/ui';
import { useCampuses, useLocations, useMe, useWallet } from '@/lib/customer';

export default function Account() {
  const { c, mode, setMode } = useTheme();
  const router = useRouter();
  const prompt = usePrompt();
  const { logout } = useAuth();
  const { profile, campusId } = useMe();
  const campuses = useCampuses();
  const locations = useLocations(campusId);
  const wallet = useWallet();
  const campus = campuses.data?.find((x) => x.id === campusId);
  const loc = locations.data?.find((l) => l.id === profile?.defaultLocationId);

  const links: { title: string; subtitle: string; href: Href }[] = [
    { title: 'Wallet', subtitle: wallet.data ? `Balance ${formatKobo(wallet.data.balanceKobo)}` : 'Balance, top-ups and history', href: '/wallet' },
    { title: 'Profile & delivery spot', subtitle: 'Name, phone, photo and default drop-off', href: '/profile' },
    { title: 'Invite friends', subtitle: 'Your referral code', href: '/referrals' },
    { title: 'Order on WhatsApp', subtitle: 'Link your WhatsApp number', href: '/whatsapp' },
    { title: 'Notifications', subtitle: 'Order and payment alerts', href: '/notifications' },
    { title: 'Notification settings', subtitle: 'What you get told about', href: '/settings' },
  ];

  const name = profile?.displayName || [profile?.firstName, profile?.lastName].filter(Boolean).join(' ') || 'Meal Direct customer';
  return (
    <Screen>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          {profile?.avatarUrl ? (
            <Image source={{ uri: profile.avatarUrl }} style={{ width: 56, height: 56, borderRadius: radius.pill }} />
          ) : (
            <View style={{ width: 56, height: 56, borderRadius: radius.pill, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontFamily: fonts.display, fontSize: 22, color: c.primaryText }}>{name.slice(0, 1).toUpperCase()}</Text>
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: fonts.semibold, fontSize: 16, color: c.ink }}>{name}</Text>
            <Text style={{ color: c.muted, fontFamily: fonts.regular }}>{profile?.email}</Text>
            <Text style={{ color: c.muted, fontFamily: fonts.regular, fontSize: 12 }} numberOfLines={1}>
              {[campus?.name, loc?.name].filter(Boolean).join(' · ')}
            </Text>
          </View>
        </View>
      </Card>
      <Section title="Menu">
        <ListCard>
          {links.map((l) => (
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
            prompt({ title: 'Sign out?', message: 'Your cart on this phone will be cleared.', noInput: true, confirmLabel: 'Sign out', danger: true, onConfirm: () => void logout() })
          }
        />
      </Section>
    </Screen>
  );
}
