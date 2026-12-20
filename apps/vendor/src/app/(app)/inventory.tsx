import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { todayISO } from '@mealdirect/core';
import { inventoryApi, qk, type VendorInventory } from '@mealdirect/core/vendor';
import {
  Badge, Button, ButtonRow, Card, Chips, DateStepper, Empty, ErrorView, Loading, Muted, Screen, SearchField, Section, Sheet, TextField,
  fonts, space, useAction, useTheme,
} from '@mealdirect/ui';
import { Title } from '@/components/common';
import { LOCK_HINT, useProfile } from '@/lib/vendor';

type Level = 'out' | 'low' | 'in';
const level = (r: VendorInventory): Level => {
  if (r.remainingQuantity <= 0) return 'out';
  if (r.remainingQuantity <= Math.max(2, Math.ceil(r.quantityTotal * 0.2))) return 'low';
  return 'in';
};
const LEVEL = { out: { label: 'Sold out', tone: 'danger' }, low: { label: 'Low', tone: 'warning' }, in: { label: 'In stock', tone: 'success' } } as const;

export default function Inventory() {
  const { isApproved } = useProfile();
  const [date, setDate] = useState(todayISO());
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [edit, setEdit] = useState<{ row: VendorInventory; mode: 'total' | 'adjust' } | null>(null);
  const q = useQuery({ queryKey: qk.inventory(date), queryFn: () => inventoryApi.list(date), refetchInterval: 60_000 });

  const groups = useMemo(() => {
    const term = search.trim().toLowerCase();
    const rows = (q.data ?? []).filter((r) => (!term || r.menuItemName.toLowerCase().includes(term)) && (!filter || level(r) === filter));
    const map = new Map<string, VendorInventory[]>();
    for (const r of rows) map.set(r.menuItemName, [...(map.get(r.menuItemName) ?? []), r]);
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [q.data, search, filter]);

  const totals = useMemo(() => {
    const rows = q.data ?? [];
    return { out: rows.filter((r) => level(r) === 'out').length, low: rows.filter((r) => level(r) === 'low').length };
  }, [q.data]);

  return (
    <>
      <Title title="Inventory" />
      <Screen refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
        <DateStepper value={date} onChange={setDate} />
        <SearchField value={search} onChangeText={setSearch} placeholder="Search dishes…" />
        <Chips options={['out', 'low', 'in']} value={filter} onChange={setFilter} />
        {totals.out || totals.low ? (
          <Muted>
            {totals.out} sold out · {totals.low} running low
          </Muted>
        ) : null}
        {!isApproved ? <Muted>{LOCK_HINT}</Muted> : null}
        {q.isLoading ? (
          <Loading />
        ) : q.isError ? (
          <ErrorView error={q.error} onRetry={() => void q.refetch()} />
        ) : groups.length === 0 ? (
          <Empty text="No stock rows for this day. Stock appears for dishes scheduled on open slots." />
        ) : (
          groups.map(([item, rows]) => (
            <Section key={item} title={item}>
              <View style={{ gap: space.sm }}>
                {rows.map((r) => (
                  <StockCard key={r.id} row={r} locked={!isApproved} onEdit={(mode) => setEdit({ row: r, mode })} />
                ))}
              </View>
            </Section>
          ))
        )}
      </Screen>
      {edit ? <EditSheet row={edit.row} mode={edit.mode} date={date} onClose={() => setEdit(null)} /> : null}
    </>
  );
}

function StockCard({ row: r, locked, onEdit }: { row: VendorInventory; locked: boolean; onEdit: (m: 'total' | 'adjust') => void }) {
  const { c } = useTheme();
  const lv = LEVEL[level(r)];
  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={{ fontFamily: fonts.semibold, color: c.ink, fontSize: 15 }}>{r.deliverySlotName}</Text>
        <Badge label={lv.label} tone={lv.tone} />
      </View>
      <View style={{ flexDirection: 'row', marginTop: space.sm }}>
        {[
          ['Left', r.remainingQuantity],
          ['Total', r.quantityTotal],
          ['Reserved', r.quantityReserved],
          ['Sold', r.quantitySold],
          ['Adjusted', r.quantityAdjusted],
        ].map(([k, v]) => (
          <View key={k} style={{ flex: 1 }}>
            <Text style={{ fontFamily: fonts.display, color: k === 'Left' ? c.primaryText : c.ink, fontSize: 18 }}>{v}</Text>
            <Muted>{k}</Muted>
          </View>
        ))}
      </View>
      <ButtonRow>
        <Button small title="Set total" variant="secondary" disabled={locked} onPress={() => onEdit('total')} />
        <Button small title="Adjust" variant="ghost" disabled={locked} onPress={() => onEdit('adjust')} />
      </ButtonRow>
    </Card>
  );
}

function EditSheet({ row, mode, date, onClose }: { row: VendorInventory; mode: 'total' | 'adjust'; date: string; onClose: () => void }) {
  const [value, setValue] = useState(mode === 'total' ? String(row.quantityTotal) : '');
  const [reason, setReason] = useState('');
  const floor = row.quantityReserved + row.quantitySold - row.quantityAdjusted;
  const n = Number(value);
  const okTotal = value !== '' && Number.isInteger(n) && n >= Math.max(floor, 0);
  const okAdjust = value !== '' && Number.isInteger(n) && n !== 0 && reason.trim().length >= 3;

  const save = useAction(
    () =>
      mode === 'total'
        ? inventoryApi.update(row.id, { quantityTotal: n, expectedVersion: row.version })
        : inventoryApi.adjust(row.id, { adjustmentQuantity: n, reason: reason.trim() }),
    { invalidate: [qk.inventory(date)], success: 'Stock updated.', onSuccess: onClose },
  );

  return (
    <Sheet
      visible
      onClose={onClose}
      title={`${mode === 'total' ? 'Set total' : 'Adjust'} · ${row.menuItemName}`}
      footer={
        <>
          <Button title="Cancel" variant="secondary" onPress={onClose} style={{ flex: 1 }} />
          <Button title="Save" disabled={mode === 'total' ? !okTotal : !okAdjust} loading={save.isPending} onPress={() => save.run()} style={{ flex: 1 }} />
        </>
      }
    >
      <Muted style={{ marginBottom: space.md }}>
        {row.deliverySlotName}. {row.quantityReserved} reserved and {row.quantitySold} sold so far.
      </Muted>
      {mode === 'total' ? (
        <TextField
          label={`Total portions for this slot (at least ${Math.max(floor, 0)})`}
          value={value}
          onChangeText={(v) => setValue(v.replace(/[^0-9]/g, ''))}
          keyboardType="number-pad"
          autoFocus
        />
      ) : (
        <View style={{ gap: space.md }}>
          <TextField
            label="Change (use minus to remove, e.g. -3)"
            value={value}
            onChangeText={(v) => setValue(v.replace(/[^0-9-]/g, '').replace(/(?!^)-/g, ''))}
            keyboardType="numbers-and-punctuation"
            autoFocus
          />
          <TextField label="Reason" value={reason} onChangeText={setReason} placeholder="e.g. Spoilt, extra pot cooked" />
        </View>
      )}
    </Sheet>
  );
}
