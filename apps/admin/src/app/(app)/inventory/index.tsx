import { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, ChevronRight, Store } from 'lucide-react-native';
import { formatDate, todayISO } from '@mealdirect/core';
import { INVENTORY_STATES, type InventoryRow } from '@mealdirect/core/admin';
import {
  Badge, Button, DateStepper, Empty, ErrorView, FilterBar, KV, Loading, Muted, SearchField, SelectField, Sheet, Stat, StatGrid, TextField,
  fonts, font, radius, space, useAction, useTheme,
} from '@mealdirect/ui';
import { useAdmin, useAdminApi } from '@/lib/admin';
import { useDispatchRef } from '@/lib/dispatch';
import { CampusPicker } from '@/components/CampusPicker';

type Level = 'sold_out' | 'low' | 'available';
const stateOf = (n: number): Level => (n <= 0 ? 'sold_out' : n <= 5 ? 'low' : 'available');
const rollup = (out: number, low: number): Level => (out > 0 ? 'sold_out' : low > 0 ? 'low' : 'available');

type ItemGroup = { key: string; name: string; rows: InventoryRow[]; remaining: number; out: number; low: number };
type VendorGroup = { key: string; name: string; items: ItemGroup[]; slots: number; remaining: number; out: number; low: number };

export default function Inventory() {
  const api = useAdminApi();
  const { c } = useTheme();
  const { scopeCampusId } = useAdmin();
  const ref = useDispatchRef();
  const [date, setDate] = useState(todayISO());
  const [state, setState] = useState('');
  const [search, setSearch] = useState('');
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [target, setTarget] = useState<InventoryRow | null>(null);
  const [total, setTotal] = useState('');
  const [delta, setDelta] = useState('');
  const [reason, setReason] = useState('');

  const q = useQuery({
    queryKey: ['inventory', scopeCampusId, date, state],
    queryFn: () => api.getInventory({ campusId: scopeCampusId ?? undefined, date: date || undefined, state: state || undefined }),
  });
  const vendorsQ = useQuery({ queryKey: ['vendors', 'names', scopeCampusId], queryFn: () => api.getVendors({ campusId: scopeCampusId ?? undefined, limit: 100 }) });
  const vendorName = useMemo(() => {
    const m = new Map((vendorsQ.data?.data ?? []).map((v) => [v.id, v.displayName]));
    return (id: string) => m.get(id) ?? `Vendor ${id.slice(0, 8)}`;
  }, [vendorsQ.data]);

  const rows = useMemo(() => q.data?.data ?? [], [q.data]);
  const groups = useMemo<VendorGroup[]>(() => {
    const term = search.trim().toLowerCase();
    const list = term ? rows.filter((r) => r.menuItemName.toLowerCase().includes(term) || vendorName(r.vendorId).toLowerCase().includes(term)) : rows;
    const by = new Map<string, VendorGroup>();
    for (const r of list) {
      let vg = by.get(r.vendorId);
      if (!vg) {
        vg = { key: `v:${r.vendorId}`, name: vendorName(r.vendorId), items: [], slots: 0, remaining: 0, out: 0, low: 0 };
        by.set(r.vendorId, vg);
      }
      const ik = `i:${r.vendorId}:${r.menuItemName}`;
      let ig = vg.items.find((g) => g.key === ik);
      if (!ig) {
        ig = { key: ik, name: r.menuItemName, rows: [], remaining: 0, out: 0, low: 0 };
        vg.items.push(ig);
      }
      const s = stateOf(r.remainingQuantity);
      ig.rows.push(r);
      ig.remaining += r.remainingQuantity;
      vg.slots += 1;
      vg.remaining += r.remainingQuantity;
      if (s === 'sold_out') {
        ig.out += 1;
        vg.out += 1;
      } else if (s === 'low') {
        ig.low += 1;
        vg.low += 1;
      }
    }
    for (const vg of by.values()) {
      vg.items.sort((a, b) => a.name.localeCompare(b.name));
      for (const ig of vg.items) ig.rows.sort((a, b) => a.serviceDate.localeCompare(b.serviceDate) || ref.slotInfo(a.deliverySlotId).sort.localeCompare(ref.slotInfo(b.deliverySlotId).sort));
    }
    return [...by.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [rows, search, vendorName, ref]);

  const totalOut = groups.reduce((n, g) => n + g.out, 0);
  const totalLow = groups.reduce((n, g) => n + g.low, 0);
  const affected = groups.reduce((n, g) => n + g.items.filter((i) => i.out > 0 || i.low > 0).length, 0);
  const toggle = (k: string) =>
    setCollapsed((p) => {
      const n = new Set(p);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });

  const close = () => {
    setTarget(null);
    setDelta('');
    setReason('');
  };
  const saveTotal = useAction(() => api.updateInventory(target!.id, { quantityTotal: Number(total) }), { invalidate: [['inventory']], success: 'Total updated.', onSuccess: close });
  const adjust = useAction(() => api.adjustInventory(target!.id, { delta: Number(delta), reason: reason.trim() }), { invalidate: [['inventory']], success: 'Adjustment recorded.', onSuccess: close });
  const totalN = Number(total);
  const totalValid = total.trim() !== '' && Number.isInteger(totalN) && totalN >= 0 && totalN !== target?.quantityTotal;
  const deltaValid = delta !== '' && Number.isInteger(Number(delta)) && Number(delta) !== 0 && !!reason.trim();

  return (
    <>
      <Stack.Screen options={{ title: 'Inventory' }} />
      <ScrollView
        style={{ flex: 1, backgroundColor: c.canvas }}
        contentContainerStyle={{ paddingBottom: space.xxl * 2 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} colors={[c.primary]} tintColor={c.primaryText} progressBackgroundColor={c.surface} />}
      >
        <View style={{ paddingHorizontal: space.lg, paddingTop: space.md }}>
          <SearchField value={search} onChangeText={setSearch} placeholder="Search vendor or item…" />
        </View>
        <FilterBar>
          <DateStepper value={date} onChange={setDate} clearable />
        </FilterBar>
        <FilterBar>
          <CampusPicker />
          <SelectField label="State" value={state} options={INVENTORY_STATES} onChange={setState} allLabel="Any state" />
        </FilterBar>
        <View style={{ paddingHorizontal: space.lg }}>
          {rows.length ? (
            <StatGrid>
              <Stat label="Sold out" value={totalOut} hint="slots at zero" tone={totalOut ? 'danger' : undefined} />
              <Stat label="Low stock" value={totalLow} hint="slots at 5 or less" tone={totalLow ? 'warning' : undefined} />
              <Stat label="Affected items" value={affected} hint="with a low/out slot" />
            </StatGrid>
          ) : null}
          {q.isLoading ? (
            <Loading />
          ) : q.isError ? (
            <ErrorView error={q.error} onRetry={() => void q.refetch()} />
          ) : rows.length === 0 ? (
            <Empty text="No inventory rows for these filters." />
          ) : groups.length === 0 ? (
            <Empty text="No vendors or items match your search." />
          ) : (
            groups.map((vg) => {
              const vOpen = !collapsed.has(vg.key);
              return (
                <View key={vg.key} style={{ backgroundColor: c.surface, borderRadius: radius.xl, borderWidth: 1, borderColor: c.border, overflow: 'hidden', marginBottom: space.md }}>
                  <Pressable onPress={() => toggle(vg.key)} style={{ padding: space.lg, flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                    {vOpen ? <ChevronDown color={c.muted} size={18} /> : <ChevronRight color={c.muted} size={18} />}
                    <Store color={c.muted} size={17} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontFamily: fonts.semibold, fontSize: font.md, color: c.ink }}>{vg.name}</Text>
                      <Text style={{ fontFamily: fonts.regular, fontSize: font.xs, color: c.muted }}>
                        {vg.items.length} items · {vg.slots} slots · {vg.remaining} remaining
                      </Text>
                    </View>
                    <Badge status={rollup(vg.out, vg.low)} />
                  </Pressable>
                  {vOpen
                    ? vg.items.map((ig) => {
                        const iOpen = !collapsed.has(ig.key);
                        return (
                          <View key={ig.key} style={{ borderTopWidth: 1, borderTopColor: c.border }}>
                            <Pressable onPress={() => toggle(ig.key)} style={{ paddingHorizontal: space.lg, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: c.surfaceAlt }}>
                              {iOpen ? <ChevronDown color={c.muted} size={15} /> : <ChevronRight color={c.muted} size={15} />}
                              <Text style={{ flex: 1, fontFamily: fonts.semibold, fontSize: font.sm, color: c.ink }}>{ig.name}</Text>
                              <Text style={{ fontFamily: fonts.medium, fontSize: font.xs, color: c.muted }}>{ig.remaining} left</Text>
                              <Badge status={rollup(ig.out, ig.low)} />
                            </Pressable>
                            {iOpen
                              ? ig.rows.map((r) => {
                                  const slot = ref.slotInfo(r.deliverySlotId);
                                  return (
                                    <Pressable
                                      key={r.id}
                                      onPress={() => {
                                        setTotal(String(r.quantityTotal));
                                        setTarget(r);
                                      }}
                                      android_ripple={{ color: c.primarySoft }}
                                      style={{ paddingHorizontal: space.lg, paddingVertical: 11, flexDirection: 'row', alignItems: 'center', gap: space.md, borderTopWidth: 1, borderTopColor: c.border }}
                                    >
                                      <View style={{ flex: 1 }}>
                                        <Text style={{ fontFamily: fonts.medium, fontSize: font.sm, color: c.ink, textTransform: 'capitalize' }}>
                                          {slot.name}
                                          {slot.time ? ` · ${slot.time}` : ''}
                                        </Text>
                                        <Text style={{ fontFamily: fonts.regular, fontSize: font.xs, color: c.muted }}>
                                          {formatDate(r.serviceDate)} · total {r.quantityTotal} · reserved {r.quantityReserved} · sold {r.quantitySold}
                                        </Text>
                                      </View>
                                      <View style={{ alignItems: 'flex-end', gap: 4 }}>
                                        <Text style={{ fontFamily: fonts.display, fontSize: font.lg, color: c.ink }}>{r.remainingQuantity}</Text>
                                        <Badge status={stateOf(r.remainingQuantity)} />
                                      </View>
                                    </Pressable>
                                  );
                                })
                              : null}
                          </View>
                        );
                      })
                    : null}
                </View>
              );
            })
          )}
        </View>
      </ScrollView>
      <Sheet visible={!!target} onClose={close} title={target ? `${target.menuItemName}` : 'Stock'}>
        {target ? (
          <>
            <KV label="Vendor" value={vendorName(target.vendorId)} />
            <KV label="Slot" value={`${ref.slotInfo(target.deliverySlotId).name} · ${formatDate(target.serviceDate)}`} />
            <KV label="Reserved / sold" value={`${target.quantityReserved} / ${target.quantitySold}`} />
            <KV label="Adjusted so far" value={String(target.quantityAdjusted)} />
            <KV label="Remaining" value={String(target.remainingQuantity)} />
            <View style={{ height: space.md }} />
            <TextField label="Base total" value={total} onChangeText={setTotal} keyboardType="number-pad" />
            <Button title="Save total" variant="secondary" disabled={!totalValid} loading={saveTotal.isPending} onPress={() => saveTotal.run()} />
            <View style={{ height: space.lg }} />
            <TextField label="Adjust by (e.g. 5 or -3)" value={delta} onChangeText={setDelta} keyboardType="numbers-and-punctuation" />
            <TextField label="Reason (audited)" value={reason} onChangeText={setReason} />
            <Muted style={{ marginTop: -6, marginBottom: space.md }}>Adjustments move the adjusted count; base total sets stock directly.</Muted>
            <Button title="Record adjustment" disabled={!deltaValid} loading={adjust.isPending} onPress={() => adjust.run()} />
          </>
        ) : null}
      </Sheet>
    </>
  );
}
