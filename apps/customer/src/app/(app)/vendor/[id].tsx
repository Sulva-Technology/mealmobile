import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check } from 'lucide-react-native';
import { formatKobo } from '@mealdirect/core';
import { getVendor, getVendorMenu, type CatalogVendor, type MenuItem, type SoupOption } from '@mealdirect/core/customer';
import {
  Button, Chips, Empty, ErrorView, Heading, Loading, Screen, SearchField, Sheet, Txt, radius, space, usePrompt, useTheme, useToast,
} from '@mealdirect/ui';
import { cqk, useMe } from '@/lib/customer';
import { useCart } from '@/lib/cart';
import { CartBar, DeliveryPicker, MenuItemCard, Thumb } from '@/components/shop';

export default function VendorMenu() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useTheme();
  const qc = useQueryClient();
  const toast = useToast();
  const prompt = usePrompt();
  const { campusId } = useMe();
  const { date, slotId, cart, add, qtyOf } = useCart();
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  const [soupFor, setSoupFor] = useState<MenuItem | null>(null);
  const [soup, setSoup] = useState<SoupOption | null>(null);

  const cached = qc.getQueryData<CatalogVendor[]>(cqk.vendors(campusId))?.find((v) => v.id === id);
  const vendor = useQuery({ queryKey: cqk.vendor(id), queryFn: () => getVendor(id), initialData: cached, staleTime: cached ? 60_000 : 0 });
  const menu = useQuery({
    queryKey: cqk.menu(id, date, slotId),
    queryFn: () => getVendorMenu(id, date, slotId),
    enabled: !!slotId,
  });

  const categories = useMemo(
    () => Array.from(new Set((menu.data ?? []).map((m) => m.categoryName || 'Other'))),
    [menu.data],
  );
  const items = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return (menu.data ?? [])
      .filter((m) => !category || (m.categoryName || 'Other') === category)
      .filter((m) => !needle || `${m.name} ${m.description ?? ''}`.toLowerCase().includes(needle))
      .sort((a, b) => Number((b.remainingQuantity ?? 1) > 0) - Number((a.remainingQuantity ?? 1) > 0));
  }, [menu.data, category, search]);

  const v = vendor.data;

  const doAdd = (item: MenuItem, chosen?: SoupOption | null) => {
    if (!v) return;
    add(v, item, chosen);
    toast.success(`${item.name} added`);
  };

  const requestAdd = (item: MenuItem) => {
    if (!v) return;
    const go = () => {
      if (item.requiresSoup && v.soupOptions?.length) {
        setSoup(null);
        setSoupFor(item);
      } else doAdd(item);
    };
    if (cart && cart.vendorId !== v.id) {
      prompt({
        title: 'Start a new cart?',
        message: `Your cart has items from ${cart.vendorName}. One order comes from one kitchen, so adding this clears that cart.`,
        noInput: true,
        danger: true,
        confirmLabel: 'Clear and add',
        onConfirm: go,
      });
    } else go();
  };

  if (vendor.isLoading) return <Loading />;
  if (!v) return <ErrorView error={vendor.error ?? new Error('Kitchen not found.')} onRetry={() => void vendor.refetch()} />;

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: v.displayName }} />
      <Screen refreshing={menu.isRefetching} onRefresh={() => void menu.refetch()}>
        <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'center', marginBottom: space.lg }}>
          <Thumb uri={v.logoUrl} size={72} />
          <View style={{ flex: 1 }}>
            <Heading size="xl">{v.displayName}</Heading>
            {v.description ? <Txt muted size="sm">{v.description}</Txt> : null}
            {v.kitchenLocation ? <Txt muted size="xs">📍 {v.kitchenLocation}</Txt> : null}
          </View>
        </View>

        <DeliveryPicker campusId={campusId} />
        <Txt muted size="xs" style={{ marginTop: 6 }}>Stock shown is for the day and time you pick.</Txt>

        <View style={{ marginTop: space.md }}>
          <SearchField value={search} onChangeText={setSearch} placeholder={`Search ${v.displayName}`} />
        </View>
        {categories.length > 1 ? (
          <View style={{ marginHorizontal: -space.lg }}>
            <Chips options={categories} value={category} onChange={setCategory} />
          </View>
        ) : null}

        {!slotId ? <Txt muted style={{ marginTop: space.md }}>Pick a delivery time to see the menu.</Txt> : null}
        {menu.isLoading ? <Txt muted style={{ marginTop: space.md }}>Loading menu…</Txt> : null}
        {menu.isError ? <ErrorView error={menu.error} onRetry={() => void menu.refetch()} /> : null}
        {menu.data && !items.length ? <Empty text={search || category ? 'Nothing matches.' : 'No meals on this menu for that time. Try another slot or day.'} /> : null}

        <View style={{ gap: space.md, marginTop: space.md }}>
          {items.map((m) => (
            <MenuItemCard key={m.id} item={m} qty={cart?.vendorId === v.id ? qtyOf(m.id) : 0} onAdd={() => requestAdd(m)} />
          ))}
        </View>
        <View style={{ height: 70 }} />
      </Screen>
      <CartBar />

      <Sheet
        visible={!!soupFor}
        onClose={() => setSoupFor(null)}
        title={soupFor ? `Soup for ${soupFor.name}` : ''}
        footer={
          <Button
            title={soupFor ? `Add · ${formatKobo(soupFor.priceKobo)}` : 'Add'}
            disabled={!soup}
            style={{ flex: 1 }}
            onPress={() => {
              if (soupFor && soup) doAdd(soupFor, soup);
              setSoupFor(null);
            }}
          />
        }
      >
        <View style={{ gap: space.sm }}>
          {(v.soupOptions ?? []).map((s) => {
            const on = soup?.id === s.id;
            return (
              <Pressable
                key={s.id}
                onPress={() => setSoup(s)}
                style={{ flexDirection: 'row', alignItems: 'center', padding: space.md, borderRadius: radius.md, borderWidth: 1, borderColor: on ? c.primary : c.border, backgroundColor: on ? c.primarySoft : c.surface }}
              >
                <Txt weight="semibold" style={{ flex: 1 }}>{s.name}</Txt>
                {on ? <Check color={c.primaryText} size={18} /> : null}
              </Pressable>
            );
          })}
        </View>
      </Sheet>
    </View>
  );
}
