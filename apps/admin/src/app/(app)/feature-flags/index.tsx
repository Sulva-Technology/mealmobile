import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react-native';
import { formatDateTime, titleize } from '@mealdirect/core';
import type { FeatureFlag, FeatureFlagMode, FeatureTester, FeatureTesterSubjectType } from '@mealdirect/core/admin';
import {
  Badge, Button, Card, Empty, ErrorView, Loading, Muted, Row, Screen, SearchField, Section, Segmented, Sheet, TextField,
  fonts, font, radius, space, useAction, useDebounced, usePrompt, useTheme,
} from '@mealdirect/ui';
import { useAdminApi } from '@/lib/admin';

const MODES: { mode: FeatureFlagMode; label: string; hint: string }[] = [
  { mode: 'off', label: 'Off', hint: 'Nobody' },
  { mode: 'test', label: 'Test', hint: 'Testers' },
  { mode: 'on', label: 'On', hint: 'Everyone' },
];

function TesterRow({ t, onRemove }: { t: FeatureTester; onRemove: () => void }) {
  const api = useAdminApi();
  const isVendor = t.subjectType === 'vendor';
  const q = useQuery({
    queryKey: [isVendor ? 'vendor' : 'user', t.subjectId, 'tester-name'],
    queryFn: async () => {
      if (isVendor) {
        const { data: v } = await api.getVendor(t.subjectId);
        return { name: v.displayName, detail: v.email ?? v.slug };
      }
      const { data: u } = await api.getUser(t.subjectId);
      return { name: u.displayName, detail: u.email ?? u.phoneNumber };
    },
  });
  return (
    <Row
      title={q.isLoading ? 'Loading…' : q.data?.name ?? 'Unknown'}
      subtitle={q.data?.detail ?? t.subjectId}
      meta={`${titleize(t.subjectType)} · added ${formatDateTime(t.createdAt)}${t.note ? ` · ${t.note}` : ''}`}
      badge={<Button small variant="secondary" title="Remove" onPress={onRemove} />}
    />
  );
}

