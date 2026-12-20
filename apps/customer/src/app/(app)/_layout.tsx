import { Stack } from 'expo-router';
import { View } from 'react-native';
import { Button, ErrorView, Loading, space, useAuth, useTheme } from '@mealdirect/ui';
import { useMe } from '@/lib/customer';
import { CartProvider } from '@/lib/cart';
import { useHeaderOptions } from '@/components/common';
import { Onboarding } from '@/components/Onboarding';

export default function AppLayout() {
  const { c } = useTheme();
  const { logout } = useAuth();
  const header = useHeaderOptions();
  const me = useMe();

  if (me.isLoading) return <Loading />;
  if (!me.profile) {
    return (
      <View style={{ flex: 1, backgroundColor: c.canvas, justifyContent: 'center', padding: space.xl }}>
        <ErrorView error={me.error ?? new Error('Could not load your account.')} onRetry={() => void me.refetch()} />
        <Button title="Sign out" variant="secondary" onPress={() => void logout()} />
      </View>
    );
  }
  if (!me.onboarded) return <Onboarding profile={me.profile} onDone={() => void me.refetch()} />;

  return (
    <CartProvider>
      <Stack screenOptions={{ ...header, contentStyle: { backgroundColor: c.canvas } }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack>
    </CartProvider>
  );
}
