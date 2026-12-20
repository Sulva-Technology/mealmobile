import { Pressable, Text, View } from 'react-native';
import { formatClock } from '@mealdirect/core';
import type { DeliverySlot } from '@mealdirect/core/vendor';
import { Muted, fonts, radius, space, useTheme } from '@mealdirect/ui';
import { DAYS_SHORT } from '@/lib/vendor';

export const slotKey = (slotId: string, day: number) => `${slotId}:${day}`;

/**
 * Delivery slot × weekday grid of on/off cells. Used by the weekly
 * availability screen and by each menu item's schedule.
 */
export function SlotGrid({
  slots,
  isOn,
  onToggle,
  onSetRow,
  disabled,
}: {
  slots: DeliverySlot[];
  isOn: (slotId: string, day: number) => boolean;
  onToggle: (slotId: string, day: number) => void;
  onSetRow: (slotId: string, value: boolean) => void;
  disabled?: boolean;
}) {
  const { c } = useTheme();
  if (!slots.length) return <Muted>Your campus has no delivery slots yet. Meal Direct sets these up.</Muted>;
  return (
    <View style={{ gap: space.md }}>
      {slots.map((slot) => {
        const allOn = DAYS_SHORT.every((_, d) => isOn(slot.id, d));
        return (
          <View key={slot.id} style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontFamily: fonts.semibold, color: c.ink, fontSize: 15 }}>
                {slot.name}
                <Text style={{ fontFamily: fonts.regular, color: c.muted, fontSize: 13 }}> · {formatClock(slot.deliveryTime)}</Text>
              </Text>
              <Pressable disabled={disabled} onPress={() => onSetRow(slot.id, !allOn)} hitSlop={6}>
                <Text style={{ color: c.primaryText, fontFamily: fonts.semibold, fontSize: 13, opacity: disabled ? 0.5 : 1 }}>{allOn ? 'Clear week' : 'All week'}</Text>
              </Pressable>
            </View>
            <View style={{ flexDirection: 'row', gap: 4 }}>
              {DAYS_SHORT.map((d, i) => {
                const on = isOn(slot.id, i);
                return (
                  <Pressable
                    key={d}
                    disabled={disabled}
                    onPress={() => onToggle(slot.id, i)}
                    accessibilityRole="switch"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={`${slot.name} ${d}`}
                    style={{
                      flex: 1,
                      paddingVertical: 10,
                      borderRadius: radius.sm,
                      alignItems: 'center',
                      backgroundColor: on ? c.primary : c.surfaceAlt,
                      borderWidth: 1,
                      borderColor: on ? c.primary : c.border,
                      opacity: disabled ? 0.55 : 1,
                    }}
                  >
                    <Text style={{ fontFamily: fonts.semibold, fontSize: 12, color: on ? c.white : c.muted }}>{d}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        );
      })}
    </View>
  );
}
