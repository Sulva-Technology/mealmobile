import { Stack } from 'expo-router';
import { Card, KV, Muted, Screen, Section } from '@mealdirect/ui';
import { useAdmin } from '@/lib/admin';

export default function SettingsScreen() {
  const { session, campusName } = useAdmin();
  return (
    <>
      <Stack.Screen options={{ title: 'Settings' }} />
      <Screen>
        <Section title="Your admin session">
          <Card>
            <KV label="Email" value={session?.email ?? '—'} />
            <KV label="User ID" value={session?.userId ?? '—'} mono />
            <KV label="Role" value={session?.role === 'super_admin' ? 'Super Admin' : String(session?.role ?? '—').replace(/_/g, ' ')} />
            <KV label="Campus scope" value={session?.campusId ? campusName(session.campusId) : 'All campuses (global)'} />
            <KV label="Scopes" value={session?.scopes.join(', ') || '—'} />
          </Card>
          <Muted>Profile editing is user-scoped and outside the admin contract. Notification preferences live on the Notifications page. Theme is under Menu → Appearance.</Muted>
        </Section>
      </Screen>
    </>
  );
}