export default function FeatureFlags() {
  const api = useAdminApi();
  const prompt = usePrompt();
  const { c } = useTheme();
  const flags = useQuery({ queryKey: ['feature-flags'], queryFn: () => api.getFeatureFlags() });
  const testers = useQuery({ queryKey: ['feature-testers'], queryFn: () => api.getFeatureTesters() });
  const [adding, setAdding] = useState(false);
  const setMode = useAction(({ key, mode }: { key: string; mode: FeatureFlagMode }) => api.setFeatureFlagMode(key, mode), {
    invalidate: [['feature-flags']],
    success: 'Flag updated.',
  });
  const remove = useAction((t: FeatureTester) => api.removeFeatureTester(t.id), { invalidate: [['feature-testers']], success: 'Tester removed.' });

  const choose = (flag: FeatureFlag, mode: FeatureFlagMode) => {
    if (mode === flag.mode) return;
    if (mode === 'on') {
      prompt({
        title: 'Turn on for everyone?',
        message: `${flag.key} will be live for every user and vendor, not just testers. You can switch it back any time.`,
        noInput: true,
        confirmLabel: 'Turn on',
        onConfirm: () => setMode.run({ key: flag.key, mode: 'on' }),
      });
      return;
    }
    setMode.run({ key: flag.key, mode });
  };

  return (
    <>
      <Stack.Screen options={{ title: 'Feature flags' }} />
      <Screen refreshing={flags.isRefetching} onRefresh={() => { void flags.refetch(); void testers.refetch(); }}>
        <Muted style={{ marginBottom: space.md }}>Off → Test (testers only) → On (everyone). Every change is audited.</Muted>
        <Section title="Flags">
          {flags.isLoading ? (
            <Loading />
          ) : flags.isError ? (
            <ErrorView error={flags.error} onRetry={() => void flags.refetch()} />
          ) : !flags.data?.data.length ? (
            <Empty text="No feature flags defined." />
          ) : (
            flags.data.data.map((flag) => (
              <Card key={flag.key}>
                <Text style={{ fontFamily: 'monospace', fontSize: font.sm, color: c.ink, fontWeight: '600' }}>{flag.key}</Text>
                {flag.description ? <Muted style={{ marginTop: 2 }}>{flag.description}</Muted> : null}
                <Muted style={{ marginTop: 4, fontSize: font.xs }}>Updated {formatDateTime(flag.updatedAt)}</Muted>
                <View style={{ flexDirection: 'row', backgroundColor: c.surfaceAlt, borderRadius: radius.md, padding: 3, marginTop: space.md }}>
                  {MODES.map(({ mode, label, hint }) => {
                    const active = flag.mode === mode;
                    const bg = active ? (mode === 'on' ? c.primary : mode === 'test' ? c.tones.warning.bg : c.surface) : 'transparent';
                    const fg = active && mode === 'on' ? c.white : active ? c.ink : c.muted;
                    return (
                      <Pressable key={mode} disabled={setMode.isPending} onPress={() => choose(flag, mode)} style={{ flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: radius.sm, backgroundColor: bg }}>
                        <Text style={{ fontFamily: fonts.semibold, fontSize: font.sm, color: fg }}>{label}</Text>
                        <Text style={{ fontFamily: fonts.regular, fontSize: 10, color: fg, opacity: 0.8 }}>{hint}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </Card>
            ))
          )}
        </Section>

        <Section title="Testers">
          <Muted style={{ marginBottom: space.sm }}>Get every flag in Test mode. Add a vendor to cover all of that vendor's staff.</Muted>
          <Button title="Add tester" icon={<Plus color={c.white} size={18} />} onPress={() => setAdding(true)} style={{ marginBottom: space.md }} />
          {testers.isLoading ? (
            <Loading />
          ) : !testers.data?.data.length ? (
            <Empty text="No testers yet. Flags in Test mode reach nobody until you add one." />
          ) : (
            <View style={{ borderRadius: radius.xl, overflow: 'hidden', borderWidth: 1, borderColor: c.border }}>
              {testers.data.data.map((t) => (
                <TesterRow
                  key={t.id}
                  t={t}
                  onRemove={() =>
                    prompt({
                      title: 'Remove tester?',
                      message: `This ${t.subjectType} loses access to every flag in Test mode.`,
                      noInput: true,
                      danger: true,
                      confirmLabel: 'Remove',
                      onConfirm: () => remove.run(t),
                    })
                  }
                />
              ))}
            </View>
          )}
        </Section>
      </Screen>
      <AddTester open={adding} onClose={() => setAdding(false)} />
    </>
  );
}

type Candidate = { id: string; name: string; detail: string | null };

function AddTester({ open, onClose }: { open: boolean; onClose: () => void }) {
  const api = useAdminApi();
  const { c } = useTheme();
  const [type, setType] = useState<FeatureTesterSubjectType>('vendor');
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState<Candidate | null>(null);
  const [note, setNote] = useState('');
  const debounced = useDebounced(search.trim());
  const close = () => {
    setSearch('');
    setPicked(null);
    setNote('');
    setType('vendor');
    onClose();
  };
  const candidates = useQuery({
    queryKey: ['feature-tester-candidates', type, debounced],
    enabled: open && !picked,
    queryFn: async (): Promise<Candidate[]> => {
      if (type === 'vendor') {
        const r = await api.getVendors({ search: debounced || undefined, limit: 20 });
        return r.data.map((v) => ({ id: v.id, name: v.displayName, detail: v.email ?? v.slug }));
      }
      const r = await api.getUsers({ search: debounced || undefined, limit: 20 });
      return r.data.map((u) => ({ id: u.id, name: u.displayName, detail: u.email ?? u.phoneNumber }));
    },
  });
  const add = useAction(() => api.addFeatureTester({ subjectType: type, subjectId: picked!.id, ...(note.trim() ? { note: note.trim() } : {}) }), {
    invalidate: [['feature-testers']],
    success: 'Tester added.',
    onSuccess: close,
  });
  return (
    <Sheet
      visible={open}
      onClose={close}
      title="Add tester"
      footer={
        <>
          <Button title="Cancel" variant="secondary" onPress={close} style={{ flex: 1 }} />
          <Button title="Add tester" disabled={!picked} loading={add.isPending} onPress={() => add.run()} style={{ flex: 1 }} />
        </>
      }
    >
      <Segmented<FeatureTesterSubjectType>
        value={type}
        onChange={(v) => {
          setType(v);
          setPicked(null);
        }}
        options={[
          { value: 'vendor', label: 'Vendor (whole team)' },
          { value: 'user', label: 'User (one person)' },
        ]}
      />
      {picked ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md, backgroundColor: c.surfaceAlt, marginBottom: space.md }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: fonts.semibold, color: c.ink }}>{picked.name}</Text>
            <Muted>{picked.detail ?? picked.id}</Muted>
          </View>
          <Button small variant="secondary" title="Change" onPress={() => setPicked(null)} />
        </View>
      ) : (
        <View style={{ marginBottom: space.md }}>
          <SearchField value={search} onChangeText={setSearch} placeholder={type === 'vendor' ? 'Search vendor name…' : 'Search name or email…'} />
          {candidates.isLoading ? <Muted>Searching…</Muted> : null}
          {candidates.data?.length === 0 ? <Muted>No matches.</Muted> : null}
          {candidates.data?.map((x) => (
            <Pressable key={x.id} onPress={() => setPicked(x)} style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: c.border }}>
              <Text style={{ fontFamily: fonts.semibold, color: c.ink }}>{x.name}</Text>
              <Muted>{x.detail ?? x.id}</Muted>
            </Pressable>
          ))}
        </View>
      )}
      <TextField label="Note (optional)" value={note} onChangeText={setNote} maxLength={500} placeholder="Why they're testing" />
      <Badge label={type === 'vendor' ? 'Covers all vendor staff' : 'Single person'} tone="info" />
    </Sheet>
  );
}
