import { useEffect, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Store } from 'lucide-react-native';
import { formatKobo, nairaToKobo, titleize } from '@mealdirect/core';
import { profileApi, qk, uploadToSignedUrl, type DeliveryMode, type VendorProfile } from '@mealdirect/core/vendor';
import {
  Badge, Button, Card, ErrorView, KV, Loading, Muted, Screen, Section, Segmented, Sheet, TextField, fonts, radius, space, useAction,
  useTheme, useToast,
} from '@mealdirect/ui';
import { Title } from '@/components/common';
import { useProfile, useVendorRole } from '@/lib/vendor';
import { pickImage } from '@/lib/image';

export default function Settings() {
  const { profile, isLoading, error, refetch } = useProfile();
  const { isOwner, isLoading: roleLoading } = useVendorRole();
  return (
    <>
      <Title title="Store settings" />
      {isLoading || roleLoading ? (
        <Loading />
      ) : !profile ? (
        <ErrorView error={error} onRetry={() => void refetch()} />
      ) : (
        <Screen>
          {!isOwner ? <Muted style={{ marginBottom: space.md }}>You are signed in as staff. Only the store owner can change these settings.</Muted> : null}
          <ProfileCard profile={profile} canEdit={isOwner} />
          <FeeCard profile={profile} canEdit={isOwner} />
          <PayoutCard canEdit={isOwner} />
        </Screen>
      )}
    </>
  );
}

function ProfileCard({ profile: p, canEdit }: { profile: VendorProfile; canEdit: boolean }) {
  const { c } = useTheme();
  const qc = useQueryClient();
  const toast = useToast();
  const [displayName, setDisplayName] = useState(p.displayName);
  const [phone, setPhone] = useState(p.phone ?? '');
  const [description, setDescription] = useState(p.description ?? '');
  const [kitchen, setKitchen] = useState(p.kitchenLocation ?? '');
  const [mode, setMode] = useState<DeliveryMode>(p.defaultDeliveryMode);
  const [uploading, setUploading] = useState(false);

  const save = useAction(
    () =>
      profileApi.update({
        displayName: displayName.trim(),
        phone: phone.trim() || null,
        description: description.trim() || null,
        kitchenLocation: kitchen.trim() || null,
        defaultDeliveryMode: mode,
      }),
    { invalidate: [qk.profile()], success: 'Store profile saved.' },
  );

  const uploadLogo = async () => {
    if (uploading) return;
    try {
      const img = await pickImage({ aspect: [1, 1], maxBytes: 2 * 1024 * 1024 });
      if (!img) return;
      setUploading(true);
      const target = await profileApi.requestLogoUploadUrl({ contentType: img.contentType, sizeBytes: img.sizeBytes });
      await uploadToSignedUrl('Logo', target.uploadUrl, img.uri, img.contentType);
      const updated = await profileApi.confirmLogo({ key: target.key });
      qc.setQueryData(qk.profile(), updated);
      toast.success('Logo updated.');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Logo upload failed.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <Section title="Store profile">
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.md }}>
          <Pressable disabled={!canEdit} onPress={() => void uploadLogo()}>
            {p.logoUrl ? (
              <Image source={{ uri: p.logoUrl }} style={{ width: 64, height: 64, borderRadius: radius.md, backgroundColor: c.surfaceAlt }} />
            ) : (
              <View style={{ width: 64, height: 64, borderRadius: radius.md, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                <Store color={c.primaryText} size={26} />
              </View>
            )}
          </Pressable>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ fontFamily: fonts.semibold, color: c.ink, fontSize: 16 }}>{p.legalName}</Text>
            <Badge status={p.status} label={titleize(p.status)} />
          </View>
          {canEdit ? <Button small variant="secondary" title={uploading ? 'Uploading…' : 'Logo'} loading={uploading} onPress={() => void uploadLogo()} /> : null}
        </View>
        <View style={{ gap: space.md }}>
          <TextField label="Display name" value={displayName} onChangeText={setDisplayName} editable={canEdit} />
          <TextField label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" editable={canEdit} />
          <TextField label="Kitchen location" value={kitchen} onChangeText={setKitchen} editable={canEdit} placeholder="Where riders collect food" />
          <TextField label="Description" value={description} onChangeText={setDescription} multiline editable={canEdit} />
          <View style={{ gap: 6 }}>
            <Text style={{ fontFamily: fonts.medium, color: c.muted, fontSize: 13 }}>Who delivers by default</Text>
            <Segmented<DeliveryMode>
              value={mode}
              onChange={(v) => canEdit && setMode(v)}
              options={[
                { value: 'meal_direct_rider', label: 'Meal Direct rider' },
                { value: 'vendor_delivery', label: 'I deliver' },
              ]}
            />
          </View>
          {canEdit ? <Button title="Save profile" disabled={!displayName.trim()} loading={save.isPending} onPress={() => save.run()} /> : null}
        </View>
      </Card>
    </Section>
  );
}

