import { Stack } from 'expo-router';
import { View } from 'react-native';
import { ApiError } from '@mealdirect/core';
import { Button, ErrorView, Loading, space, useAuth, useTheme } from '@mealdirect/ui';
import { useProfile } from '@/lib/vendor';
import { useHeaderOptions } from '@/components/common';
import { Onboarding } from '@/components/Onboarding';

/**
 * A signed-in account with no vendor record yet gets 403/404 on every vendor
 * route. Those accounts set up their store first, like the web /onboarding.
 */
export default function AppLayout() {
  const { c } = useTheme();
  const { logout } = useAuth();
  const header = useHeaderOptions();
  const { profile, isLoading, error, refetch } = useProfile();

  if (isLoading) return <Loading />;
  if (!profile) {
    const needsOnboarding = error instanceof ApiError && (error.status === 403 || error.status === 404);
    if (needsOnboarding) return <Onboarding onDone={() => void refetch()} />;
    return (
      <View style={{ flex: 1, backgroundColor: c.canvas, justifyContent: 'center', padding: space.xl }}>
        <ErrorView error={error ?? new Error('Could not load your store.')} onRetry={() => void refetch()} />
        <Button title="Sign out" variant="secondary" onPress={() => void logout()} />
      </View>
    );
  }

  return (
    <Stack screenOptions={{ ...header, contentStyle: { backgroundColor: c.canvas } }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
    </Stack>
  );
}
