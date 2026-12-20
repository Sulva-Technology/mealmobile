import { useEffect, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { Camera } from 'lucide-react-native';
import { ApiError } from '@mealdirect/core';
import { PHONE_PATTERN, setDefaultLocation, toInternationalPhone, updateMe, uploadAvatar } from '@mealdirect/core/customer';
import { Button, Card, Muted, Screen, Section, SelectField, TextField, fonts, radius, space, useTheme, useToast } from '@mealdirect/ui';
import { Title } from '@/components/common';
import { cqk, useLocations, useMe } from '@/lib/customer';
import { pickImage } from '@/lib/image';

export default function Profile() {
  const { c } = useTheme();
  const qc = useQueryClient();
  const toast = useToast();
  const { profile, campusId } = useMe();
  const locations = useLocations(campusId);
  const [name, setName] = useState(profile?.displayName ?? '');
  const [phone, setPhone] = useState(profile?.phoneNumber ?? '');
  const [locationId, setLocationId] = useState(profile?.defaultLocationId ?? '');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    setName(profile?.displayName ?? '');
    setPhone(profile?.phoneNumber ?? '');
    setLocationId(profile?.defaultLocationId ?? '');
  }, [profile?.displayName, profile?.phoneNumber, profile?.defaultLocationId]);

  const save = async () => {
    const intl = toInternationalPhone(phone);
    if (name.trim().length < 2) return toast.error('Enter your name.');
    if (!PHONE_PATTERN.test(intl)) return toast.error('Enter a valid phone number.');
    setSaving(true);
    try {
      await updateMe({ displayName: name.trim(), phoneNumber: intl });
      if (locationId && locationId !== profile?.defaultLocationId) await setDefaultLocation(campusId, locationId);
      await qc.invalidateQueries({ queryKey: cqk.me() });
      toast.success('Profile saved.');
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Could not save.');
    } finally {
      setSaving(false);
    }
  };

  const changePhoto = async (camera: boolean) => {
    setUploading(true);
    try {
      const img = await pickImage({ camera, aspect: [1, 1], maxBytes: 2 * 1024 * 1024 });
      if (!img) return;
      await uploadAvatar(img.uri, img.contentType);
      await qc.invalidateQueries({ queryKey: cqk.me() });
      toast.success('Photo updated.');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not upload the photo.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <>
      <Title title="Profile" />
      <Screen>
        <View style={{ alignItems: 'center', marginBottom: space.lg }}>
          <Pressable onPress={() => void changePhoto(false)} accessibilityLabel="Change photo">
            {profile?.avatarUrl ? (
              <Image source={{ uri: profile.avatarUrl }} style={{ width: 96, height: 96, borderRadius: radius.pill }} />
            ) : (
              <View style={{ width: 96, height: 96, borderRadius: radius.pill, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontFamily: fonts.display, fontSize: 36, color: c.primaryText }}>{(name || 'M').slice(0, 1).toUpperCase()}</Text>
              </View>
            )}
          </Pressable>
          <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.sm }}>
            <Button title="Gallery" small variant="secondary" loading={uploading} onPress={() => void changePhoto(false)} />
            <Button title="Camera" small variant="secondary" icon={<Camera color={c.ink} size={14} />} disabled={uploading} onPress={() => void changePhoto(true)} />
          </View>
        </View>
        <Section title="Details">
          <Card>
            <TextField label="Full name" value={name} onChangeText={setName} />
            <TextField label="Phone number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
            <TextField label="Email" value={profile?.email ?? ''} editable={false} />
            <SelectField
              label="Default delivery spot"
              value={locationId}
              options={(locations.data ?? []).map((l) => ({ value: l.id, label: `${l.name} · ${l.zoneName}` }))}
              onChange={setLocationId}
            />
            <Muted>Checkout starts with this spot. You can still pick another one per order.</Muted>
          </Card>
        </Section>
        <Button title="Save" loading={saving} onPress={save} />
      </Screen>
    </>
  );
}
