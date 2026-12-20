import { useState } from 'react';
import { Share, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { formatKobo, koboToNaira, nairaToKobo } from '@mealdirect/core';
import { DEFAULT_MAX_SERVICE_FEE_KOBO, ORDER_CAP_KOBO } from '@mealdirect/core/admin';
import { Badge, Button, ButtonRow, Card, ErrorView, KV, Loading, Screen, Sheet, TextField, space, useAction } from '@mealdirect/ui';
import { useAdmin, useAdminApi } from '@/lib/admin';
import { ToggleRow } from '@/components/ToggleRow';
import { ZonesPanel } from '@/components/campus/ZonesPanel';
import { LocationsPanel } from '@/components/campus/LocationsPanel';
import { SlotsPanel } from '@/components/campus/SlotsPanel';

const CAMPUS_APP_URL = 'https://user.mealdirectly.com';

export default function CampusDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const api = useAdminApi();
  const { hasAnyRole } = useAdmin();
  const canEdit = hasAnyRole(['super_admin', 'operations_admin']);
  // No single-campus endpoint; resolve from the list (same as web).
  const q = useQuery({ queryKey: ['campuses'], queryFn: () => api.getCampuses({ limit: 100 }) });
  const campus = q.data?.data.find((x) => x.id === id);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: '', timezone: '', currency: '', countryCode: '', fee: '', active: true });
  const feeKobo = nairaToKobo(f.fee);
  const feeValid = Number.isFinite(feeKobo) && feeKobo >= 0 && feeKobo <= ORDER_CAP_KOBO;
  const save = useAction(
    () => api.updateCampus(id, { name: f.name, timezone: f.timezone, currency: f.currency, countryCode: f.countryCode, maxServiceFeeKobo: feeKobo, active: f.active }),
    { invalidate: [['campuses']], success: 'Campus updated.', onSuccess: () => setOpen(false) },
  );
  const link = campus?.slug ? `${CAMPUS_APP_URL}/${encodeURIComponent(campus.slug)}` : null;

  return (
    <>
      <Stack.Screen options={{ title: campus?.name ?? 'Campus' }} />
      {q.isLoading ? (
        <Loading />
      ) : q.isError ? (
        <ErrorView error={q.error} onRetry={() => void q.refetch()} />
      ) : !campus ? (
        <ErrorView error={new Error('Campus not found.')} />
      ) : (
        <Screen refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
          <Card>
            <View style={{ alignItems: 'flex-end', marginBottom: 4 }}>
              <Badge status={campus.active ? 'active' : 'inactive'} />
            </View>
            <KV label="Slug" value={campus.slug ?? '—'} />
            <KV label="Timezone" value={campus.timezone ?? '—'} />
            <KV label="Currency" value={campus.currency ?? '—'} />
            <KV label="Country" value={campus.countryCode ?? '—'} />
            <KV label="Takeaway fee cap" value={formatKobo(campus.maxServiceFeeKobo ?? DEFAULT_MAX_SERVICE_FEE_KOBO)} />
            <KV label="Campus link" value={link ?? '—'} />
            <ButtonRow>
              {link ? <Button small variant="secondary" title="Share link" onPress={() => void Share.share({ message: link })} /> : null}
              {canEdit ? (
                <Button
                  small
                  variant="secondary"
                  title="Edit campus"
                  onPress={() => {
                    setF({
                      name: campus.name,
                      timezone: campus.timezone ?? '',
                      currency: campus.currency ?? '',
                      countryCode: campus.countryCode ?? '',
                      fee: String(koboToNaira(campus.maxServiceFeeKobo ?? DEFAULT_MAX_SERVICE_FEE_KOBO)),
                      active: campus.active,
                    });
                    setOpen(true);
                  }}
                />
              ) : null}
            </ButtonRow>
          </Card>
          <View style={{ height: space.md }} />
          <ZonesPanel campusId={id} canEdit={canEdit} />
          <LocationsPanel campusId={id} canEdit={canEdit} />
          <SlotsPanel campusId={id} canEdit={canEdit} />
        </Screen>
      )}
      <Sheet
        visible={open}
        onClose={() => setOpen(false)}
        title="Edit campus"
        footer={
          <>
            <Button title="Cancel" variant="secondary" onPress={() => setOpen(false)} style={{ flex: 1 }} />
            <Button title="Save" disabled={!feeValid} loading={save.isPending} onPress={() => save.run()} style={{ flex: 1 }} />
          </>
        }
      >
        <TextField label="Name" value={f.name} onChangeText={(v) => setF({ ...f, name: v })} />
        <TextField label="Timezone" value={f.timezone} onChangeText={(v) => setF({ ...f, timezone: v })} autoCapitalize="none" />
        <TextField label="Currency" value={f.currency} onChangeText={(v) => setF({ ...f, currency: v })} />
        <TextField label="Country code" value={f.countryCode} onChangeText={(v) => setF({ ...f, countryCode: v })} />
        <TextField
          label="Takeaway fee cap (₦)"
          value={f.fee}
          keyboardType="numeric"
          onChangeText={(v) => setF({ ...f, fee: v })}
          error={feeValid ? undefined : `Must be between ${formatKobo(0)} and ${formatKobo(ORDER_CAP_KOBO)}.`}
        />
        <ToggleRow label="Active" value={f.active} onChange={(v) => setF({ ...f, active: v })} />
      </Sheet>
    </>
  );
}
