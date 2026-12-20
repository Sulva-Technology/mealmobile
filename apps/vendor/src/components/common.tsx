import { type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useQuery, type QueryKey } from '@tanstack/react-query';
import { Bell } from 'lucide-react-native';
import { ErrorView, Loading, Screen, useTheme } from '@mealdirect/ui';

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

export function HeaderActions() {
  const router = useRouter();
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', marginRight: 8 }}>
      <Pressable accessibilityLabel="Notifications" onPress={() => router.push('/notifications')} hitSlop={6} style={{ padding: 8 }}>
        <Bell color={c.ink} size={22} />
      </Pressable>
    </View>
  );
}

/** Loads one record and renders loading / error / content under a header title. */
export function DetailScreen<T>({
  title,
  queryKey,
  fetch,
  children,
}: {
  title: string;
  queryKey: QueryKey;
  fetch: () => Promise<T>;
  children: (data: T, refetch: () => void) => ReactNode;
}) {
  const q = useQuery({ queryKey, queryFn: fetch });
  return (
    <>
      <Stack.Screen options={{ title }} />
      {q.isLoading ? (
        <Loading />
      ) : q.isError || !q.data ? (
        <ErrorView error={q.error} onRetry={() => q.refetch()} />
      ) : (
        <Screen refreshing={q.isRefetching} onRefresh={() => q.refetch()}>
          {children(q.data, () => void q.refetch())}
        </Screen>
      )}
    </>
  );
}

export function Title({ title }: { title: string }) {
  return <Stack.Screen options={{ title }} />;
}
