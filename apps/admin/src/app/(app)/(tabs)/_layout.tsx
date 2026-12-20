import { Tabs } from 'expo-router';
import { CreditCard, LayoutDashboard, Menu, ShoppingCart } from 'lucide-react-native';
import { fonts, useTheme } from '@mealdirect/ui';
import { useAdmin } from '@/lib/admin';
import { HeaderActions, useHeaderOptions } from '@/components/HeaderActions';

const PAYMENT_ROLES = ['super_admin', 'finance_admin', 'support_admin', 'operations_admin', 'read_only_admin'] as const;

/** Bottom tabs match the web BottomNav: Home, Orders, Payments, Menu. */
export default function TabsLayout() {
  const { c } = useTheme();
  const header = useHeaderOptions();
  const { hasAnyRole } = useAdmin();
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
      <Tabs.Screen name="index" options={{ title: 'Home', headerTitle: 'Dashboard', tabBarIcon: ({ color, size }) => <LayoutDashboard color={color} size={size} /> }} />
      <Tabs.Screen name="orders" options={{ title: 'Orders', tabBarIcon: ({ color, size }) => <ShoppingCart color={color} size={size} /> }} />
      <Tabs.Screen
        name="payments"
        options={{
          title: 'Payments',
          href: hasAnyRole([...PAYMENT_ROLES]) ? undefined : null,
          tabBarIcon: ({ color, size }) => <CreditCard color={color} size={size} />,
        }}
      />
      <Tabs.Screen name="menu" options={{ title: 'Menu', tabBarIcon: ({ color, size }) => <Menu color={color} size={size} /> }} />
    </Tabs>
  );
}
