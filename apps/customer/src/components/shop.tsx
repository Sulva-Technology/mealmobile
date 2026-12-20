import { useEffect, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Minus, Plus, ShoppingBag, Store } from 'lucide-react-native';
import { addDaysISO, formatKobo } from '@mealdirect/core';
import { defaultSlotId, isSlotOpen, slotLabel, sortSlots, type CatalogVendor, type MenuItem } from '@mealdirect/core/customer';
import { Txt, font, fonts, radius, space, useTheme } from '@mealdirect/ui';
import { useCart } from '@/lib/cart';
import { MAX_DAYS_AHEAD, today, useSlots } from '@/lib/customer';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function dayLabel(iso: string, t: string): { top: string; bottom: string } {
  const d = new Date(`${iso}T12:00:00Z`);
  if (iso === t) return { top: 'Today', bottom: String(d.getUTCDate()) };
  if (iso === addDaysISO(t, 1)) return { top: 'Tmrw', bottom: String(d.getUTCDate()) };
  return { top: DAYS[d.getUTCDay()], bottom: String(d.getUTCDate()) };
}

export function Pill({ active, disabled, onPress, children }: { active?: boolean; disabled?: boolean; onPress?: () => void; children: ReactNode }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      style={{
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: active ? c.primary : c.border,
        backgroundColor: active ? c.primary : c.surface,
        opacity: disabled ? 0.45 : 1,
      }}
    >
      {children}
    </Pressable>
  );
}

