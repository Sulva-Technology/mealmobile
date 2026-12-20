import { useState } from 'react';
import { Stack, useRouter } from 'expo-router';
import { Button, ButtonRow, Card, Muted, Screen, SelectField, TextField, space, useAction } from '@mealdirect/ui';
import { useAdmin, useAdminApi } from '@/lib/admin';

const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

export default function VendorNew() {
  const api = useAdminApi();
  const router = useRouter();
  const { campuses, isSuperAdmin, session } = useAdmin();
  const [campusId, setCampusId] = useState(isSuperAdmin ? '' : session?.campusId ?? '');
  const [legalName, setLegalName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugDirty, setSlugDirty] = useState(false);

  const create = useAction(() => api.createVendor({ campusId, legalName: legalName.trim(), displayName: displayName.trim(), slug }), {
    invalidate: [['vendors']],
    success: 'Vendor created.',
    onSuccess: (res) => router.replace(`/vendors/${(res as { data: { id: string } }).data.id}`),
  });

  const validSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
  const valid = !!campusId && legalName.trim().length >= 2 && displayName.trim().length >= 2 && validSlug;

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Onboard vendor' }} />
      <Card style={{ gap: space.md }}>
        {isSuperAdmin ? (
          <SelectField
            label="Campus"
            value={campusId}
            options={campuses.map((c) => ({ value: c.id, label: c.name }))}
            onChange={setCampusId}
            allLabel="Select campus"
          />
        ) : null}
        <TextField label="Legal name" value={legalName} maxLength={160} onChangeText={setLegalName} />
        <TextField
          label="Display name"
          value={displayName}
          maxLength={120}
          onChangeText={(v) => {
            setDisplayName(v);
            if (!slugDirty) setSlug(slugify(v));
          }}
        />
        <TextField
          label="Slug"
          value={slug}
          autoCapitalize="none"
          autoCorrect={false}
          error={slug && !validSlug ? 'Lowercase letters, numbers and single hyphens only.' : undefined}
          onChangeText={(v) => {
            setSlugDirty(true);
            setSlug(v);
          }}
        />
        <Muted>The slug is used in links. After creating, invite the owner from the vendor page.</Muted>
        <ButtonRow>
          <Button title="Cancel" variant="ghost" onPress={() => router.back()} />
          <Button title="Create vendor" loading={create.isPending} disabled={!valid} onPress={() => create.run()} />
        </ButtonRow>
      </Card>
    </Screen>
  );
}
