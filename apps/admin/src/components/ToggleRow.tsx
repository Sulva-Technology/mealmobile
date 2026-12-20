import { Text, View } from 'react-native';
import { Toggle, fonts, font, space, useTheme } from '@mealdirect/ui';

export function ToggleRow({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 10 }}>
      <Text style={{ flex: 1, fontFamily: fonts.regular, fontSize: font.sm, color: c.ink }}>{label}</Text>
      <Toggle value={value} onChange={onChange} />
    </View>
  );
}
