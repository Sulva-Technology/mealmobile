import { Linking, Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { formatDateTime } from '@mealdirect/core';
import type { UserRecord } from '@mealdirect/core/admin';
import { Badge, Button, ButtonRow, Card, KV, Muted, Section, useAction, usePrompt, fonts, useTheme } from '@mealdirect/ui';
import { useAdmin, useAdminApi } from '@/lib/admin';
import { Detail } from '@/components/Detail';

export default function UserDetail() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const api = useAdminApi();
  const router = useRouter();
  const { can, campusName, isSuperAdmin, session } = useAdmin();
  const prompt = usePrompt();
  const invalidate = [['user', id], ['users']];
  const canManage = !!session && session.role !== 'read_only_admin';

  const suspend = useAction(() => api.suspendUser(id), { invalidate, success: 'User suspended.' });
  const activate = useAction(() => api.activateUser(id), { invalidate, success: 'User activated.' });
  const remove = useAction(() => api.deleteUser(id), {
    invalidate: [['users']],
    success: 'User removed.',
    onSuccess: () => router.back(),
  });
  const note = useAction((text: string) => api.addUserNote(id, { note: text }), { invalidate, success: 'Note added.' });
  const escalate = useAction((reason: string) => api.escalateUserIssue(id, { reason }), { invalidate: [...invalidate, ['escalations']], success: 'Issue escalated.' });
  const resolve = useAction((text: string) => api.markUserIssueResolved(id, { note: text || undefined }), { invalidate, success: 'Issue resolved.' });

  return (
    <Detail<UserRecord> title="User" queryKey={['user', id]} fetch={() => api.getUser(id)}>
      {(u) => (
        <>
          <Card>
            <Text style={{ fontSize: 22, fontFamily: fonts.display, color: c.ink }}>{u.displayName || 'Unnamed user'}</Text>
            <Muted style={{ marginBottom: 8 }}>{u.email ?? 'No email'}</Muted>
            <Badge status={u.accountStatus} />
          </Card>
          <Section title="Details">
            <Card>
              <KV label="Phone" value={u.phoneNumber ?? '—'} />
              <KV label="Default campus" value={campusName(u.defaultCampusId)} />
              <KV label="Joined" value={formatDateTime(u.createdAt)} />
              <KV label="User ID" value={u.id} mono />
            </Card>
            <ButtonRow>
              {u.phoneNumber ? <Button title="Call" variant="secondary" onPress={() => void Linking.openURL(`tel:${u.phoneNumber}`)} /> : null}
              {u.email ? <Button title="Email" variant="secondary" onPress={() => void Linking.openURL(`mailto:${u.email}`)} /> : null}
            </ButtonRow>
          </Section>
          <Section title="Support">
            <ButtonRow>
              {can('support.note') ? <Button title="Add note" variant="secondary" loading={note.isPending} onPress={() => prompt({ title: 'Internal note', required: true, onConfirm: note.run })} /> : null}
              {can('support.escalate') ? <Button title="Escalate issue" variant="secondary" loading={escalate.isPending} onPress={() => prompt({ title: 'Escalate user issue', placeholder: 'What is the issue?', required: true, onConfirm: escalate.run })} /> : null}
              {can('support.resolve') ? <Button title="Mark resolved" variant="secondary" loading={resolve.isPending} onPress={() => prompt({ title: 'Resolve user issue', placeholder: 'Note (optional)', onConfirm: resolve.run })} /> : null}
            </ButtonRow>
          </Section>
          {canManage ? (
            <Section title="Account">
              <ButtonRow>
                {u.accountStatus === 'active' ? (
                  <Button
                    title="Suspend"
                    variant="danger"
                    loading={suspend.isPending}
                    onPress={() => prompt({ title: 'Suspend this user?', message: 'They will not be able to sign in or order.', noInput: true, danger: true, confirmLabel: 'Suspend', onConfirm: () => suspend.run() })}
                  />
                ) : (
                  <Button title="Activate" loading={activate.isPending} onPress={() => activate.run()} />
                )}
                {isSuperAdmin ? (
                  <Button
                    title="Delete user"
                    variant="danger"
                    loading={remove.isPending}
                    onPress={() =>
                      prompt({
                        title: 'Delete this user?',
                        message: 'Users with order history are anonymized; others are deleted. This cannot be undone. Type DELETE to confirm.',
                        placeholder: 'DELETE',
                        required: true,
                        danger: true,
                        confirmLabel: 'Delete',
                        onConfirm: (t) => {
                          if (t === 'DELETE') remove.run();
                        },
                      })
                    }
                  />
                ) : null}
              </ButtonRow>
            </Section>
          ) : null}
        </>
      )}
    </Detail>
  );
}
