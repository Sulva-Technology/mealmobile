import { type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { fonts, font, radius, space, useTheme } from '@mealdirect/ui';

/**
 * Card-style list item for rows that carry actions (approve, verify...),
 * so buttons sit with the record instead of on a separate screen.
 */
export function ItemCard({
  title,
  subtitle,
  meta,
  right,
  badges,
  children,
  actions,
  onPress,
}: {
  title: string;
  subtitle?: string | null;
  meta?: string | null;
  right?: string;
  badges?: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
  onPress?: () => void;
}) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      android_ripple={onPress ? { color: c.primarySoft } : undefined}
      style={{
        marginHorizontal: space.lg,
        marginBottom: space.md,
        padding: space.lg,
        borderRadius: radius.xl,
        backgroundColor: c.surface,
        borderWidth: 1,
        borderColor: c.border,
        overflow: 'hidden',
      }}
    >
      {badges ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>{badges}</View> : null}
      <View style={{ flexDirection: 'row', gap: space.md }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: fonts.semibold, fontSize: font.md, color: c.ink }} numberOfLines={2}>{title}</Text>
          {subtitle ? <Text style={{ fontFamily: fonts.regular, fontSize: font.sm, color: c.ink, marginTop: 3 }}>{subtitle}</Text> : null}
          {meta ? <Text style={{ fontFamily: fonts.regular, fontSize: font.xs, color: c.muted, marginTop: 4 }}>{meta}</Text> : null}
        </View>
        {right ? <Text style={{ fontFamily: fonts.display, fontSize: font.lg, color: c.ink }}>{right}</Text> : null}
      </View>
      {children}
      {actions ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.md }}>{actions}</View> : null}
    </Pressable>
  );
}
