import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Star } from 'lucide-react-native';
import { timeAgo } from '@mealdirect/core';
import { qk, reviewsApi, type VendorReview } from '@mealdirect/core/vendor';
import { Card, Chips, Empty, ErrorView, Loading, Muted, Screen, Stat, StatGrid, fonts, space, useTheme } from '@mealdirect/ui';
import { Title } from '@/components/common';

const rating = (r: VendorReview) => r.foodRating ?? r.vendorRating ?? null;

export default function Reviews() {
  const { c } = useTheme();
  const [stars, setStars] = useState('');
  const q = useQuery({ queryKey: qk.reviews(), queryFn: reviewsApi.list });
  const all = useMemo(() => (q.data ?? []).filter((r) => r.moderationStatus !== 'rejected'), [q.data]);
  const rated = all.filter((r) => rating(r) != null);
  const avg = rated.length ? rated.reduce((s, r) => s + (rating(r) ?? 0), 0) / rated.length : 0;
  const rows = [...all].filter((r) => !stars || String(rating(r)) === stars).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <>
      <Title title="Reviews" />
      <Screen refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
        <StatGrid>
          <Stat label="Average" value={rated.length ? avg.toFixed(1) : '—'} hint="out of 5" />
          <Stat label="Reviews" value={all.length} />
        </StatGrid>
        <Chips options={['5', '4', '3', '2', '1']} value={stars} onChange={setStars} />
        {q.isLoading ? (
          <Loading />
        ) : q.isError ? (
          <ErrorView error={q.error} onRetry={() => void q.refetch()} />
        ) : rows.length === 0 ? (
          <Empty text="No reviews yet." />
        ) : (
          <View style={{ gap: space.sm }}>
            {rows.map((r) => {
              const n = rating(r) ?? 0;
              return (
                <Card key={r.id}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <View style={{ flexDirection: 'row', gap: 2 }}>
                      {[1, 2, 3, 4, 5].map((i) => (
                        <Star key={i} size={16} color={c.accent} fill={i <= n ? c.accent : 'transparent'} />
                      ))}
                    </View>
                    <Muted>{timeAgo(r.createdAt)}</Muted>
                  </View>
                  {r.menuItemName ? <Text style={{ fontFamily: fonts.semibold, color: c.ink, marginTop: 6 }}>{r.menuItemName}</Text> : null}
                  {r.comment ? <Text style={{ fontFamily: fonts.regular, color: c.ink, marginTop: 4, fontSize: 15 }}>{r.comment}</Text> : <Muted>No comment.</Muted>}
                  <Muted style={{ marginTop: 6 }}>
                    {r.orderNumber ? `Order #${r.orderNumber}` : ''}
                    {r.deliveryRating ? ` · Delivery ${r.deliveryRating}/5` : ''}
                    {r.moderationStatus === 'pending' ? ' · Awaiting moderation' : ''}
                  </Muted>
                </Card>
              );
            })}
          </View>
        )}
      </Screen>
    </>
  );
}
