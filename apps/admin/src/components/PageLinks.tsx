import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { fonts, font, radius, space, useTheme } from '@mealdirect/ui';
import type { AppPage } from '@/lib/routes';

/** One tappable page link with its icon in a tinted square. */
export function PageLink({ page, first, onNavigate }: { page: AppPage; first?: boolean; onNavigate?: () => void }) {
  const router = useRouter();
  const { c } = useTheme();
  const Icon = page.icon;
  return (
    <Pressable
      onPress={() => {
        onNavigate?.();
        router.push(page.route);
      }}
      android_ripple={{ color: c.primarySoft }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        paddingHorizontal: space.lg,
        paddingVertical: 12,
        borderTopWidth: first ? 0 : 1,
        borderTopColor: c.border,
        backgroundColor: c.surface,
      }}
    >
      <View style={{ width: 36, height: 36, borderRadius: radius.sm, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
        <Icon color={c.primaryText} size={19} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: fonts.semibold, fontSize: font.md, color: c.ink }}>{page.name}</Text>
        <Text style={{ fontFamily: fonts.regular, fontSize: font.xs, color: c.muted }}>{page.group}</Text>
      </View>
      <ChevronRight color={c.muted} size={18} />
    </Pressable>
  );
}
