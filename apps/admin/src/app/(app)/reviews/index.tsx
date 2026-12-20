import { useState } from 'react';
import { formatDate } from '@mealdirect/core';
import { REVIEW_STATUSES, type Review } from '@mealdirect/core/admin';
import { Badge, Button, SelectField, useAction } from '@mealdirect/ui';
import { useAdmin, useAdminApi } from '@/lib/admin';
import { FilteredList } from '@/components/FilteredList';
import { ListPage } from '@/components/Detail';
import { ItemCard } from '@/components/ItemCard';
import { CampusPicker } from '@/components/CampusPicker';

const stars = (n: number | null) => (n == null ? '—' : `${n}★`);

export default function Reviews() {
  const api = useAdminApi();
  const { scopeCampusId, campusName } = useAdmin();
  const [rating, setRating] = useState('');
  const moderate = useAction(({ id, next }: { id: string; next: 'approved' | 'rejected' }) => api.moderateReview(id, next), {
    invalidate: [['reviews']],
    success: 'Review moderated.',
  });
  return (
    <ListPage title="Reviews">
      <FilteredList<Review>
        baseKey="reviews"
        fetch={(q) => api.getReviews(q)}
        params={{ campusId: scopeCampusId ?? undefined, rating: rating || undefined }}
        statuses={REVIEW_STATUSES}
        filters={
          <>
            <CampusPicker />
            <SelectField label="Rating" value={rating} options={[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} stars` }))} onChange={setRating} allLabel="Any rating" />
          </>
        }
        emptyText="No reviews match these filters."
        keyExtractor={(r) => r.id}
        renderItem={(r) => (
          <ItemCard
            title={`Food ${stars(r.foodRating)} · Vendor ${stars(r.vendorRating)} · Delivery ${stars(r.deliveryRating)}`}
            subtitle={r.comment ?? 'No comment'}
            meta={`${formatDate(r.createdAt)} · ${campusName(r.campusId)}`}
            badges={<Badge status={r.moderationStatus} />}
            actions={
              <>
                <Button small variant="secondary" title="Approve" disabled={r.moderationStatus === 'approved'} onPress={() => moderate.run({ id: r.id, next: 'approved' })} />
                <Button small variant="danger" title="Reject" disabled={r.moderationStatus === 'rejected'} onPress={() => moderate.run({ id: r.id, next: 'rejected' })} />
              </>
            }
          />
        )}
      />
    </ListPage>
  );
}
