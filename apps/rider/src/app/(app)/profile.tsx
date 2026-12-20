import { useState } from 'react';
import { Image, Text, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { titleize } from '@mealdirect/core';
import { getMyAccountProfile, updateRiderProfile, uploadSelfie } from '@mealdirect/core/rider';
import { Badge, Button, Card, KV, Muted, Screen, Section, TextField, fonts, radius, space, useAction, useTheme, useToast } from '@mealdirect/ui';
import { Title } from '@/components/common';
import { rqk, useRider } from '@/lib/rider';
import { pickImage } from '@/lib/image';

export default function Profile() {
  const { c } = useTheme();
  const qc = useQueryClient();
  const toast = useToast();
  const { profile } = useRider();
  const account = useQuery({ queryKey: ['rider', 'account'], queryFn: getMyAccountProfile });
  const [name, setName] = useState(profile?.displayName ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [shooting, setShooting] = useState(false);

  const save = useAction(() => updateRiderProfile({ displayName: name.trim(), phone: phone.trim() }), {
    success: 'Profile saved.',
    onSuccess: (p) => qc.setQueryData(rqk.profile(), p),
  });

  const retake = async () => {
    setShooting(true);
    try {
      const img = await pickImage({ camera: true, aspect: [1, 1], maxBytes: 5 * 1024 * 1024 });
      if (!img) return;
      await uploadSelfie(img.uri, img.contentType);
      await qc.invalidateQueries({ queryKey: ['rider', 'account'] });
      toast.success('Selfie updated.');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Selfie upload failed.');
    } finally {
      setShooting(false);
    }
  };

  if (!profile) return null;
  return (
    <>
      <Title title="Profile" />
      <Screen>
        <Card>
          <View style={{ alignItems: 'center', gap: space.sm }}>
            {account.data?.avatarUrl ? (
              <Image source={{ uri: account.data.avatarUrl }} style={{ width: 110, height: 110, borderRadius: radius.pill }} />
            ) : (
              <View style={{ width: 110, height: 110, borderRadius: radius.pill, backgroundColor: c.primarySoft }} />
            )}
            <Text style={{ fontFamily: fonts.display, fontSize: 20, color: c.ink }}>{profile.displayName}</Text>
            <Badge status={profile.status} label={titleize(profile.status)} />
            <Muted style={{ textAlign: 'center' }}>Vendors use this selfie to know they are handing food to the right rider.</Muted>
            <Button small variant="secondary" title="Retake selfie" loading={shooting} onPress={() => void retake()} />
          </View>
        </Card>
        <Section title="Details">
          <Card>
            <View style={{ gap: space.md }}>
              <TextField label="Display name" value={name} onChangeText={setName} />
              <TextField label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
              {profile.gender ? <KV label="Gender" value={profile.gender} /> : null}
              <KV label="Account" value={profile.active ? 'Active' : 'Inactive'} />
              <Button title="Save" disabled={name.trim().length < 2 || !phone.trim()} loading={save.isPending} onPress={() => save.run()} />
            </View>
          </Card>
        </Section>
      </Screen>
    </>
  );
}
