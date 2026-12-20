import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { titleize } from '@mealdirect/core';
import { LOCATION_TYPES, type CampusLocation, type LocationType } from '@mealdirect/core/admin';
import { Button, ButtonRow, Empty, ListCard, Loading, Muted, Row, Section, SelectField, Sheet, TextField, space, useAction, usePrompt } from '@mealdirect/ui';
import { View } from 'react-native';
import { useAdminApi } from '@/lib/admin';
import { ToggleRow } from '@/components/ToggleRow';

type Form = { zoneId: string; name: string; slug: string; type: LocationType; deliveryInstructions: string; active: boolean; displayOrder: string };
const empty: Form = { zoneId: '', name: '', slug: '', type: 'department', deliveryInstructions: '', active: true, displayOrder: '1' };
const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

export function LocationsPanel({ campusId, canEdit }: { campusId: string; canEdit: boolean }) {
  const api = useAdminApi();
  const prompt = usePrompt();
  const key = ['locations', campusId];
  const q = useQuery({ queryKey: key, queryFn: () => api.getLocations(campusId, { limit: 100 }) });
  const zonesQ = useQuery({ queryKey: ['zones', campusId], queryFn: () => api.getZones(campusId, { limit: 100 }) });
  const zones = zonesQ.data?.data ?? [];
  const [editing, setEditing] = useState<CampusLocation | null>(null);
  const [creating, setCreating] = useState(false);
  const [f, setF] = useState<Form>(empty);
  const [slugDirty, setSlugDirty] = useState(false);
  const close = () => {
    setEditing(null);
    setCreating(false);
    setF(empty);
    setSlugDirty(false);
  };
  const save = useAction(
    () => {
      const body = { ...f, displayOrder: Number(f.displayOrder) || 1, deliveryInstructions: f.deliveryInstructions || undefined };
      return editing ? api.updateLocation(editing.id, body) : api.createLocation(campusId, body);
    },
    { invalidate: [key], success: 'Location saved.', onSuccess: close },
  );
  const remove = useAction((id: string) => api.deleteLocation(id), { invalidate: [key], success: 'Location deleted.', onSuccess: close });
  const validSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(f.slug);
  const valid = !!f.zoneId && !!f.name && validSlug;

  return (
    <Section
      title="Dispatch locations"
      right={canEdit ? <Button small title="+ Add" disabled={!zones.length} onPress={() => { setF({ ...empty, zoneId: zones[0]?.id ?? '' }); setCreating(true); }} /> : undefined}
    >
      {zones.length === 0 && !zonesQ.isLoading ? <Muted style={{ marginBottom: space.sm }}>Add a zone first. Locations belong to a zone.</Muted> : null}
      {q.isLoading ? (
        <Loading />
      ) : !q.data?.data.length ? (
        <Empty text="No locations yet." />
      ) : (
        <ListCard>
          {q.data.data.map((l) => (
            <Row
              key={l.id}
              title={l.name}
              subtitle={`${l.zoneName} · ${titleize(l.type)} · order ${l.displayOrder}`}
              meta={l.deliveryInstructions ?? undefined}
              status={l.active ? 'active' : 'inactive'}
              onPress={
                canEdit
                  ? () => {
                      setF({ zoneId: l.zoneId, name: l.name, slug: l.slug, type: l.type, deliveryInstructions: l.deliveryInstructions ?? '', active: l.active, displayOrder: String(l.displayOrder) });
                      setSlugDirty(true);
                      setEditing(l);
                    }
                  : undefined
              }
            />
          ))}
        </ListCard>
      )}
      <Sheet
        visible={creating || !!editing}
        onClose={close}
        title={editing ? 'Edit location' : 'Add location'}
        footer={
          <>
            <Button title="Cancel" variant="secondary" onPress={close} style={{ flex: 1 }} />
            <Button title="Save" disabled={!valid} loading={save.isPending} onPress={() => save.run()} style={{ flex: 1 }} />
          </>
        }
      >
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginBottom: space.md }}>
          <SelectField label="Zone" value={f.zoneId} options={zones.map((z) => ({ value: z.id, label: z.name }))} onChange={(v) => setF({ ...f, zoneId: v })} allLabel="Select zone" />
          <SelectField label="Type" value={f.type} options={LOCATION_TYPES} onChange={(v) => setF({ ...f, type: v as LocationType })} />
        </View>
        <TextField label="Name" value={f.name} onChangeText={(v) => setF((s) => ({ ...s, name: v, slug: slugDirty ? s.slug : slugify(v) }))} />
        <TextField
          label="Slug"
          value={f.slug}
          autoCapitalize="none"
          error={f.slug && !validSlug ? 'Lowercase, hyphens.' : undefined}
          onChangeText={(v) => {
            setSlugDirty(true);
            setF({ ...f, slug: v });
          }}
        />
        <TextField label="Display order" value={f.displayOrder} keyboardType="number-pad" onChangeText={(v) => setF({ ...f, displayOrder: v })} />
        <TextField label="Delivery instructions" value={f.deliveryInstructions} multiline onChangeText={(v) => setF({ ...f, deliveryInstructions: v })} style={{ minHeight: 70, textAlignVertical: 'top' }} />
        <ToggleRow label="Active" value={f.active} onChange={(v) => setF({ ...f, active: v })} />
        {editing ? (
          <ButtonRow>
            <Button
              title="Delete location"
              variant="danger"
              small
              onPress={() =>
                prompt({
                  title: 'Delete location?',
                  message: `Delete "${editing.name}"? If existing orders reference it, deactivate it instead.`,
                  noInput: true,
                  danger: true,
                  confirmLabel: 'Delete',
                  onConfirm: () => remove.run(editing.id),
                })
              }
            />
          </ButtonRow>
        ) : null}
      </Sheet>
    </Section>
  );
}
