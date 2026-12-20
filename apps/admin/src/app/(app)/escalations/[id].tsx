import { Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { formatDateTime, shortId, titleize } from '@mealdirect/core';
import type { Escalation } from '@mealdirect/core/admin';
import { Badge, Button, ButtonRow, Card, KV, Section, useAction, usePrompt, fonts, useTheme } from '@mealdirect/ui';
import { useAdmin, useAdminApi } from '@/lib/admin';
import { Detail } from '@/components/Detail';

export default function EscalationDetail() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const api = useAdminApi();
  const router = useRouter();
  const { can, campusName, session } = useAdmin();
  const prompt = usePrompt();
  const invalidate = [['escalation', id], ['escalations'], ['dashboard']];

  const assign = useAction(() => api.assignEscalation(id, session!.userId), { invalidate, success: 'Assigned to you.' });
  const evidence = useAction(() => api.requestEscalationEvidence(id), { invalidate, success: 'Evidence requested.' });
  const resolve = useAction((resolution: string) => api.resolveEscalation(id, resolution), { invalidate, success: 'Escalation resolved.' });
  const refund = useAction(() => api.refundEscalation(id), {
    invalidate: [...invalidate, ['refunds']],
    success: 'Refund requested.',
  });

  return (
    <Detail<Escalation> title="Escalation" queryKey={['escalation', id]} fetch={() => api.getEscalation(id)}>
      {(e) => {
        const open = e.status === 'open' || e.status === 'investigating';
        return (
          <>
            <Card>
              <Text style={{ fontSize: 20, fontFamily: fonts.display, color: c.ink, marginBottom: 6 }}>{titleize(e.category)}</Text>
              <Badge status={e.status} />
              <Text style={{ fontSize: 15, color: c.ink, marginTop: 12, lineHeight: 22 }} selectable>
                {e.description}
              </Text>
            </Card>
            <Section title="Details">
              <Card>
                <KV label="Campus" value={campusName(e.campusId)} />
                <KV label="Order" value={shortId(e.orderId)} mono />
                <KV label="Assigned to" value={e.assignedAdminId ? (e.assignedAdminId === session?.userId ? 'You' : shortId(e.assignedAdminId)) : 'Unassigned'} />
                <KV label="Opened" value={formatDateTime(e.openedAt)} />
                {e.resolvedAt ? <KV label="Resolved" value={formatDateTime(e.resolvedAt)} /> : null}
                {e.resolution ? <KV label="Resolution" value={e.resolution} /> : null}
                {e.refundId ? <KV label="Refund" value={shortId(e.refundId)} mono /> : null}
              </Card>
              <ButtonRow>
                <Button title="Open order" variant="secondary" onPress={() => router.push(`/orders/${e.orderId}`)} />
                {e.refundId ? <Button title="Open refund" variant="secondary" onPress={() => router.push(`/refunds/${e.refundId}`)} /> : null}
              </ButtonRow>
            </Section>
            {open && can('support.resolve') ? (
              <Section title="Actions">
                <ButtonRow>
                  {e.assignedAdminId !== session?.userId ? (
                    <Button title="Assign to me" variant="secondary" loading={assign.isPending} onPress={() => assign.run()} />
                  ) : null}
                  <Button title="Request evidence" variant="secondary" loading={evidence.isPending} onPress={() => evidence.run()} />
                  {!e.refundId ? (
                    <Button
                      title="Refund"
                      variant="secondary"
                      loading={refund.isPending}
                      onPress={() =>
                        prompt({
                          title: 'Create refund for this escalation?',
                          message: 'A refund request is raised for finance to approve.',
                          noInput: true,
                          confirmLabel: 'Create refund',
                          onConfirm: () => refund.run(),
                        })
                      }
                    />
                  ) : null}
                  <Button
                    title="Resolve"
                    loading={resolve.isPending}
                    onPress={() => prompt({ title: 'Resolve escalation', placeholder: 'How was it resolved?', required: true, onConfirm: resolve.run })}
                  />
                </ButtonRow>
              </Section>
            ) : null}
          </>
        );
      }}
    </Detail>
  );
}
