import { Stack } from 'expo-router';
import { View } from 'react-native';
import { Button, ErrorView, Loading, space, useAuth, useTheme } from '@mealdirect/ui';
import { NeedsOnboarding, useRider } from '@/lib/rider';
import { LocationShareProvider } from '@/lib/location';
import { useHeaderOptions } from '@/components/common';
import { Onboarding } from '@/components/Onboarding';

export default function AppLayout() {
  const { c } = useTheme();
  const { logout } = useAuth();
  const header = useHeaderOptions();
  const { profile, isLoading, error, refetch, isVerified } = useRider();

  if (isLoading) return <Loading />;
  if (!profile) {
    if (error instanceof NeedsOnboarding) return <Onboarding onDone={() => void refetch()} />;
    return (
      <View style={{ flex: 1, backgroundColor: c.canvas, justifyContent: 'center', padding: space.xl }}>
        <ErrorView error={error ?? new Error('Could not load your rider profile.')} onRetry={() => void refetch()} />
        <Button title="Sign out" variant="secondary" onPress={() => void logout()} />
      </View>
    );
  }

  return (
    <LocationShareProvider active={isVerified && profile.available}>
      <Stack screenOptions={{ ...header, contentStyle: { backgroundColor: c.canvas } }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack>
    </LocationShareProvider>
  );
}
