import { useState, type ReactElement, type ReactNode } from 'react';
import { View } from 'react-native';
import type { Query } from '@mealdirect/core';
import { FilterBar, PagedList, SearchField, SelectField, space, useDebounced, type Page, type SelectOption } from '@mealdirect/ui';

/**
 * Search box + filter pills (status, dates, campus...) over a cursor-paginated
 * admin list. Every filter goes into the query key, so changing one restarts
 * paging from the top.
 */
export function FilteredList<T>({
  baseKey,
  fetch,
  params = {},
  statuses,
  statusParam = 'status',
  statusLabel = 'Status',
  searchPlaceholder,
  renderItem,
  keyExtractor,
  emptyText,
  top,
  filters,
  limit = 30,
}: {
  baseKey: string;
  fetch: (q: Query) => Promise<Page<T>>;
  params?: Query;
  statuses?: readonly (string | SelectOption)[];
  statusParam?: string;
  statusLabel?: string;
  searchPlaceholder?: string;
  renderItem: (item: T) => ReactElement;
  keyExtractor: (item: T) => string;
  emptyText?: string;
  /** Content above the search box (summary cards...). */
  top?: ReactNode;
  /** Extra pills in the filter row (DateField, CampusPicker, SelectField). */
  filters?: ReactNode;
  limit?: number;
}) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const q = useDebounced(search.trim());
  const query: Query = { ...params, [statusParam]: status || undefined, search: q || undefined, limit };
  const hasBar = !!filters || !!statuses?.length;

  return (
    <PagedList<T>
      queryKey={[baseKey, query]}
      fetchPage={(cursor) => fetch({ ...query, cursor })}
      renderItem={renderItem}
      keyExtractor={keyExtractor}
      emptyText={emptyText}
      header={
        <View style={{ paddingTop: space.md, paddingBottom: space.sm }}>
          {top}
          {searchPlaceholder ? (
            <View style={{ paddingHorizontal: space.lg }}>
              <SearchField value={search} onChangeText={setSearch} placeholder={searchPlaceholder} />
            </View>
          ) : null}
          {hasBar ? (
            <FilterBar>
              {filters}
              {statuses?.length ? (
                <SelectField label={statusLabel} value={status} options={statuses} onChange={setStatus} allLabel={`Any ${statusLabel.toLowerCase()}`} />
              ) : null}
            </FilterBar>
          ) : null}
        </View>
      }
    />
  );
}
