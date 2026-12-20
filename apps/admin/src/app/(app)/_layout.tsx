import { Stack } from 'expo-router';
import { View } from 'react-native';
import { ApiError } from '@mealdirect/core';
import { Button, ErrorView, Loading, space, useAuth, useTheme } from '@mealdirect/ui';
import { AdminProvider, useAdmin } from '@/lib/admin';
import { useHeaderOptions } from '@/components/HeaderActions';

export default function AppLayout() {
  return (
    <AdminProvider>
      <SessionGate />
    </AdminProvider>
  );
}

/** Blocks the console until /admin/session confirms this account is an admin. */
function SessionGate() {
  const { c } = useTheme();
  const { session, isLoading, error, refetch } = useAdmin();
  const { logout } = useAuth();
  const header = useHeaderOptions();

  if (isLoading) return <Loading />;
  if (!session) {
    const notAdmin = error instanceof ApiError && (error.status === 403 || error.status === 401);
    return (
      <View style={{ flex: 1, backgroundColor: c.canvas, justifyContent: 'center', padding: space.xl }}>
        <ErrorView
          error={notAdmin ? new Error('This account does not have admin access.') : error ?? new Error('Could not load your admin session.')}
          onRetry={notAdmin ? undefined : refetch}
        />
        <Button title="Sign out" variant="secondary" onPress={() => void logout()} />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        ...header,
        contentStyle: { backgroundColor: c.canvas },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="find" options={{ presentation: 'modal', headerShown: false, animation: 'slide_from_bottom' }} />
    </Stack>
  );
}
