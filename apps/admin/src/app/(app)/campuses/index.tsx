import { useState } from 'react';
import { View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react-native';
import { formatDate } from '@mealdirect/core';
import { Button, Empty, ErrorView, ListCard, Loading, Muted, Row, Screen, Sheet, TextField, space, useAction, useTheme } from '@mealdirect/ui';
import { useAdmin, useAdminApi } from '@/lib/admin';

const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const EMPTY = { name: '', slug: '', timezone: 'Africa/Lagos', currency: 'NGN', countryCode: 'NG' };

export default function Campuses() {
  const api = useAdminApi();
  const router = useRouter();
  const { c } = useTheme();
  const { isSuperAdmin } = useAdmin();
  const q = useQuery({ queryKey: ['campuses'], queryFn: () => api.getCampuses({ limit: 100 }) });
  const [open, setOpen] = useState(false);
  const [f, setF] = useState(EMPTY);
  const [slugDirty, setSlugDirty] = useState(false);
  const create = useAction(() => api.createCampus({ ...f, active: true }), {
    invalidate: [['campuses']],
    success: 'Campus created.',
    onSuccess: () => {
      setOpen(false);
      setF(EMPTY);
      setSlugDirty(false);
    },
  });
  const validSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(f.slug);
  const valid = f.name.length >= 2 && validSlug && !!f.timezone && !!f.currency && !!f.countryCode;

  return (
    <>
      <Stack.Screen options={{ title: 'Campuses' }} />
      <Screen refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
        <Muted style={{ marginBottom: space.md }}>Onboard universities and manage zones, dispatch locations and delivery times.</Muted>
        {isSuperAdmin ? <Button title="Add campus" icon={<Plus color={c.white} size={18} />} onPress={() => setOpen(true)} style={{ marginBottom: space.lg }} /> : null}
        {q.isLoading ? (
          <Loading />
        ) : q.isError ? (
          <ErrorView error={q.error} onRetry={() => void q.refetch()} />
        ) : !q.data?.data.length ? (
          <Empty text="No campuses yet." />
        ) : (
          <ListCard>
            {q.data.data.map((x) => (
              <Row
                key={x.id}
                title={x.name}
                subtitle={`/${x.slug ?? ''} · ${x.timezone ?? '—'} · ${x.currency ?? '—'}`}
                meta={x.createdAt ? `Created ${formatDate(x.createdAt)}` : undefined}
                status={x.active ? 'active' : 'inactive'}
                onPress={() => router.push(`/campuses/${x.id}`)}
              />
            ))}
          </ListCard>
        )}
      </Screen>
      <Sheet
        visible={open}
        onClose={() => setOpen(false)}
        title="Onboard university"
        footer={
          <>
            <Button title="Cancel" variant="secondary" onPress={() => setOpen(false)} style={{ flex: 1 }} />
            <Button title="Create" disabled={!valid} loading={create.isPending} onPress={() => create.run()} style={{ flex: 1 }} />
          </>
        }
      >
        <TextField label="Name" value={f.name} onChangeText={(v) => setF((s) => ({ ...s, name: v, slug: slugDirty ? s.slug : slugify(v) }))} />
        <TextField
          label="Slug"
          value={f.slug}
          autoCapitalize="none"
          error={f.slug && !validSlug ? 'Lowercase letters, numbers and single hyphens.' : undefined}
          onChangeText={(v) => {
            setSlugDirty(true);
            setF((s) => ({ ...s, slug: v }));
          }}
        />
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <View style={{ flex: 1 }}>
            <TextField label="Timezone" value={f.timezone} onChangeText={(v) => setF((s) => ({ ...s, timezone: v }))} autoCapitalize="none" />
          </View>
          <View style={{ flex: 1 }}>
            <TextField label="Currency" value={f.currency} onChangeText={(v) => setF((s) => ({ ...s, currency: v }))} autoCapitalize="characters" />
          </View>
        </View>
        <TextField label="Country code" value={f.countryCode} onChangeText={(v) => setF((s) => ({ ...s, countryCode: v }))} autoCapitalize="characters" />
      </Sheet>
    </>
  );
}
