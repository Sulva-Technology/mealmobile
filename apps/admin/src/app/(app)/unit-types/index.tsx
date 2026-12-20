import { useState } from 'react';
import { View } from 'react-native';
import { Stack } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react-native';
import type { UnitType } from '@mealdirect/core/admin';
import {
  Badge, Button, Empty, ErrorView, Loading, Muted, Screen, Sheet, TextField, space, useAction, useTheme,
} from '@mealdirect/ui';
import { useAdminApi } from '@/lib/admin';
import { ItemCard } from '@/components/ItemCard';
import { ToggleRow } from '@/components/ToggleRow';

type Form = { code: string; displayName: string; countsTowardSpoonLimit: boolean; triggersTakeawayFee: boolean; maxQuantity: string };
const empty: Form = { code: '', displayName: '', countsTowardSpoonLimit: false, triggersTakeawayFee: false, maxQuantity: '' };

export default function UnitTypes() {
  const api = useAdminApi();
  const { c } = useTheme();
  const key = ['unit-types'];
  const q = useQuery({ queryKey: key, queryFn: () => api.getUnitTypes({ limit: 100 }) });
  const [editing, setEditing] = useState<UnitType | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<Form>(empty);
  const close = () => {
    setEditing(null);
    setCreating(false);
    setForm(empty);
  };
  const maxQ = (): number | null => {
    const t = form.maxQuantity.trim();
    return t === '' ? null : Math.max(1, Math.floor(Number(t)));
  };
  const save = useAction(
    () =>
      editing
        ? api.updateUnitType(editing.id, { displayName: form.displayName, countsTowardSpoonLimit: form.countsTowardSpoonLimit, triggersTakeawayFee: form.triggersTakeawayFee, maxQuantity: maxQ() })
        : api.createUnitType({ code: form.code, displayName: form.displayName, countsTowardSpoonLimit: form.countsTowardSpoonLimit, triggersTakeawayFee: form.triggersTakeawayFee, maxQuantity: maxQ() }),
    { invalidate: [key], success: 'Unit type saved.', onSuccess: close },
  );
  const toggleActive = useAction((u: UnitType) => api.updateUnitType(u.id, { active: !u.active }), { invalidate: [key], success: 'Unit type updated.' });

  return (
    <>
      <Stack.Screen options={{ title: 'Unit types' }} />
      <Screen padded={false} refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
        <View style={{ padding: space.lg }}>
          <Muted style={{ marginBottom: space.md }}>Global units shared by all vendors. Codes are permanent once created.</Muted>
          <Button
            title="Add unit type"
            icon={<Plus color={c.white} size={18} />}
            onPress={() => {
              setForm(empty);
              setCreating(true);
            }}
          />
        </View>
        {q.isLoading ? (
          <Loading />
        ) : q.isError ? (
          <ErrorView error={q.error} onRetry={() => void q.refetch()} />
        ) : !q.data?.data.length ? (
          <Empty text="No unit types yet." />
        ) : (
          q.data.data.map((u) => (
            <ItemCard
              key={u.id}
              title={u.displayName}
              subtitle={`Code: ${u.code}`}
              meta={`Spoon limit ${u.countsTowardSpoonLimit ? 'yes' : 'no'} · Takeaway fee ${u.triggersTakeawayFee ? 'yes' : 'no'} · Max ${u.maxQuantity ?? '∞'}`}
              badges={<Badge status={u.active ? 'active' : 'inactive'} />}
              actions={
                <>
                  <Button small variant={u.active ? 'secondary' : 'primary'} title={u.active ? 'Deactivate' : 'Activate'} onPress={() => toggleActive.run(u)} />
                  <Button
                    small
                    variant="secondary"
                    title="Edit"
                    onPress={() => {
                      setForm({ code: u.code, displayName: u.displayName, countsTowardSpoonLimit: u.countsTowardSpoonLimit, triggersTakeawayFee: u.triggersTakeawayFee, maxQuantity: u.maxQuantity == null ? '' : String(u.maxQuantity) });
                      setEditing(u);
                    }}
                  />
                </>
              }
            />
          ))
        )}
      </Screen>
      <Sheet
        visible={creating || !!editing}
        onClose={close}
        title={editing ? 'Edit unit type' : 'Add unit type'}
        footer={
          <>
            <Button title="Cancel" variant="secondary" onPress={close} style={{ flex: 1 }} />
            <Button title="Save" disabled={!form.displayName || (!editing && !form.code)} loading={save.isPending} onPress={() => save.run()} style={{ flex: 1 }} />
          </>
        }
      >
        {editing ? (
          <Muted style={{ marginBottom: space.md }}>Code {editing.code} is permanent and cannot be changed.</Muted>
        ) : (
          <TextField label="Code" value={form.code} onChangeText={(v) => setForm({ ...form, code: v })} autoCapitalize="none" placeholder="e.g. spoon, plate, wrap" />
        )}
        <TextField label="Display name" value={form.displayName} onChangeText={(v) => setForm({ ...form, displayName: v })} />
        <ToggleRow label="Counts toward the three-spoon takeaway cap (swallows)" value={form.countsTowardSpoonLimit} onChange={(v) => setForm({ ...form, countsTowardSpoonLimit: v })} />
        <ToggleRow label="Pulls the takeaway/service fee" value={form.triggersTakeawayFee} onChange={(v) => setForm({ ...form, triggersTakeawayFee: v })} />
        <TextField label="Max quantity per line" keyboardType="number-pad" value={form.maxQuantity} onChangeText={(v) => setForm({ ...form, maxQuantity: v })} placeholder="Blank = unlimited" />
      </Sheet>
    </>
  );
}
