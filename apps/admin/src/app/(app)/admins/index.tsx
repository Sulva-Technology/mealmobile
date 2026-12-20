import { useState } from 'react';
import { Stack } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react-native';
import { formatDate, titleize } from '@mealdirect/core';
import type { AdminRole } from '@mealdirect/core/admin';
import {
  Badge, Button, Card, Empty, ErrorView, Loading, Muted, Screen, SelectField, Sheet, TextField, space, useAction, usePrompt, useTheme, useToast,
} from '@mealdirect/ui';
import { View } from 'react-native';
import { useAdmin, useAdminApi } from '@/lib/admin';
import { ItemCard } from '@/components/ItemCard';

const ROLES: { value: AdminRole; label: string }[] = [
  { value: 'campus_admin', label: 'Campus Admin' },
  { value: 'finance_admin', label: 'Finance Admin' },
  { value: 'operations_admin', label: 'Operations Admin' },
  { value: 'support_admin', label: 'Support Admin' },
  { value: 'read_only_admin', label: 'Read-only Admin' },
  { value: 'super_admin', label: 'Super Admin' },
];

export default function Admins() {
  const api = useAdminApi();
  const toast = useToast();
  const prompt = usePrompt();
  const { c } = useTheme();
  const { isSuperAdmin, campuses, campusName } = useAdmin();
  const q = useQuery({ queryKey: ['admin-memberships'], queryFn: () => api.getAdminMemberships(), enabled: isSuperAdmin });
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<AdminRole>('campus_admin');
  const [campusId, setCampusId] = useState('');
  const invalidate = [['admin-memberships']];

  const grant = useAction(() => api.createAdminMembership({ email: email.trim(), role, campusId: role === 'campus_admin' ? campusId : undefined }), {
    invalidate,
    onSuccess: (res) => {
      toast.success(res.data?.invited ? `Invite sent to ${email.trim()}.` : 'Admin added. They should sign out and back in.');
      setOpen(false);
      setEmail('');
    },
  });
  const revoke = useAction((id: string) => api.revokeAdminMembership(id), { invalidate, success: 'Membership revoked.' });
  const activate = useAction((id: string) => api.activateAdminMembership(id), { invalidate, success: 'Membership activated.' });
  const valid = /^\S+@\S+\.\S+$/.test(email.trim()) && (role !== 'campus_admin' || !!campusId);

  return (
    <>
      <Stack.Screen options={{ title: 'Administrators' }} />
      {!isSuperAdmin ? (
        <Screen>
          <Card>
            <Muted>Only super admins can manage admin memberships.</Muted>
          </Card>
        </Screen>
      ) : (
        <Screen padded={false} refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
          <View style={{ padding: space.lg }}>
            <Button title="Add admin" icon={<Plus color={c.white} size={18} />} onPress={() => setOpen(true)} />
          </View>
          {q.isLoading ? (
            <Loading />
          ) : q.isError ? (
            <ErrorView error={q.error} onRetry={() => void q.refetch()} />
          ) : !q.data?.data.length ? (
            <Empty text="No admin memberships." />
          ) : (
            q.data.data.map((m) => (
              <ItemCard
                key={m.id}
                title={m.email ?? m.displayName ?? m.userId}
                meta={`${m.campusId ? campusName(m.campusId) : 'Global'} · granted ${formatDate(m.grantedAt)}`}
                badges={
                  <>
                    <Badge label={titleize(m.role)} tone={m.role === 'super_admin' ? 'info' : 'neutral'} />
                    <Badge label={m.active ? 'Active' : 'Revoked'} tone={m.active ? 'success' : 'danger'} />
                  </>
                }
                actions={
                  m.active ? (
                    <Button
                      small
                      variant="danger"
                      title="Revoke"
                      onPress={() =>
                        prompt({ title: 'Revoke admin access?', message: m.email ?? m.userId, noInput: true, danger: true, confirmLabel: 'Revoke', onConfirm: () => revoke.run(m.id) })
                      }
                    />
                  ) : (
                    <Button small variant="secondary" title="Activate" onPress={() => activate.run(m.id)} />
                  )
                }
              />
            ))
          )}
        </Screen>
      )}
      <Sheet
        visible={open}
        onClose={() => setOpen(false)}
        title="Add admin by email"
        footer={
          <>
            <Button title="Cancel" variant="secondary" onPress={() => setOpen(false)} style={{ flex: 1 }} />
            <Button title="Add admin" disabled={!valid} loading={grant.isPending} onPress={() => grant.run()} style={{ flex: 1 }} />
          </>
        }
      >
        <TextField label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} />
        <Muted style={{ marginTop: -6, marginBottom: space.md }}>Existing accounts get the role straight away. New emails get an invite to set a password.</Muted>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          <SelectField label="Role" value={role} options={ROLES} onChange={(v) => setRole(v as AdminRole)} />
          {role === 'campus_admin' ? (
            <SelectField label="Campus" value={campusId} options={campuses.map((x) => ({ value: x.id, label: x.name }))} onChange={setCampusId} allLabel="Select campus" />
          ) : null}
        </View>
      </Sheet>
    </>
  );
}
