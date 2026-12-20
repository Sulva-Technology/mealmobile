import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { fonts, font, radius, space, useTheme } from '@mealdirect/ui';

/** Horizontal bars with labels: best for ranked lists (top foods). */
export function HBars({ rows }: { rows: { key: string; label: string; value: number; hint?: string }[] }) {
  const { c } = useTheme();
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <View style={{ gap: 10 }}>
      {rows.map((r) => (
        <View key={r.key}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
            <Text style={{ flex: 1, fontFamily: fonts.medium, fontSize: font.sm, color: c.ink }} numberOfLines={1}>{r.label}</Text>
            <Text style={{ fontFamily: fonts.semibold, fontSize: font.sm, color: c.ink }}>{r.value}</Text>
          </View>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: c.surfaceAlt, overflow: 'hidden' }}>
            <View style={{ height: 8, width: `${(r.value / max) * 100}%`, backgroundColor: c.primary, borderRadius: 4 }} />
          </View>
          {r.hint ? <Text style={{ fontFamily: fonts.regular, fontSize: font.xs, color: c.muted, marginTop: 2 }}>{r.hint}</Text> : null}
        </View>
      ))}
    </View>
  );
}

/**
 * Vertical bar chart. Tap a bar to read its exact value. Scrolls sideways
 * when there are many bars (e.g. 60 days of revenue).
 */
export function VBars({
  bars,
  height = 160,
  highlightKey,
  format = (v) => String(v),
}: {
  bars: { key: string; label: string; value: number; detail?: string }[];
  height?: number;
  highlightKey?: string;
  format?: (v: number) => string;
}) {
  const { c } = useTheme();
  const [sel, setSel] = useState<string | null>(null);
  const max = Math.max(1, ...bars.map((b) => b.value));
  const barW = bars.length > 24 ? 14 : bars.length > 12 ? 16 : 22;
  const chosen = bars.find((b) => b.key === sel);
  return (
    <View>
      <View style={{ minHeight: 22, marginBottom: space.sm }}>
        {chosen ? (
          <Text style={{ fontFamily: fonts.semibold, fontSize: font.sm, color: c.ink }}>
            {chosen.label}: {format(chosen.value)}
            {chosen.detail ? <Text style={{ fontFamily: fonts.regular, color: c.muted }}> · {chosen.detail}</Text> : null}
          </Text>
        ) : (
          <Text style={{ fontFamily: fonts.regular, fontSize: font.xs, color: c.muted }}>Tap a bar to see its value</Text>
        )}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: height + 22 }}>
          {bars.map((b) => {
            const h = Math.max(2, (b.value / max) * height);
            const active = b.key === sel;
            const hl = b.key === highlightKey;
            return (
              <Pressable key={b.key} onPress={() => setSel(active ? null : b.key)} style={{ alignItems: 'center', width: barW }}>
                <View
                  style={{
                    width: barW,
                    height: h,
                    borderTopLeftRadius: radius.sm / 2,
                    borderTopRightRadius: radius.sm / 2,
                    backgroundColor: active ? c.ink : hl ? c.accent : c.primary,
                  }}
                />
                <Text style={{ fontFamily: fonts.regular, fontSize: 9, color: c.muted, marginTop: 4 }} numberOfLines={1}>{b.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}