function FeeCard({ profile: p, canEdit }: { profile: VendorProfile; canEdit: boolean }) {
  const override = p.serviceFeeKobo != null;
  const [useDefault, setUseDefault] = useState(!override);
  const [naira, setNaira] = useState(override ? String((p.serviceFeeKobo as number) / 100) : '');
  useEffect(() => {
    setUseDefault(p.serviceFeeKobo == null);
    setNaira(p.serviceFeeKobo != null ? String(p.serviceFeeKobo / 100) : '');
  }, [p.serviceFeeKobo]);
  const invalid = !useDefault && (naira.trim() === '' || Number.isNaN(Number(naira)) || Number(naira) < 0);
  const save = useAction(() => profileApi.update({ serviceFeeKobo: useDefault ? null : nairaToKobo(naira) }), {
    invalidate: [qk.profile()],
    success: 'Takeaway fee saved.',
  });
  return (
    <Section title="Takeaway / packaging fee">
      <Card>
        <Muted style={{ marginBottom: space.md }}>Charged per order to cover packaging. Keep the default unless you need your own rate.</Muted>
        <KV label="Current" value={override ? formatKobo(p.serviceFeeKobo) : 'Default (₦200)'} />
        {canEdit ? (
          <View style={{ gap: space.md, marginTop: space.sm }}>
            <Segmented<'default' | 'custom'>
              value={useDefault ? 'default' : 'custom'}
              onChange={(v) => setUseDefault(v === 'default')}
              options={[
                { value: 'default', label: 'Use default' },
                { value: 'custom', label: 'My own fee' },
              ]}
            />
            {!useDefault ? (
              <TextField label="Fee per order (₦)" value={naira} onChangeText={(v) => setNaira(v.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad" placeholder="e.g. 150" />
            ) : null}
            <Button title="Save fee" disabled={invalid} loading={save.isPending} onPress={() => save.run()} />
          </View>
        ) : null}
      </Card>
    </Section>
  );
}

function PayoutCard({ canEdit }: { canEdit: boolean }) {
  const q = useQuery({ queryKey: qk.payoutAccount(), queryFn: profileApi.getPayoutAccount });
  const [open, setOpen] = useState(false);
  const acct = q.data;
  return (
    <Section title="Payout account">
      <Card>
        {q.isLoading ? (
          <Loading />
        ) : acct ? (
          <>
            <KV label="Bank" value={acct.bankName} />
            <KV label="Account name" value={acct.accountName} />
            <KV label="Account number" value={acct.maskedAccountNumber} mono />
            <KV label="Verified" value={acct.verifiedAt ? 'Yes' : 'Not yet'} />
          </>
        ) : (
          <Muted>No payout account yet. Add one so Meal Direct can pay you.</Muted>
        )}
        {canEdit ? (
          <View style={{ marginTop: space.md }}>
            <Button title={acct ? 'Change account' : 'Add payout account'} variant={acct ? 'secondary' : 'primary'} onPress={() => setOpen(true)} />
          </View>
        ) : null}
      </Card>
      {open ? <PayoutSheet onClose={() => setOpen(false)} /> : null}
    </Section>
  );
}

function PayoutSheet({ onClose }: { onClose: () => void }) {
  const [bankName, setBankName] = useState('');
  const [bankCode, setBankCode] = useState('');
  const [accountName, setAccountName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const valid = bankName.trim() && accountName.trim() && accountNumber.trim().length >= 6;
  const save = useAction(
    () =>
      profileApi.updatePayoutAccount({
        bankName: bankName.trim(),
        bankCode: bankCode.trim() || undefined,
        accountName: accountName.trim(),
        accountNumber: accountNumber.trim(),
      }),
    { invalidate: [qk.payoutAccount(), qk.withdrawalBalance()], success: 'Payout account saved.', onSuccess: onClose },
  );
  return (
    <Sheet
      visible
      onClose={onClose}
      title="Payout account"
      footer={
        <>
          <Button title="Cancel" variant="secondary" onPress={onClose} style={{ flex: 1 }} />
          <Button title="Save" disabled={!valid} loading={save.isPending} onPress={() => save.run()} style={{ flex: 1 }} />
        </>
      }
    >
      <View style={{ gap: space.md }}>
        <TextField label="Bank name" value={bankName} onChangeText={setBankName} placeholder="e.g. GTBank" />
        <TextField label="Bank code (optional)" value={bankCode} onChangeText={(v) => setBankCode(v.replace(/[^0-9]/g, ''))} keyboardType="number-pad" />
        <TextField label="Account name" value={accountName} onChangeText={setAccountName} />
        <TextField label="Account number" value={accountNumber} onChangeText={(v) => setAccountNumber(v.replace(/[^0-9]/g, ''))} keyboardType="number-pad" maxLength={10} />
        <Muted>Double check the number. Payouts go to this account.</Muted>
      </View>
    </Sheet>
  );
}
