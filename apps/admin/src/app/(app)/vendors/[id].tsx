import { Text } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { formatDateTime, formatKobo } from '@mealdirect/core';
import type { Vendor } from '@mealdirect/core/admin';
import { Badge, Button, ButtonRow, Card, KV, Muted, Section, useAction, usePrompt, fonts, useTheme } from '@mealdirect/ui';
import { useAdmin, useAdminApi } from '@/lib/admin';
import { Detail } from '@/components/Detail';

export default function VendorDetail() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const api = useAdminApi();
  const { can, campusName } = useAdmin();
  const prompt = usePrompt();
  const invalidate = [['vendor', id], ['vendors']];
  const perf = useQuery({ queryKey: ['vendor', id, 'performance'], queryFn: () => api.getVendorPerformance(id) });
  const menu = useQuery({ queryKey: ['vendor', id, 'menu-items'], queryFn: () => api.getVendorMenuItems(id) });

  const approve = useAction(() => api.approveVendor(id), { invalidate, success: 'Vendor approved.' });
  const activate = useAction(() => api.activateVendor(id), { invalidate, success: 'Vendor activated.' });
  const suspend = useAction(() => api.suspendVendor(id), { invalidate, success: 'Vendor suspended.' });
  const toggleItem = useAction(
    (a: { itemId: string; active: boolean }) =>
      a.active ? api.deactivateVendorMenuItem(id, a.itemId) : api.activateVendorMenuItem(id, a.itemId),
    { invalidate: [['vendor', id, 'menu-items']], success: 'Menu item updated.' },
  );

  return (
    <Detail<Vendor> title="Vendor" queryKey={['vendor', id]} fetch={() => api.getVendor(id)}>
      {(v) => {
        const p = perf.data?.data;
        return (
          <>
            <Card>
              <Text style={{ fontSize: 22, fontFamily: fonts.display, color: c.ink }}>{v.displayName}</Text>
              <Muted style={{ marginBottom: 8 }}>{v.legalName}</Muted>
              <ButtonRow>
                <Badge status={v.status} />
                <Badge status={v.active ? 'active' : 'deactivated'} label={v.active ? 'Active' : 'Inactive'} />
              </ButtonRow>
            </Card>
            <Section title="Details">
              <Card>
                <KV label="Campus" value={campusName(v.campusId)} />
                <KV label="Phone" value={v.phone ?? '—'} />
                <KV label="Email" value={v.email ?? '—'} />
                <KV label="Slug" value={v.slug} mono />
                {v.description ? <KV label="Description" value={v.description} /> : null}
                <KV label="Joined" value={formatDateTime(v.createdAt)} />
              </Card>
            </Section>
            {p ? (
              <Section title="Performance">
                <Card>
                  <KV label="Orders" value={p.orderCount ?? 0} />
                  <KV label="Gross sales" value={formatKobo(p.grossSalesKobo)} />
                  <KV label="Reviews" value={p.reviewCount ?? 0} />
                  <KV label="Avg rating" value={p.averageVendorRating != null ? p.averageVendorRating.toFixed(1) : '—'} />
                </Card>
              </Section>
            ) : null}
            {can('vendor.approve') ? (
              <Section title="Actions">
                <ButtonRow>
                  {v.status !== 'approved' ? <Button title="Approve" loading={approve.isPending} onPress={() => approve.run()} /> : null}
                  {!v.active || v.status === 'suspended' ? <Button title="Activate" variant="secondary" loading={activate.isPending} onPress={() => activate.run()} /> : null}
                  {v.status !== 'suspended' ? (
                    <Button
                      title="Suspend"
                      variant="danger"
                      loading={suspend.isPending}
                      onPress={() =>
                        prompt({
                          title: `Suspend ${v.displayName}?`,
                          message: 'Customers will not be able to order from this vendor.',
                          noInput: true,
                          danger: true,
                          confirmLabel: 'Suspend',
                          onConfirm: () => suspend.run(),
                        })
                      }
                    />
                  ) : null}
                </ButtonRow>
              </Section>
            ) : null}
            {menu.data?.data.length ? (
              <Section title={`Menu (${menu.data.data.length})`}>
                <Card>
                  {menu.data.data.map((m) => (
                    <KV
                      key={m.id}
                      label={`${m.name}${m.categoryName ? ` · ${m.categoryName}` : ''}`}
                      value={
                        <ButtonRow>
                          <Text style={{ fontFamily: fonts.bold, color: c.ink }}>{formatKobo(m.priceKobo)}</Text>
                          {can('vendor.approve') ? (
                            <Text
                              onPress={() => toggleItem.run({ itemId: m.id, active: m.active })}
                              style={{ color: m.active ? c.success : c.danger, fontFamily: fonts.bold }}
                            >
                              {m.active ? 'On' : 'Off'}
                            </Text>
                          ) : (
                            <Badge status={m.active ? 'active' : 'deactivated'} label={m.active ? 'On' : 'Off'} />
                          )}
                        </ButtonRow>
                      }
                    />
                  ))}
                </Card>
                <Muted>Tap On/Off to toggle an item. Full menu editing stays on the web admin for now.</Muted>
              </Section>
            ) : null}
          </>
        );
      }}
    </Detail>
  );
}
