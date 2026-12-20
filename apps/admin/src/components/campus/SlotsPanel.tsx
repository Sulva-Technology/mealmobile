import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { formatClock } from '@mealdirect/core';
import type { DeliverySlot } from '@mealdirect/core/admin';
import { Button, Empty, ListCard, Loading, Row, Section, Sheet, TextField, TimeField, useAction } from '@mealdirect/ui';
import { useAdminApi } from '@/lib/admin';
import { ToggleRow } from '@/components/ToggleRow';

type Form = { name: string; time: string; cutoff: string; active: boolean; displayOrder: string };
const empty: Form = { name: '', time: '12:00', cutoff: '60', active: true, displayOrder: '1' };
const toApi = (t: string) => (t.length === 5 ? `${t}:00` : t);

export function SlotsPanel({ campusId, canEdit }: { campusId: string; canEdit: boolean }) {
  const api = useAdminApi();
  const key = ['delivery-slots', campusId];
  const q = useQuery({ queryKey: key, queryFn: () => api.getDeliverySlots(campusId, { limit: 100 }) });
  const [editing, setEditing] = useState<DeliverySlot | null>(null);
  const [creating, setCreating] = useState(false);
  const [f, setF] = useState<Form>(empty);
  const close = () => {
    setEditing(null);
    setCreating(false);
    setF(empty);
  };
  const save = useAction(
    () => {
      const body = { name: f.name, deliveryTime: toApi(f.time), cutoffMinutes: Number(f.cutoff) || 0, active: f.active, displayOrder: Number(f.displayOrder) || 1 };
      return editing ? api.updateDeliverySlot(editing.id, body) : api.createDeliverySlot(campusId, body);
    },
    { invalidate: [key], success: 'Delivery slot saved.', onSuccess: close },
  );
  return (
    <Section title="Delivery slots" right={canEdit ? <Button small title="+ Add slot" onPress={() => { setF(empty); setCreating(true); }} /> : undefined}>
      {q.isLoading ? (
        <Loading />
      ) : !q.data?.data.length ? (
        <Empty text="No delivery slots yet." />
      ) : (
        <ListCard>
          {q.data.data.map((s) => (
            <Row
              key={s.id}
              title={s.name}
              subtitle={`Delivers ${formatClock(s.deliveryTime)} · cutoff ${s.cutoffMinutes} min before`}
              meta={s.acceptingOrders == null ? undefined : s.acceptingOrders ? 'Accepting orders now' : 'Closed for today'}
              right={formatClock(s.deliveryTime)}
              status={s.active ? 'active' : 'inactive'}
              onPress={
                canEdit
                  ? () => {
                      setF({ name: s.name, time: formatClock(s.deliveryTime), cutoff: String(s.cutoffMinutes), active: s.active, displayOrder: String(s.displayOrder) });
                      setEditing(s);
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
        title={editing ? 'Edit delivery slot' : 'Add delivery slot'}
        footer={
          <>
            <Button title="Cancel" variant="secondary" onPress={close} style={{ flex: 1 }} />
            <Button title="Save" disabled={!f.name || !f.time} loading={save.isPending} onPress={() => save.run()} style={{ flex: 1 }} />
          </>
        }
      >
        <TextField label="Name" value={f.name} placeholder="e.g. Lunch" onChangeText={(v) => setF({ ...f, name: v })} />
        <TimeField label="Delivery time" value={f.time} onChange={(v) => setF({ ...f, time: v })} />
        <TextField label="Cutoff (minutes before)" value={f.cutoff} keyboardType="number-pad" onChangeText={(v) => setF({ ...f, cutoff: v })} />
        <TextField label="Display order" value={f.displayOrder} keyboardType="number-pad" onChangeText={(v) => setF({ ...f, displayOrder: v })} />
        <ToggleRow label="Active" value={f.active} onChange={(v) => setF({ ...f, active: v })} />
      </Sheet>
    </Section>
  );
}
