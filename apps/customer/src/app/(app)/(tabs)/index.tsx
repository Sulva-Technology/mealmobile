import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, Truck } from 'lucide-react-native';
import { formatKobo } from '@mealdirect/core';
import { STATUS_LABEL, displayStatus, isActiveOrder, listOrders, listVendors } from '@mealdirect/core/customer';
import { Empty, ErrorView, Heading, Screen, SearchField, Txt, radius, space, useTheme } from '@mealdirect/ui';
import { cqk, firstName, useMe } from '@/lib/customer';
import { CartBar, DeliveryPicker, VendorCard } from '@/components/shop';

export default function Home() {
  const { c } = useTheme();
  const router = useRouter();
  const { profile, campusId } = useMe();
  const [q, setQ] = useState('');
  const vendors = useQuery({ queryKey: cqk.vendors(campusId), queryFn: () => listVendors(campusId), enabled: !!campusId });
  const orders = useQuery({ queryKey: cqk.ordersView('active'), queryFn: () => listOrders('active'), refetchInterval: 15_000 });

  const active = (orders.data ?? []).filter((o) => isActiveOrder(displayStatus(o)));
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = vendors.data ?? [];
    if (!needle) return list;
    return list.filter((v) => `${v.displayName} ${v.description ?? ''} ${v.kitchenLocation ?? ''}`.toLowerCase().includes(needle));
  }, [vendors.data, q]);

  const name = firstName(profile);
  return (
    <View style={{ flex: 1 }}>
      <Screen refreshing={vendors.isRefetching} onRefresh={() => { void vendors.refetch(); void orders.refetch(); }}>
        <Heading size="xxl">{name ? `Hi ${name}, hungry?` : 'Hungry?'}</Heading>
        <Txt muted style={{ marginBottom: space.lg }}>Pick a delivery time, then a kitchen.</Txt>

        {active.slice(0, 3).map((o) => (
          <Pressable
            key={o.id}
            onPress={() => router.push(`/orders/${o.id}`)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: c.primary, borderRadius: radius.lg, padding: space.md, marginBottom: space.md }}
          >
            <Truck color={c.white} size={22} />
            <View style={{ flex: 1 }}>
              <Txt weight="bold" style={{ color: c.white }}>{STATUS_LABEL[displayStatus(o)]} · {o.vendorDisplayName}</Txt>
              <Txt size="sm" style={{ color: '#CFE6DC' }}>
                #{o.orderNumber} · {o.deliverySlotName} · {formatKobo(o.totalKobo)}
              </Txt>
            </View>
            <ChevronRight color={c.white} size={20} />
          </Pressable>
        ))}

        <DeliveryPicker campusId={campusId} />

        <View style={{ marginTop: space.lg, marginBottom: space.md }}>
          <SearchField value={q} onChangeText={setQ} placeholder="Search kitchens" />
        </View>

        {vendors.isError ? <ErrorView error={vendors.error} onRetry={() => void vendors.refetch()} /> : null}
        {vendors.isLoading ? <Txt muted>Loading kitchens…</Txt> : null}
        {!vendors.isLoading && !vendors.isError && !shown.length ? (
          <Empty text={q ? 'No kitchen matches that search.' : 'No kitchens are open on your campus yet.'} />
        ) : null}
        <View style={{ gap: space.md }}>
          {shown.map((v) => (
            <VendorCard key={v.id} vendor={v} onPress={() => router.push(`/vendor/${v.id}`)} />
          ))}
        </View>
        <View style={{ height: 70 }} />
      </Screen>
      <CartBar />
    </View>
  );
}
