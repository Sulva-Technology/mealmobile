import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { formatKobo, koboToNaira, nairaToKobo } from '@mealdirect/core';
import { DEFAULT_DELIVERY_FEE_KOBO, MIN_DELIVERY_FEE_KOBO, ORDER_CAP_KOBO, RIDER_SHARE_KOBO, type Zone } from '@mealdirect/core/admin';
import { Button, Empty, ListCard, Loading, Muted, Row, Section, Sheet, TextField, space, useAction } from '@mealdirect/ui';
import { useAdminApi } from '@/lib/admin';
import { ToggleRow } from '@/components/ToggleRow';

type Form = { name: string; code: string; active: boolean; displayOrder: string; fee: string };
const empty: Form = { name: '', code: '', active: true, displayOrder: '1', fee: String(koboToNaira(DEFAULT_DELIVERY_FEE_KOBO)) };

export function ZonesPanel({ campusId, canEdit }: { campusId: string; canEdit: boolean }) {
  const api = useAdminApi();
  const key = ['zones', campusId];
  const q = useQuery({ queryKey: key, queryFn: () => api.getZones(campusId, { limit: 100 }) });
  const [editing, setEditing] = useState<Zone | null>(null);
  const [creating, setCreating] = useState(false);
  const [f, setF] = useState<Form>(empty);
  const close = () => {
    setEditing(null);
    setCreating(false);
    setF(empty);
  };
  const feeKobo = nairaToKobo(f.fee);
  const feeValid = Number.isFinite(feeKobo) && feeKobo >= MIN_DELIVERY_FEE_KOBO && feeKobo <= ORDER_CAP_KOBO;
  const body = { name: f.name, code: f.code, active: f.active, displayOrder: Number(f.displayOrder) || 1, deliveryFeeKobo: feeKobo };
  const save = useAction(() => (editing ? api.updateZone(editing.id, body) : api.createZone(campusId, body)), {
    invalidate: [key, ['locations', campusId]],
    success: 'Zone saved.',
    onSuccess: close,
  });

  return (
    <Section title="Zones" right={canEdit ? <Button small title="+ Add zone" onPress={() => { setF(empty); setCreating(true); }} /> : undefined}>
      {q.isLoading ? (
        <Loading />
      ) : !q.data?.data.length ? (
        <Empty text="No zones yet." />
      ) : (
        <ListCard>
          {q.data.data.map((z) => (
            <Row
              key={z.id}
              title={z.name}
              subtitle={`Code ${z.code} · order ${z.displayOrder}`}
              right={formatKobo(z.deliveryFeeKobo)}
              status={z.active ? 'active' : 'inactive'}
              onPress={
                canEdit
                  ? () => {
                      setF({ name: z.name, code: z.code, active: z.active, displayOrder: String(z.displayOrder), fee: String(koboToNaira(z.deliveryFeeKobo)) });
                      setEditing(z);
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
        title={editing ? 'Edit zone' : 'Add zone'}
        footer={
          <>
            <Button title="Cancel" variant="secondary" onPress={close} style={{ flex: 1 }} />
            <Button title="Save" disabled={!f.name || !f.code || !feeValid} loading={save.isPending} onPress={() => save.run()} style={{ flex: 1 }} />
          </>
        }
      >
        <TextField label="Name" value={f.name} onChangeText={(v) => setF({ ...f, name: v })} />
        <TextField label="Code" value={f.code} onChangeText={(v) => setF({ ...f, code: v })} />
        <TextField label="Delivery fee (₦)" value={f.fee} keyboardType="numeric" onChangeText={(v) => setF({ ...f, fee: v })} error={feeValid ? undefined : `Must be between ${formatKobo(MIN_DELIVERY_FEE_KOBO)} and ${formatKobo(ORDER_CAP_KOBO)}.`} />
        {feeValid ? <Muted style={{ marginTop: -6, marginBottom: space.md }}>Rider nets {formatKobo(RIDER_SHARE_KOBO)}; platform nets {formatKobo(feeKobo - RIDER_SHARE_KOBO)}.</Muted> : null}
        <TextField label="Display order" value={f.displayOrder} keyboardType="number-pad" onChangeText={(v) => setF({ ...f, displayOrder: v })} />
        <ToggleRow label="Active" value={f.active} onChange={(v) => setF({ ...f, active: v })} />
      </Sheet>
    </Section>
  );
}
