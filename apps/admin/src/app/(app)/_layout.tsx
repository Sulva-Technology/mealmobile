import { Stack } from 'expo-router';
import { View } from 'react-native';
import { ApiError } from '@mealdirect/core';
import { Button, ErrorView, Loading, colors, space, useAuth } from '@mealdirect/ui';
import { AdminProvider, useAdmin } from '@/lib/admin';

export default function AppLayout() {
  return (
    <AdminProvider>
      <SessionGate />
    </AdminProvider>
  );
}

/** Blocks the console until /admin/session confirms this account is an admin. */
function SessionGate() {
  const { session, isLoading, error, refetch } = useAdmin();
  const { logout } = useAuth();

  if (isLoading) return <Loading />;
  if (!session) {
    const notAdmin = error instanceof ApiError && (error.status === 403 || error.status === 401);
    return (
      <View style={{ flex: 1, backgroundColor: colors.canvas, justifyContent: 'center', padding: space.xl }}>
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
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: colors.white,
        headerTitleStyle: { fontWeight: '700' },
        contentStyle: { backgroundColor: colors.canvas },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
    </Stack>
  );
}
