import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import Constants from 'expo-constants';
import {
  Activity, Banknote, Bell, Bike, Boxes, ChevronRight, CreditCard, Send, Store, Undo2, Users, type LucideIcon,
} from 'lucide-react-native';
import { titleize } from '@mealdirect/core';
import { NAV_GROUPS } from '@mealdirect/core/admin';
import { Button, Card, KV, Screen, Section, colors, font, space, useAuth, usePrompt } from '@mealdirect/ui';
import { useAdmin } from '@/lib/admin';

/** Web admin sections that exist in this app version, with their icons. */
const MOBILE_SECTIONS: Record<string, LucideIcon> = {
  '/batches': Boxes,
  '/vendors': Store,
  '/riders': Bike,
  '/users': Users,
  '/payments': CreditCard,
  '/refunds': Undo2,
  '/settlements': Banknote,
  '/payouts': Send,
  '/health': Activity,
  '/notifications': Bell,
};

export default function More() {
  const router = useRouter();
  const { session, hasAnyRole, campusName } = useAdmin();
  const { logout, user } = useAuth();
  const prompt = usePrompt();

  const groups = NAV_GROUPS.map((g) => ({
    label: g.label,
    items: g.items.filter((i) => MOBILE_SECTIONS[i.href] && hasAnyRole(i.roles)),
  })).filter((g) => g.items.length > 0);

  return (
    <Screen>
      {groups.map((g) => (
        <Section key={g.label} title={g.label}>
          <Card style={{ padding: 0, overflow: 'hidden' }}>
            {g.items.map((item, idx) => {
              const Icon = MOBILE_SECTIONS[item.href];
              return (
                <Pressable
                  key={item.href}
                  onPress={() => router.push(item.href as Href)}
                  style={({ pressed }) => [s.item, idx > 0 && s.divider, pressed && { backgroundColor: colors.canvas }]}
                >
                  <Icon color={colors.primary} size={20} />
                  <Text style={s.itemText}>{item.name}</Text>
                  <ChevronRight color={colors.muted} size={18} />
                </Pressable>
              );
            })}
          </Card>
        </Section>
      ))}

      <Section title="Account">
        <Card>
          <KV label="Email" value={session?.email ?? user?.email ?? '—'} />
          <KV label="Role" value={titleize(session?.role)} />
          {session?.campusId ? <KV label="Campus" value={campusName(session.campusId)} /> : null}
          <KV label="App version" value={Constants.expoConfig?.version ?? '—'} />
        </Card>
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
      <View style={{ height: space.xl }} />
    </Screen>
  );
}

const s = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: 14, backgroundColor: colors.surface },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  itemText: { flex: 1, fontSize: font.md, color: colors.ink, fontWeight: '600' },
});