/** Delivery day + slot chooser shared by Home, the vendor menu and checkout. */
export function DeliveryPicker({ campusId }: { campusId: string }) {
  const { c } = useTheme();
  const { date, setDate, slotId, setSlotId } = useCart();
  const t = today();
  const slots = useSlots(campusId, date);
  const list = sortSlots(slots.data ?? []);

  // Keep a valid, open slot selected.
  useEffect(() => {
    if (!list.length) return;
    const current = list.find((s) => s.id === slotId);
    if (!current || !isSlotOpen(current, date)) {
      const next = defaultSlotId(list, date);
      if (next && next !== slotId) setSlotId(next);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slots.data, date]);

  const days = Array.from({ length: MAX_DAYS_AHEAD }, (_, i) => addDaysISO(t, i));
  const allClosed = list.length > 0 && list.every((s) => !isSlotOpen(s, date));

  return (
    <View style={{ gap: space.sm }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
        {days.map((d) => {
          const l = dayLabel(d, t);
          const active = d === date;
          return (
            <Pressable
              key={d}
              onPress={() => setDate(d)}
              accessibilityLabel={`Deliver on ${d}`}
              style={{
                width: 56,
                paddingVertical: 8,
                borderRadius: radius.md,
                alignItems: 'center',
                borderWidth: 1,
                borderColor: active ? c.primary : c.border,
                backgroundColor: active ? c.primary : c.surface,
              }}
            >
              <Text style={{ fontFamily: fonts.medium, fontSize: font.xs, color: active ? c.white : c.muted }}>{l.top}</Text>
              <Text style={{ fontFamily: fonts.display, fontSize: font.lg, color: active ? c.white : c.ink }}>{l.bottom}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
        {slots.isLoading ? <Txt muted size="sm">Loading delivery times…</Txt> : null}
        {!slots.isLoading && !list.length ? <Txt muted size="sm">No delivery times set for this campus yet.</Txt> : null}
        {list.map((s) => {
          const open = isSlotOpen(s, date);
          const active = s.id === slotId;
          return (
            <Pill key={s.id} active={active} disabled={!open} onPress={() => setSlotId(s.id)}>
              <Text style={{ fontFamily: fonts.semibold, fontSize: font.sm, color: active ? c.white : c.ink }}>
                {slotLabel(s)}
                {!open ? ' · closed' : ''}
              </Text>
            </Pill>
          );
        })}
      </ScrollView>
      {allClosed ? <Txt size="sm" style={{ color: c.warning }}>All of today's delivery times have closed. Pick another day.</Txt> : null}
    </View>
  );
}

export function Thumb({ uri, size = 56, icon }: { uri?: string | null; size?: number; icon?: ReactNode }) {
  const { c } = useTheme();
  return uri ? (
    <Image source={{ uri }} style={{ width: size, height: size, borderRadius: radius.md, backgroundColor: c.surfaceAlt }} />
  ) : (
    <View style={{ width: size, height: size, borderRadius: radius.md, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
      {icon ?? <Store color={c.primaryText} size={size * 0.42} />}
    </View>
  );
}

export function VendorCard({ vendor, onPress }: { vendor: CatalogVendor; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      android_ripple={{ color: c.primarySoft }}
      style={{ flexDirection: 'row', gap: space.md, alignItems: 'center', backgroundColor: c.surface, borderRadius: radius.lg, padding: space.md, borderWidth: 1, borderColor: c.border }}
    >
      <Thumb uri={vendor.logoUrl} size={64} />
      <View style={{ flex: 1 }}>
        <Txt weight="bold" size="lg" numberOfLines={1}>{vendor.displayName}</Txt>
        {vendor.description ? <Txt muted size="sm" numberOfLines={2}>{vendor.description}</Txt> : null}
        {vendor.kitchenLocation ? <Txt size="xs" muted numberOfLines={1} style={{ marginTop: 2 }}>📍 {vendor.kitchenLocation}</Txt> : null}
      </View>
    </Pressable>
  );
}

export function QtyStepper({ value, onChange, max = 99 }: { value: number; onChange: (n: number) => void; max?: number }) {
  const { c } = useTheme();
  const btn = { width: 32, height: 32, borderRadius: 16, alignItems: 'center' as const, justifyContent: 'center' as const, backgroundColor: c.primarySoft };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Pressable accessibilityLabel="Decrease" onPress={() => onChange(value - 1)} style={btn} hitSlop={6}>
        <Minus color={c.primaryText} size={16} />
      </Pressable>
      <Txt weight="bold" style={{ minWidth: 18, textAlign: 'center' }}>{value}</Txt>
      <Pressable accessibilityLabel="Increase" onPress={() => value < max && onChange(value + 1)} style={[btn, value >= max && { opacity: 0.4 }]} hitSlop={6}>
        <Plus color={c.primaryText} size={16} />
      </Pressable>
    </View>
  );
}

export function MenuItemCard({ item, qty, onAdd, onOpen }: { item: MenuItem; qty: number; onAdd: () => void; onOpen?: () => void }) {
  const { c } = useTheme();
  const left = item.remainingQuantity;
  const soldOut = left !== null && left <= 0;
  const low = left !== null && left > 0 && left <= 5;
  return (
    <Pressable
      onPress={onOpen}
      style={{ flexDirection: 'row', gap: space.md, backgroundColor: c.surface, borderRadius: radius.lg, padding: space.md, borderWidth: 1, borderColor: qty ? c.primary : c.border, opacity: soldOut ? 0.6 : 1 }}
    >
      <Thumb uri={item.imageUrl} size={76} icon={<ShoppingBag color={c.primaryText} size={28} />} />
      <View style={{ flex: 1 }}>
        <Txt weight="semibold" numberOfLines={2}>{item.name}</Txt>
        {item.description ? <Txt muted size="sm" numberOfLines={2}>{item.description}</Txt> : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6, justifyContent: 'space-between' }}>
          <View>
            <Txt weight="bold" style={{ color: c.primaryText }}>{formatKobo(item.priceKobo)}</Txt>
            {soldOut ? <Txt size="xs" style={{ color: c.danger }}>Sold out for this slot</Txt> : low ? <Txt size="xs" style={{ color: c.warning }}>Only {left} left</Txt> : null}
            {item.requiresSoup ? <Txt size="xs" muted>Choose a soup</Txt> : null}
          </View>
          {soldOut ? null : (
            <Pressable
              onPress={onAdd}
              accessibilityLabel={`Add ${item.name}`}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: c.primary, paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.pill }}
            >
              <Plus color={c.white} size={15} />
              <Text style={{ color: c.white, fontFamily: fonts.semibold, fontSize: font.sm }}>{qty ? `${qty} in cart` : 'Add'}</Text>
            </Pressable>
          )}
        </View>
      </View>
    </Pressable>
  );
}

/** Floating "View cart" bar shown while browsing. */
export function CartBar() {
  const { c } = useTheme();
  const router = useRouter();
  const { cart, count, subtotalKobo } = useCart();
  if (!cart) return null;
  return (
    <Pressable
      onPress={() => router.push('/cart')}
      accessibilityLabel="View cart"
      style={{
        position: 'absolute',
        left: space.lg,
        right: space.lg,
        bottom: space.lg,
        backgroundColor: c.primary,
        borderRadius: radius.lg,
        paddingHorizontal: space.lg,
        paddingVertical: 14,
        flexDirection: 'row',
        alignItems: 'center',
        elevation: 6,
        shadowColor: '#000',
        shadowOpacity: 0.2,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 3 },
      }}
    >
      <ShoppingBag color={c.white} size={20} />
      <Text style={{ flex: 1, color: c.white, fontFamily: fonts.semibold, fontSize: font.md, marginLeft: 10 }} numberOfLines={1}>
        {count} item{count === 1 ? '' : 's'} · {cart.vendorName}
      </Text>
      <Text style={{ color: c.white, fontFamily: fonts.bold, fontSize: font.md }}>{formatKobo(subtotalKobo)}</Text>
    </Pressable>
  );
}
