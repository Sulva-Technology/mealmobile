import { useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { qk, soupApi } from '@mealdirect/core/vendor';
import { Badge, Button, Card, Empty, ErrorView, ListCard, Loading, Muted, Row, Screen, Section, TextField, Toggle, space, useAction, usePrompt } from '@mealdirect/ui';
import { Title } from '@/components/common';
import { LOCK_HINT, useProfile } from '@/lib/vendor';

export default function Soups() {
  const prompt = usePrompt();
  const { isApproved } = useProfile();
  const [name, setName] = useState('');
  const q = useQuery({ queryKey: qk.soupOptions(), queryFn: soupApi.list });
  const inv = [qk.soupOptions()];
  const add = useAction((n: string) => soupApi.create({ name: n, displayOrder: (q.data?.length ?? 0) + 1 }), {
    invalidate: inv,
    success: 'Soup added.',
    onSuccess: () => setName(''),
  });
  const rename = useAction(({ id, n }: { id: string; n: string }) => soupApi.update(id, { name: n }), { invalidate: inv, success: 'Renamed.' });
  const toggle = useAction(({ id, active }: { id: string; active: boolean }) => soupApi.update(id, { active }), { invalidate: inv });
  const rows = [...(q.data ?? [])].sort((a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name));

  return (
    <>
      <Title title="Soup options" />
      <Screen refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
        <Muted>Dishes marked “Needs a soup” let customers pick one of the active soups below.</Muted>
        {!isApproved ? <Muted style={{ marginTop: space.sm }}>{LOCK_HINT}</Muted> : null}
        <Section title="Add a soup">
          <Card>
            <TextField value={name} onChangeText={setName} placeholder="e.g. Egusi" />
            <View style={{ height: space.sm }} />
            <Button title="Add soup" disabled={!name.trim() || !isApproved} loading={add.isPending} onPress={() => add.run(name.trim())} />
          </Card>
        </Section>
        <Section title={`Your soups (${rows.length})`}>
          {q.isLoading ? (
            <Loading />
          ) : q.isError ? (
            <ErrorView error={q.error} onRetry={() => void q.refetch()} />
          ) : rows.length === 0 ? (
            <Empty text="No soups yet." />
          ) : (
            <ListCard>
              {rows.map((s) => (
                <Row
                  key={s.id}
                  title={s.name}
                  subtitle="Tap to rename"
                  badge={
                    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                      <Badge label={s.active ? 'Active' : 'Off'} tone={s.active ? 'success' : 'neutral'} />
                      <Toggle value={s.active} disabled={!isApproved || toggle.isPending} onChange={(v) => toggle.run({ id: s.id, active: v })} />
                    </View>
                  }
                  onPress={() =>
                    isApproved &&
                    prompt({
                      title: 'Rename soup',
                      initialValue: s.name,
                      required: true,
                      confirmLabel: 'Save',
                      onConfirm: (n) => n !== s.name && rename.run({ id: s.id, n }),
                    })
                  }
                />
              ))}
            </ListCard>
          )}
        </Section>
      </Screen>
    </>
  );
}
