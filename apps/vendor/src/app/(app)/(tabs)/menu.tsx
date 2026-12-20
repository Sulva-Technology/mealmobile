import { useMemo, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Plus, Soup } from 'lucide-react-native';
import { formatKobo, todayISO } from '@mealdirect/core';
import { inventoryApi, menuApi, qk, type VendorMenuItem } from '@mealdirect/core/vendor';
import {
  Badge, Button, ButtonRow, Card, Empty, ErrorView, Loading, Muted, Screen, SearchField, Section, Toggle, fonts, radius, space,
  useAction, usePrompt, useTheme,
} from '@mealdirect/ui';
import { LOCK_HINT, useProfile } from '@/lib/vendor';

export default function Menu() {
  const { c } = useTheme();
  const router = useRouter();
  const prompt = usePrompt();
  const { isApproved } = useProfile();
  const today = todayISO();
  const [search, setSearch] = useState('');
  const q = useQuery({ queryKey: qk.menuItems(), queryFn: menuApi.list });
  const inv = useQuery({ queryKey: qk.inventory(today), queryFn: () => inventoryApi.list(today) });

  const toggle = useAction(
    (it: VendorMenuItem) => (it.active ? menuApi.deactivate(it.id) : menuApi.activate(it.id)),
    { invalidate: [qk.menuItems()] },
  );
  const soldOut = useAction(
    async (it: VendorMenuItem) => {
      const rows = (inv.data ?? []).filter((r) => r.menuItemId === it.id);
      if (rows.length === 0) throw new Error('No stock row for this item today yet. Check its schedule and your availability.');
      await Promise.all(
        rows.map((r) =>
          inventoryApi.update(r.id, {
            quantityTotal: Math.max(r.quantityReserved + r.quantitySold - r.quantityAdjusted, 0),
            expectedVersion: r.version,
          }),
        ),
      );
    },
    { invalidate: [qk.inventory(today)], success: 'Marked sold out for today.' },
  );

  const groups = useMemo(() => {
    const term = search.trim().toLowerCase();
    const items = (q.data ?? []).filter((it) => !term || it.name.toLowerCase().includes(term) || it.categoryName?.toLowerCase().includes(term));
    const map = new Map<string, VendorMenuItem[]>();
    for (const it of [...items].sort((a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name))) {
      const k = it.categoryName || 'Uncategorised';
      map.set(k, [...(map.get(k) ?? []), it]);
    }
    return [...map.entries()];
  }, [q.data, search]);

  const remainingToday = (id: string) => {
    const rows = (inv.data ?? []).filter((r) => r.menuItemId === id);
    if (!rows.length) return null;
    return rows.reduce((s, r) => s + r.remainingQuantity, 0);
  };

  return (
    <Screen refreshing={q.isRefetching} onRefresh={() => { void q.refetch(); void inv.refetch(); }}>
      <ButtonRow>
        <Button title="New item" icon={<Plus color={c.white} size={18} />} onPress={() => router.push('/menu/new')} disabled={!isApproved} />
        <Button title="Soups" variant="secondary" icon={<Soup color={c.ink} size={18} />} onPress={() => router.push('/menu/soups')} />
      </ButtonRow>
      {!isApproved ? <Muted style={{ marginTop: space.sm }}>{LOCK_HINT}</Muted> : null}
      <View style={{ height: space.md }} />
      <SearchField value={search} onChangeText={setSearch} placeholder="Search dishes or categories…" />

      {q.isLoading ? (
        <Loading />
      ) : q.isError ? (
        <ErrorView error={q.error} onRetry={() => void q.refetch()} />
      ) : groups.length === 0 ? (
        <Empty text={search ? 'No dishes match.' : 'No menu items yet. Tap New item to add your first dish.'} />
      ) : (
        groups.map(([cat, items]) => (
          <Section key={cat} title={`${cat} (${items.length})`}>
            <View style={{ gap: space.sm }}>
              {items.map((it) => {
                const left = remainingToday(it.id);
                return (
                  <Pressable key={it.id} onPress={() => router.push(`/menu/${it.id}`)}>
                    <Card>
                      <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
                        {it.imageUrl ? (
                          <Image source={{ uri: it.imageUrl }} style={{ width: 56, height: 56, borderRadius: radius.sm, backgroundColor: c.surfaceAlt }} />
                        ) : (
                          <View style={{ width: 56, height: 56, borderRadius: radius.sm, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                            <Text style={{ fontFamily: fonts.display, color: c.primaryText, fontSize: 20 }}>{it.name.slice(0, 1).toUpperCase()}</Text>
                          </View>
                        )}
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontFamily: fonts.semibold, color: c.ink, fontSize: 15 }} numberOfLines={1}>{it.name}</Text>
                          <Muted>
                            {formatKobo(it.priceKobo)} / {it.unitCode}
                            {it.requiresSoup ? ' · with soup' : ''}
                          </Muted>
                          <View style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
                            <Badge label={it.active ? 'Active' : 'Hidden'} tone={it.active ? 'success' : 'neutral'} />
                            {left !== null ? <Badge label={left > 0 ? `${left} left today` : 'Sold out today'} tone={left > 0 ? 'info' : 'danger'} /> : null}
                          </View>
                        </View>
                        <Toggle value={it.active} disabled={!isApproved || toggle.isPending} onChange={() => toggle.run(it)} />
                      </View>
                      {it.active && left !== null && left > 0 ? (
                        <View style={{ marginTop: space.sm }}>
                          <Button
                            small
                            variant="ghost"
                            title="Sold out for today"
                            onPress={() =>
                              prompt({
                                title: `${it.name} sold out today?`,
                                message: 'Customers can no longer order it today. Orders already placed are kept.',
                                noInput: true,
                                danger: true,
                                confirmLabel: 'Sold out',
                                onConfirm: () => soldOut.run(it),
                              })
                            }
                          />
                        </View>
                      ) : null}
                    </Card>
                  </Pressable>
                );
              })}
            </View>
          </Section>
        ))
      )}
    </Screen>
  );
}
