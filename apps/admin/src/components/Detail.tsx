import { type ReactNode } from 'react';
import { Stack } from 'expo-router';
import { useQuery, type QueryKey } from '@tanstack/react-query';
import { ErrorView, Loading, Screen } from '@mealdirect/ui';

/** Fetches one record and renders loading / error / content with a header title. */
export function Detail<T>({
  title,
  queryKey,
  fetch,
  children,
}: {
  title: string;
  queryKey: QueryKey;
  fetch: () => Promise<{ data: T }>;
  children: (data: T, refetch: () => void) => ReactNode;
}) {
  const q = useQuery({ queryKey, queryFn: fetch });
  const data = q.data?.data;
  return (
    <>
      <Stack.Screen options={{ title }} />
      {q.isLoading ? (
        <Loading />
      ) : q.isError || !data ? (
        <ErrorView error={q.error} onRetry={() => q.refetch()} />
      ) : (
        <Screen refreshing={q.isRefetching} onRefresh={() => q.refetch()}>
          {children(data, () => void q.refetch())}
        </Screen>
      )}
    </>
  );
}

/** Simple list page with a header title (for stack routes, not tabs). */
export function ListPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <Stack.Screen options={{ title }} />
      {children}
    </>
  );
}
