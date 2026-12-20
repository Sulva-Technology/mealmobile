import { useMemo, useState } from 'react';
import { View } from 'react-native';
import Constants from 'expo-constants';
import { titleize } from '@mealdirect/core';
import {
  Button, Card, Empty, KV, ListCard, Screen, SearchField, Section, Segmented, space, useAuth, usePrompt, useTheme, type ThemeMode,
} from '@mealdirect/ui';
import { useAdmin } from '@/lib/admin';
import { APP_PAGES, searchPages } from '@/lib/routes';
import { PageLink } from '@/components/PageLinks';

/** Every admin page grouped like the web sidebar, with search at the top. */
export default function MenuScreen() {
  const { session, hasAnyRole, campusName } = useAdmin();
  const { logout, user } = useAuth();
  const prompt = usePrompt();
  const { mode, setMode } = useTheme();
  const [q, setQ] = useState('');

  const pages = useMemo(() => APP_PAGES.filter((p) => hasAnyRole(p.roles)), [hasAnyRole]);
  const groups = useMemo(() => {
    const map = new Map<string, typeof pages>();
    for (const p of pages) map.set(p.group, [...(map.get(p.group) ?? []), p]);
    return [...map.entries()];
  }, [pages]);
  const results = q.trim() ? searchPages(pages, q) : null;

  return (
    <Screen>
      <SearchField value={q} onChangeText={setQ} placeholder="Find a page… (e.g. wallets, slots)" />
      <View style={{ height: space.md }} />
      {results ? (
        results.length ? (
          <ListCard>
            {results.map((p, i) => (
              <PageLink key={String(p.route)} page={p} first={i === 0} />
            ))}
          </ListCard>
        ) : (
          <Empty text={`No page matches “${q}”.`} />
        )
      ) : (
        <>
          {groups.map(([label, items]) => (
            <Section key={label} title={label}>
              <ListCard>
                {items.map((p, i) => (
                  <PageLink key={String(p.route)} page={p} first={i === 0} />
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
        </>
      )}
    </Screen>
  );
}
