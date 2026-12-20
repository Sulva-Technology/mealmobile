import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Bell, Search } from 'lucide-react-native';
import { useTheme } from '@mealdirect/ui';

/** Header buttons on every main tab: find a page, notifications. */
export function HeaderActions() {
  const router = useRouter();
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 4, marginRight: 8 }}>
      <Pressable accessibilityLabel="Find a page" onPress={() => router.push('/find')} hitSlop={6} style={{ padding: 8 }}>
        <Search color={c.ink} size={22} />
      </Pressable>
      <Pressable accessibilityLabel="Notifications" onPress={() => router.push('/notifications')} hitSlop={6} style={{ padding: 8 }}>
        <Bell color={c.ink} size={22} />
      </Pressable>
    </View>
  );
}

/** Shared header look: light surface like the web topbar, Space Grotesk title. */
export function useHeaderOptions() {
  const { c } = useTheme();
  return {
    headerStyle: { backgroundColor: c.surface },
    headerTintColor: c.ink,
    headerTitleStyle: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 19, color: c.ink },
    headerShadowVisible: false,
  } as const;
}
