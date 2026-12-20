import { Tabs } from 'expo-router';
import { Home, ReceiptText, ShoppingBag, UserRound } from 'lucide-react-native';
import { fonts, useTheme } from '@mealdirect/ui';
import { HeaderActions, useHeaderOptions } from '@/components/common';
import { useCart } from '@/lib/cart';

export default function TabsLayout() {
  const { c } = useTheme();
  const header = useHeaderOptions();
  const { count } = useCart();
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
      <Tabs.Screen name="index" options={{ title: 'Home', headerTitle: 'Meal Direct', tabBarIcon: ({ color, size }) => <Home color={color} size={size} /> }} />
      <Tabs.Screen name="orders" options={{ title: 'Orders', headerTitle: 'My orders', tabBarIcon: ({ color, size }) => <ReceiptText color={color} size={size} /> }} />
      <Tabs.Screen
        name="cart"
        options={{
          title: 'Cart',
          headerTitle: 'Your cart',
          tabBarBadge: count ? count : undefined,
          tabBarBadgeStyle: { backgroundColor: c.accent, color: c.white, fontFamily: fonts.bold, fontSize: 11 },
          tabBarIcon: ({ color, size }) => <ShoppingBag color={color} size={size} />,
        }}
      />
      <Tabs.Screen name="account" options={{ title: 'Account', tabBarIcon: ({ color, size }) => <UserRound color={color} size={size} /> }} />
    </Tabs>
  );
}
