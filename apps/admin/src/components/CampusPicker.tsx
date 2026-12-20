import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { colors, font, radius, space } from '@mealdirect/ui';
import { useAdmin } from '@/lib/admin';

/** Campus scope chips. Super admins switch campus; others see their own campus. */
export function CampusPicker() {
  const { isSuperAdmin, campuses, scopeCampusId, setScopeCampusId, campusName, session } = useAdmin();
  if (!isSuperAdmin) {
    if (!session?.campusId) return null;
    return <Text style={s.fixed}>Campus: {campusName(session.campusId)}</Text>;
  }
  const items: { id: string | null; name: string }[] = [{ id: null, name: 'All campuses' }, ...campuses.map((c) => ({ id: c.id, name: c.name }))];
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
      {items.map((c) => {
        const active = c.id === scopeCampusId;
        return (
          <Pressable key={c.id ?? 'all'} onPress={() => setScopeCampusId(c.id)} style={[s.chip, active && s.active]}>
            <Text style={[s.text, active && s.activeText]}>{c.name}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  row: { gap: space.sm, paddingBottom: space.md },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  active: { backgroundColor: colors.ink, borderColor: colors.ink },
  text: { fontSize: font.sm, fontWeight: '600', color: colors.ink },
  activeText: { color: colors.white },
  fixed: { fontSize: font.sm, color: colors.muted, marginBottom: space.md, fontWeight: '600' },
});
