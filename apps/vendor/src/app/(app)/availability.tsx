import { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { availabilityApi, campusesApi, qk, type AvailabilityEntry, type StoreAvailabilityState } from '@mealdirect/core/vendor';
import { Badge, Button, Card, ErrorView, Loading, Muted, Screen, Section, fonts, radius, space, useAction, usePrompt, useTheme } from '@mealdirect/ui';
import { Title } from '@/components/common';
import { SlotGrid, slotKey } from '@/components/SlotGrid';
import { LOCK_HINT, useProfile } from '@/lib/vendor';

type State = StoreAvailabilityState['state'];
const STATES: { value: State; label: string; hint: string }[] = [
  { value: 'open', label: 'Open', hint: 'Taking orders' },
  { value: 'paused', label: 'Paused', hint: 'Short break' },
  { value: 'sold_out_today', label: 'Sold out today', hint: 'Back tomorrow' },
  { value: 'closed', label: 'Closed', hint: 'Not taking orders' },
];

export default function Availability() {
  const { c } = useTheme();
  const prompt = usePrompt();
  const { profile, isApproved } = useProfile();
  const st = useQuery({ queryKey: [...qk.availability(), 'state'], queryFn: availabilityApi.getState });
  const setState = useAction((s: State) => availabilityApi.updateState({ state: s, acceptingOrders: s === 'open' }), {
    invalidate: [[...qk.availability(), 'state'], qk.profile()],
    success: 'Store status updated.',
  });
  const current = st.data?.state;

  return (
    <>
      <Title title="Availability" />
      <Screen refreshing={st.isRefetching} onRefresh={() => void st.refetch()}>
        {!isApproved ? <Muted style={{ marginBottom: space.md }}>{LOCK_HINT}</Muted> : null}
        <Section title="Right now">
          {st.isLoading ? (
            <Loading />
          ) : st.isError ? (
            <ErrorView error={st.error} onRetry={() => void st.refetch()} />
          ) : (
            <Card>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: space.md }}>
                <Text style={{ fontFamily: fonts.semibold, color: c.ink }}>Customers can order</Text>
                <Badge label={st.data?.acceptingOrders ? 'Yes' : 'No'} tone={st.data?.acceptingOrders ? 'success' : 'danger'} />
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
                {STATES.map((s) => {
                  const on = s.value === current;
                  return (
                    <Pressable
                      key={s.value}
                      disabled={!isApproved || setState.isPending || on}
                      onPress={() =>
                        s.value === 'open'
                          ? setState.run(s.value)
                          : prompt({
                              title: `${s.label}?`,
                              message: 'Customers will not be able to place new orders. Orders already paid still need to be prepared.',
                              noInput: true,
                              confirmLabel: s.label,
                              danger: true,
                              onConfirm: () => setState.run(s.value),
                            })
                      }
                      style={{
                        width: '48%',
                        padding: space.md,
                        borderRadius: radius.md,
                        borderWidth: 1.5,
                        borderColor: on ? c.primary : c.border,
                        backgroundColor: on ? c.primarySoft : c.surface,
                        opacity: !isApproved ? 0.55 : 1,
                      }}
                    >
                      <Text style={{ fontFamily: fonts.semibold, color: on ? c.primaryText : c.ink }}>{s.label}</Text>
                      <Muted>{s.hint}</Muted>
                    </Pressable>
                  );
                })}
              </View>
            </Card>
          )}
        </Section>
        {profile?.campusId ? <Weekly campusId={profile.campusId} locked={!isApproved} /> : null}
      </Screen>
    </>
  );
}

function Weekly({ campusId, locked }: { campusId: string; locked: boolean }) {
  const slots = useQuery({ queryKey: qk.deliverySlots(campusId), queryFn: () => campusesApi.deliverySlots(campusId) });
  const av = useQuery({ queryKey: qk.availability(), queryFn: availabilityApi.list });
  const [map, setMap] = useState<Map<string, AvailabilityEntry>>(new Map());
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    if (!av.data) return;
    const m = new Map<string, AvailabilityEntry>();
    for (const e of av.data) m.set(slotKey(e.deliverySlotId, e.dayOfWeek), e);
    setMap(m);
    setDirty(false);
  }, [av.data]);
  const active = useMemo(() => (slots.data ?? []).filter((s) => s.active).sort((a, b) => a.displayOrder - b.displayOrder), [slots.data]);
  const set = (s: string, d: number, v: boolean) => {
    setMap((prev) => {
      const next = new Map(prev);
      const k = slotKey(s, d);
      const ex = next.get(k);
      next.set(k, ex ? { ...ex, available: v } : { deliverySlotId: s, dayOfWeek: d, available: v });
      return next;
    });
    setDirty(true);
  };
  const save = useAction(() => availabilityApi.replace([...map.values()]), { invalidate: [qk.availability()], success: 'Weekly hours saved.' });

  return (
    <Section title="Weekly delivery slots">
      <Card>
        <Muted style={{ marginBottom: space.md }}>Switch on the slots you cook for on each day. Dishes also need their own schedule.</Muted>
        {slots.isLoading || av.isLoading ? (
          <Loading />
        ) : slots.isError || av.isError ? (
          <ErrorView error={slots.error ?? av.error} onRetry={() => { void slots.refetch(); void av.refetch(); }} />
        ) : (
          <SlotGrid
            slots={active}
            disabled={locked}
            isOn={(s, d) => map.get(slotKey(s, d))?.available ?? false}
            onToggle={(s, d) => set(s, d, !(map.get(slotKey(s, d))?.available ?? false))}
            onSetRow={(s, v) => [0, 1, 2, 3, 4, 5, 6].forEach((d) => set(s, d, v))}
          />
        )}
      </Card>
      <View style={{ marginTop: space.md }}>
        <Button title="Save weekly slots" variant={dirty ? 'primary' : 'secondary'} disabled={locked || !dirty} loading={save.isPending} onPress={() => save.run()} />
      </View>
    </Section>
  );
}
