import { Tabs } from 'expo-router';
import { LayoutDashboard, Menu, ShoppingBag, UtensilsCrossed } from 'lucide-react-native';
import { fonts, useTheme } from '@mealdirect/ui';
import { HeaderActions, useHeaderOptions } from '@/components/common';

export default function TabsLayout() {
  const { c } = useTheme();
  const header = useHeaderOptions();
  return (
    <Tabs
      screenOptions={{
        ...header,
        headerRight: () => <HeaderActions />,
        tabBarActiveTintColor: c.primaryText,
        tabBarInactiveTintColor: c.muted,
        tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.border, height: 62, paddingTop: 6 },
        tabBarLabelStyle: { fontFamily: fonts.semibold, fontSize: 11, marginBottom: 4 },
        sceneStyle: { backgroundColor: c.canvas },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home', headerTitle: 'Overview', tabBarIcon: ({ color, size }) => <LayoutDashboard color={color} size={size} /> }} />
      <Tabs.Screen name="orders" options={{ title: 'Orders', tabBarIcon: ({ color, size }) => <ShoppingBag color={color} size={size} /> }} />
      <Tabs.Screen name="menu" options={{ title: 'Menu', headerTitle: 'Menu items', tabBarIcon: ({ color, size }) => <UtensilsCrossed color={color} size={size} /> }} />
      <Tabs.Screen name="more" options={{ title: 'More', tabBarIcon: ({ color, size }) => <Menu color={color} size={size} /> }} />
    </Tabs>
  );
}
