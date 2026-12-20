import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { titleize } from '@mealdirect/core';
import { colors, font, radius, space } from '@mealdirect/ui';

/** Collapsible grid of target statuses (current one disabled). */
export function StatusPicker({
  label,
  statuses,
  current,
  onPick,
  loading,
}: {
  label: string;
  statuses: readonly string[];
  current?: string;
  onPick: (status: string) => void;
  loading?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ marginTop: space.md }}>
      <Pressable onPress={() => setOpen((v) => !v)} style={s.toggle}>
        <Text style={s.toggleText}>{loading ? 'Updating…' : `${label} ${open ? '▲' : '▼'}`}</Text>
      </Pressable>
      {open ? (
        <View style={s.grid}>
          {statuses.map((st) => {
            const isCurrent = st === current;
            return (
              <Pressable
                key={st}
                disabled={isCurrent || loading}
                onPress={() => {
                  setOpen(false);
                  onPick(st);
                }}
                style={[s.option, isCurrent && s.current]}
              >
                <Text style={[s.optionText, isCurrent && { color: colors.muted }]}>{titleize(st)}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  toggle: { paddingVertical: space.md, paddingHorizontal: space.lg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  toggleText: { fontSize: font.md, fontWeight: '700', color: colors.ink, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.sm },
  option: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.primary, backgroundColor: colors.surface },
  current: { borderColor: colors.border, backgroundColor: colors.canvas },
  optionText: { fontSize: font.sm, fontWeight: '600', color: colors.primary },
});
