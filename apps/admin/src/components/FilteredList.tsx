import { useState, type ReactElement, type ReactNode } from 'react';
import { View } from 'react-native';
import type { Query } from '@mealdirect/core';
import { Chips, PagedList, TextField, space, useDebounced, type Page } from '@mealdirect/ui';

/**
 * Search box + status chips over a cursor-paginated admin list. Every filter
 * goes into the query key, so changing one restarts paging from the top.
 */
export function FilteredList<T>({
  baseKey,
  fetch,
  params = {},
  statuses,
  statusParam = 'status',
  searchPlaceholder,
  renderItem,
  keyExtractor,
  emptyText,
  top,
}: {
  baseKey: string;
  fetch: (q: Query) => Promise<Page<T>>;
  params?: Query;
  statuses?: readonly string[];
  statusParam?: string;
  searchPlaceholder?: string;
  renderItem: (item: T) => ReactElement;
  keyExtractor: (item: T) => string;
  emptyText?: string;
  top?: ReactNode;
}) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const q = useDebounced(search.trim());
  const query: Query = { ...params, [statusParam]: status || undefined, search: q || undefined, limit: 30 };

  return (
    <PagedList<T>
      queryKey={[baseKey, query]}
      fetchPage={(cursor) => fetch({ ...query, cursor })}
      renderItem={renderItem}
      keyExtractor={keyExtractor}
      emptyText={emptyText}
      header={
        <View style={{ paddingTop: space.md }}>
          {top}
          {searchPlaceholder ? (
            <View style={{ paddingHorizontal: space.lg }}>
              <TextField
                value={search}
                onChangeText={setSearch}
                placeholder={searchPlaceholder}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="search"
                style={{ marginBottom: -space.sm }}
              />
            </View>
          ) : null}
          {statuses?.length ? <Chips options={statuses} value={status} onChange={setStatus} /> : null}
        </View>
      }
    />
  );
}
