import { type ReactElement } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, View } from 'react-native';
import { useInfiniteQuery, type QueryKey } from '@tanstack/react-query';
import { Empty, ErrorView, Loading } from './components';
import { space } from './theme';
import { useTheme } from './ThemeProvider';

export type Page<T> = { data: T[]; pagination?: { hasMore?: boolean; nextCursor?: string } };

/**
 * Cursor-paginated list: pull to refresh, loads the next page near the end.
 * `queryKey` must include every filter so changing one starts from page 1.
 */
export function PagedList<T>({
  queryKey,
  fetchPage,
  renderItem,
  keyExtractor,
  header,
  emptyText = 'Nothing here yet.',
  enabled = true,
}: {
  queryKey: QueryKey;
  fetchPage: (cursor?: string) => Promise<Page<T>>;
  renderItem: (item: T) => ReactElement;
  keyExtractor: (item: T) => string;
  header?: ReactElement;
  emptyText?: string;
  enabled?: boolean;
}) {
  const { c } = useTheme();
  const q = useInfiniteQuery({
    queryKey,
    enabled,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => fetchPage(pageParam),
    getNextPageParam: (last) => (last.pagination?.hasMore && last.pagination.nextCursor ? last.pagination.nextCursor : undefined),
  });
  const items = q.data?.pages.flatMap((p) => p.data ?? []) ?? [];

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: c.canvas }}
      data={items}
      keyExtractor={keyExtractor}
      renderItem={({ item }) => renderItem(item)}
      ListHeaderComponent={header}
      ListEmptyComponent={
        q.isLoading ? <Loading /> : q.isError ? <ErrorView error={q.error} onRetry={() => q.refetch()} /> : <Empty text={emptyText} />
      }
      ListFooterComponent={
        q.isFetchingNextPage ? (
          <View style={{ padding: space.lg }}>
            <ActivityIndicator color={c.primaryText} />
          </View>
        ) : undefined
      }
      onEndReachedThreshold={0.4}
      onEndReached={() => {
        if (q.hasNextPage && !q.isFetchingNextPage) void q.fetchNextPage();
      }}
      refreshControl={
        <RefreshControl
          refreshing={q.isRefetching && !q.isFetchingNextPage}
          onRefresh={() => void q.refetch()}
          colors={[c.primary]}
          tintColor={c.primaryText}
          progressBackgroundColor={c.surface}
        />
      }
      keyboardShouldPersistTaps="handled"
    />
  );
}
