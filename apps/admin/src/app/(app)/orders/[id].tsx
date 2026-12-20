import { Text } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { formatDate, formatDateTime, formatKobo, titleize } from '@mealdirect/core';
import { ORDER_STATUSES, type Order } from '@mealdirect/core/admin';
import { Badge, Button, ButtonRow, Card, KV, Muted, Section, useAction, usePrompt, fonts, useTheme } from '@mealdirect/ui';
import { useAdmin, useAdminApi } from '@/lib/admin';
import { Detail } from '@/components/Detail';
import { StatusPicker } from '@/components/StatusPicker';

export default function OrderDetail() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const api = useAdminApi();
  const { can, campusName } = useAdmin();
  const prompt = usePrompt();
  const invalidate = [['order', id], ['orders'], ['dashboard']];

  const note = useAction((text: string) => api.addOrderNote(id, { note: text }), { invalidate, success: 'Note added.' });
  const escalate = useAction((reason: string) => api.escalateOrder(id, { reason }), {
    invalidate: [...invalidate, ['escalations']],
    success: 'Order escalated.',
  });
  const cancel = useAction((reason: string) => api.cancelOrder(id, reason || undefined), { invalidate, success: 'Order cancelled.' });
  const transition = useAction((a: { status: string; reason?: string }) => api.transitionOrder(id, a.status, a.reason), {
    invalidate,
    success: 'Status updated.',
  });

  return (
    <Detail<Order> title="Order" queryKey={['order', id]} fetch={() => api.getOrder(id)}>
      {(o) => (
        <>
          <Card>
            <Text style={{ fontSize: 22, fontFamily: fonts.display, color: c.ink }}>#{o.orderNumber}</Text>
            <Muted style={{ marginBottom: 8 }}>{o.vendorDisplayName}</Muted>
            <Badge status={o.orderStatus} />
          </Card>

          <Section title="Details">
            <Card>
              <KV label="Total" value={formatKobo(o.totalKobo)} />
              <KV label="Campus" value={campusName(o.campusId)} />
              <KV label="Service date" value={formatDate(o.serviceDate)} />
              <KV label="Delivery" value={titleize(o.deliveryMode)} />
              {o.roomNumber ? <KV label="Room" value={o.roomNumber} /> : null}
              <KV label="Customer email" value={o.customerEmail ?? '—'} />
              <KV label="Customer phone" value={o.customerPhone ?? '—'} />
              <KV label="Payment ref" value={o.paymentReference ?? '—'} mono />
              <KV label="Created" value={formatDateTime(o.createdAt)} />
              <KV label="Updated" value={formatDateTime(o.updatedAt)} />
            </Card>
          </Section>

          {o.items?.length ? (
            <Section title={`Items (${o.items.length})`}>
              <Card>
                {o.items.map((it) => (
                  <KV
                    key={it.id}
                    label={`${it.quantity} × ${it.itemName}${it.soupName ? ` + ${it.soupName}` : ''}${it.customization ? ` (${it.customization})` : ''}`}
                    value={formatKobo(it.lineTotalKobo)}
                  />
                ))}
              </Card>
            </Section>
          ) : null}

          <Section title="Actions">
            <ButtonRow>
              {can('support.note') ? (
                <Button
                  title="Add note"
                  variant="secondary"
                  loading={note.isPending}
                  onPress={() => prompt({ title: 'Internal note', placeholder: 'Visible to admins only', required: true, onConfirm: note.run })}
                />
              ) : null}
              {can('support.escalate') ? (
                <Button
                  title="Escalate"
                  variant="secondary"
                  loading={escalate.isPending}
                  onPress={() => prompt({ title: 'Escalate order', placeholder: 'What went wrong?', required: true, onConfirm: escalate.run })}
                />
              ) : null}
              {can('order.cancel') ? (
                <Button
                  title="Cancel order"
                  variant="danger"
                  loading={cancel.isPending}
                  onPress={() =>
                    prompt({
                      title: `Cancel #${o.orderNumber}?`,
                      message: 'The backend decides refund handling. This cannot be undone.',
                      placeholder: 'Reason (optional)',
                      confirmLabel: 'Cancel order',
                      danger: true,
                      onConfirm: cancel.run,
                    })
                  }
                />
              ) : null}
            </ButtonRow>
            {can('order.transition') ? (
              <StatusPicker
                label="Change status"
                statuses={ORDER_STATUSES}
                current={o.orderStatus}
                loading={transition.isPending}
                onPick={(status) =>
                  prompt({
                    title: `Move to ${titleize(status)}?`,
                    placeholder: 'Reason (optional)',
                    confirmLabel: 'Change status',
                    onConfirm: (reason) => transition.run({ status, reason: reason || undefined }),
                  })
                }
              />
            ) : null}
          </Section>
        </>
      )}
    </Detail>
  );
}
