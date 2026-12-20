import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import { formatKobo } from '@mealdirect/core';
import { ESTIMATED_DELIVERY_FEE_KOBO, lineKey } from '@mealdirect/core/customer';
import { Button, Card, Empty, Heading, KV, Screen, Txt, space, usePrompt, useTheme } from '@mealdirect/ui';
import { useCart } from '@/lib/cart';
import { useMe } from '@/lib/customer';
import { DeliveryPicker, QtyStepper, Thumb } from '@/components/shop';

export default function CartTab() {
  const { c } = useTheme();
  const router = useRouter();
  const prompt = usePrompt();
  const { campusId } = useMe();
  const { cart, setQty, clear, subtotalKobo, count, slotId } = useCart();

  if (!cart) {
    return (
      <Screen>
        <Empty text="Your cart is empty. Pick a kitchen and add some meals." />
        <Button title="Browse kitchens" onPress={() => router.navigate('/')} />
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: space.md }}>
        <View style={{ flex: 1 }}>
          <Heading size="xl">{cart.vendorName}</Heading>
          <Txt muted size="sm">{count} item{count === 1 ? '' : 's'}</Txt>
        </View>
        <Button
          title="Clear"
          variant="ghost"
          small
          icon={<Trash2 color={c.danger} size={16} />}
          onPress={() =>
            prompt({ title: 'Clear your cart?', noInput: true, danger: true, confirmLabel: 'Clear', onConfirm: clear })
          }
        />
      </View>

      <Card>
        {cart.items.map((it, i) => (
          <View
            key={lineKey(it)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, borderTopWidth: i ? 1 : 0, borderTopColor: c.border }}
          >
            <Thumb uri={it.imageUrl} size={48} />
            <View style={{ flex: 1 }}>
              <Txt weight="semibold" numberOfLines={2}>{it.name}</Txt>
              {it.soupName ? <Txt muted size="sm">with {it.soupName}</Txt> : null}
              <Txt size="sm" style={{ color: c.primaryText }}>{formatKobo(it.priceKobo * it.quantity)}</Txt>
            </View>
            <QtyStepper value={it.quantity} onChange={(n) => setQty(lineKey(it), n)} />
          </View>
        ))}
      </Card>

      <Heading size="lg" style={{ marginTop: space.xl, marginBottom: space.sm }}>Delivery time</Heading>
      <DeliveryPicker campusId={campusId} />

      <Card style={{ marginTop: space.xl }}>
        <KV label="Food" value={formatKobo(subtotalKobo)} />
        <KV label="Delivery (estimate)" value={formatKobo(ESTIMATED_DELIVERY_FEE_KOBO)} />
        <Txt muted size="xs" style={{ marginTop: 4 }}>Final fees, discounts and stock are confirmed at checkout.</Txt>
      </Card>

      <Button title="Checkout" style={{ marginTop: space.lg }} disabled={!slotId} onPress={() => router.push('/checkout')} />
    </Screen>
  );
}
