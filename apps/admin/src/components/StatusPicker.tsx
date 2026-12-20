import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { titleize } from '@mealdirect/core';
import { font, radius, space, fonts, makeStyles, useTheme } from '@mealdirect/ui';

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
  const { c } = useTheme();
  const s = useSStyles();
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
                <Text style={[s.optionText, isCurrent && { color: c.muted }]}>{titleize(st)}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const useSStyles = makeStyles((c) => ({
  toggle: { paddingVertical: space.md, paddingHorizontal: space.lg, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface },
  toggleText: { fontSize: font.md, fontFamily: fonts.bold, color: c.ink, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.sm },
  option: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: radius.pill, borderWidth: 1, borderColor: c.primary, backgroundColor: c.surface },
  current: { borderColor: c.border, backgroundColor: c.canvas },
  optionText: { fontSize: font.sm, fontFamily: fonts.semibold, color: c.primaryText },
}));
