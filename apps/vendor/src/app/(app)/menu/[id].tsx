import { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Camera, Plus } from 'lucide-react-native';
import { nairaToKobo } from '@mealdirect/core';
import {
  campusesApi, menuApi, qk, uploadToSignedUrl, type CreateMenuItemBody, type MenuItemSchedule, type VendorMenuItem,
} from '@mealdirect/core/vendor';
import {
  Button, ButtonRow, Card, ErrorView, Loading, Muted, Screen, Section, SelectField, TextField, Toggle, fonts, radius, space,
  useAction, useTheme, useToast,
} from '@mealdirect/ui';
import { LOCK_HINT, useProfile } from '@/lib/vendor';
import { pickImage } from '@/lib/image';
import { SlotGrid, slotKey } from '@/components/SlotGrid';

export default function MenuItemScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'new';
  const item = useQuery({ queryKey: qk.menuItem(id), queryFn: () => menuApi.get(id), enabled: !isNew });
  if (!isNew && item.isLoading) return <Loading />;
  if (!isNew && (item.isError || !item.data)) return <ErrorView error={item.error} onRetry={() => void item.refetch()} />;
  return <Editor item={isNew ? null : item.data!} />;
}

function Editor({ item }: { item: VendorMenuItem | null }) {
  const { c } = useTheme();
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();
  const { profile, isApproved } = useProfile();
  const meta = useQuery({ queryKey: qk.menuMetadata(), queryFn: menuApi.metadata });

  const [name, setName] = useState(item?.name ?? '');
  const [description, setDescription] = useState(item?.description ?? '');
  const [unitTypeId, setUnitTypeId] = useState(item?.unitTypeId ?? '');
  const [categoryId, setCategoryId] = useState(item?.categoryId ?? '');
  const [price, setPrice] = useState(item ? String(item.priceKobo / 100) : '');
  const [requiresSoup, setRequiresSoup] = useState(item?.requiresSoup ?? false);
  const [newCat, setNewCat] = useState<string | null>(null);

  useEffect(() => {
    if (!unitTypeId && meta.data?.unitTypes?.length) setUnitTypeId(meta.data.unitTypes.find((u) => u.active)?.id ?? meta.data.unitTypes[0].id);
  }, [meta.data, unitTypeId]);

  const putItem = (it: VendorMenuItem) => {
    qc.setQueryData(qk.menuItem(it.id), it);
    qc.setQueryData(qk.menuItems(), (old: VendorMenuItem[] | undefined) =>
      old ? (old.some((x) => x.id === it.id) ? old.map((x) => (x.id === it.id ? it : x)) : [...old, it]) : old,
    );
  };

  const priceKobo = nairaToKobo(price);
  const errors = {
    name: !name.trim() ? 'Enter a name' : undefined,
    price: !(priceKobo > 0) ? 'Enter a price above ₦0' : undefined,
    unit: !unitTypeId ? 'Pick a unit' : undefined,
  };
  const valid = !errors.name && !errors.price && !errors.unit;

  const save = useAction(
    () => {
      const body: CreateMenuItemBody = {
        name: name.trim(),
        description: description.trim() || undefined,
        unitTypeId,
        categoryId: categoryId || undefined,
        priceKobo,
        requiresSoup,
      };
      if (item?.imageUrl) body.imageUrl = item.imageUrl;
      return item ? menuApi.update(item.id, body) : menuApi.create(body);
    },
    {
      success: item ? 'Saved.' : 'Dish created. Add a photo and schedule below.',
      onSuccess: (it) => {
        putItem(it);
        void qc.invalidateQueries({ queryKey: qk.menuItems() });
        if (!item) router.replace(`/menu/${it.id}`);
      },
    },
  );

  const createCat = useAction((n: string) => menuApi.createCategory({ name: n }), {
    onSuccess: async (cat) => {
      await qc.invalidateQueries({ queryKey: qk.menuMetadata() });
      setCategoryId(cat.id);
      setNewCat(null);
    },
  });

  const toggleActive = useAction(() => (item!.active ? menuApi.deactivate(item!.id) : menuApi.activate(item!.id)), {
    onSuccess: (it) => {
      if (it && typeof it === 'object' && 'id' in it) putItem(it as VendorMenuItem);
      void qc.invalidateQueries({ queryKey: qk.menuItem(item!.id) });
      void qc.invalidateQueries({ queryKey: qk.menuItems() });
    },
  });

  const [uploading, setUploading] = useState(false);
  const uploadPhoto = async (camera: boolean) => {
    if (!item || uploading) return;
    try {
      const img = await pickImage({ camera, aspect: [4, 3], maxBytes: 5 * 1024 * 1024 });
      if (!img) return;
      setUploading(true);
      const target = await menuApi.requestImageUploadUrl(item.id, { contentType: img.contentType, sizeBytes: img.sizeBytes });
      await uploadToSignedUrl('Photo', target.uploadUrl, img.uri, img.contentType);
      const updated = await menuApi.confirmImage(item.id, { key: target.key });
      putItem(updated);
      toast.success('Photo updated.');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Photo upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const unitOptions = (meta.data?.unitTypes ?? []).filter((u) => u.active || u.id === unitTypeId).map((u) => ({ value: u.id, label: u.displayName }));
  const catOptions = (meta.data?.categories ?? []).filter((x) => x.active || x.id === categoryId).map((x) => ({ value: x.id, label: x.name }));

  return (
    <>
      <Stack.Screen options={{ title: item ? 'Edit dish' : 'New dish' }} />
      <Screen>
        {!isApproved ? <Muted style={{ marginBottom: space.md }}>{LOCK_HINT}</Muted> : null}

        {item ? (
          <Card>
            <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
              {item.imageUrl ? (
                <Image source={{ uri: item.imageUrl }} style={{ width: 96, height: 72, borderRadius: radius.sm, backgroundColor: c.surfaceAlt }} />
              ) : (
                <View style={{ width: 96, height: 72, borderRadius: radius.sm, backgroundColor: c.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
                  <Camera color={c.muted} size={24} />
                </View>
              )}
              <View style={{ flex: 1, gap: 6 }}>
                <Button small title={uploading ? 'Uploading…' : 'Choose photo'} variant="secondary" loading={uploading} onPress={() => void uploadPhoto(false)} />
                <Button small title="Take photo" variant="ghost" disabled={uploading} onPress={() => void uploadPhoto(true)} />
              </View>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: space.md }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fonts.semibold, color: c.ink }}>{item.active ? 'Visible to customers' : 'Hidden from customers'}</Text>
                <Muted>Turn off to stop new orders for this dish.</Muted>
              </View>
              <Toggle value={item.active} disabled={!isApproved || toggleActive.isPending} onChange={() => toggleActive.run()} />
            </View>
          </Card>
        ) : null}

        <Section title="Details">
          <Card>
            <View style={{ gap: space.md }}>
              <TextField label="Name" value={name} onChangeText={setName} placeholder="e.g. Jollof rice" error={name ? errors.name : undefined} />
              <TextField label="Description (optional)" value={description} onChangeText={setDescription} multiline placeholder="What is in it?" />
              <TextField
                label="Price (₦)"
                value={price}
                onChangeText={(v) => setPrice(v.replace(/[^0-9.]/g, ''))}
                keyboardType="decimal-pad"
                placeholder="e.g. 1500"
                error={price ? errors.price : undefined}
              />
              <View style={{ gap: 6 }}>
                <Text style={{ fontFamily: fonts.medium, color: c.muted, fontSize: 13 }}>Unit (how it is sold)</Text>
                <View style={{ flexDirection: 'row' }}>
                  <SelectField label="Unit" value={unitTypeId} options={unitOptions} onChange={setUnitTypeId} />
                </View>
              </View>
              <View style={{ gap: 6 }}>
                <Text style={{ fontFamily: fonts.medium, color: c.muted, fontSize: 13 }}>Category</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, alignItems: 'center' }}>
                  <SelectField label="Category" value={categoryId} options={catOptions} onChange={setCategoryId} allLabel="No category" />
                  {newCat === null ? (
                    <Pressable onPress={() => setNewCat('')} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }} hitSlop={6}>
                      <Plus color={c.primaryText} size={16} />
                      <Text style={{ color: c.primaryText, fontFamily: fonts.semibold }}>New category</Text>
                    </Pressable>
                  ) : null}
                </View>
                {newCat !== null ? (
                  <View style={{ gap: space.sm }}>
                    <TextField value={newCat} onChangeText={setNewCat} placeholder="Category name, e.g. Swallow" autoFocus />
                    <ButtonRow>
                      <Button small title="Add" disabled={!newCat.trim()} loading={createCat.isPending} onPress={() => createCat.run(newCat.trim())} />
                      <Button small variant="ghost" title="Cancel" onPress={() => setNewCat(null)} />
                    </ButtonRow>
                  </View>
                ) : null}
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View style={{ flex: 1, marginRight: space.md }}>
                  <Text style={{ fontFamily: fonts.semibold, color: c.ink }}>Needs a soup</Text>
                  <Muted>Customers pick one of your soups (for swallows).</Muted>
                </View>
                <Toggle value={requiresSoup} onChange={setRequiresSoup} />
              </View>
            </View>
          </Card>
          <View style={{ marginTop: space.md }}>
            <Button title={item ? 'Save changes' : 'Create dish'} disabled={!valid || !isApproved} loading={save.isPending} onPress={() => save.run()} />
          </View>
        </Section>

        {item && profile?.campusId ? <Schedule itemId={item.id} campusId={profile.campusId} locked={!isApproved} /> : null}
      </Screen>
    </>
  );
}

function Schedule({ itemId, campusId, locked }: { itemId: string; campusId: string; locked: boolean }) {
  const slots = useQuery({ queryKey: qk.deliverySlots(campusId), queryFn: () => campusesApi.deliverySlots(campusId) });
  const sched = useQuery({ queryKey: qk.menuSchedules(itemId), queryFn: () => menuApi.listSchedules(itemId) });
  const [map, setMap] = useState<Map<string, MenuItemSchedule>>(new Map());
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!sched.data) return;
    const m = new Map<string, MenuItemSchedule>();
    for (const s of sched.data) m.set(slotKey(s.deliverySlotId, s.dayOfWeek), s);
    setMap(m);
    setDirty(false);
  }, [sched.data]);

  const activeSlots = useMemo(
    () => (slots.data ?? []).filter((s) => s.active).sort((a, b) => a.displayOrder - b.displayOrder || a.deliveryTime.localeCompare(b.deliveryTime)),
    [slots.data],
  );

  const set = (slotId: string, day: number, value: boolean) => {
    setMap((prev) => {
      const next = new Map(prev);
      const k = slotKey(slotId, day);
      const ex = next.get(k);
      next.set(k, ex ? { ...ex, available: value } : { deliverySlotId: slotId, dayOfWeek: day, available: value });
      return next;
    });
    setDirty(true);
  };

  const save = useAction(() => menuApi.replaceSchedules(itemId, [...map.values()]), {
    success: 'Schedule saved.',
    invalidate: [qk.menuSchedules(itemId)],
  });

  return (
    <Section title="When it is on the menu">
      <Card>
        <Muted style={{ marginBottom: space.md }}>
          Customers see this dish only in the slots and days you switch on here, and only when that day is open in your store availability.
        </Muted>
        {slots.isLoading || sched.isLoading ? (
          <Loading />
        ) : slots.isError || sched.isError ? (
          <ErrorView error={slots.error ?? sched.error} onRetry={() => { void slots.refetch(); void sched.refetch(); }} />
        ) : (
          <SlotGrid
            slots={activeSlots}
            disabled={locked}
            isOn={(s, d) => map.get(slotKey(s, d))?.available ?? false}
            onToggle={(s, d) => set(s, d, !(map.get(slotKey(s, d))?.available ?? false))}
            onSetRow={(s, v) => [0, 1, 2, 3, 4, 5, 6].forEach((d) => set(s, d, v))}
          />
        )}
      </Card>
      <View style={{ marginTop: space.md }}>
        <Button title="Save schedule" variant={dirty ? 'primary' : 'secondary'} disabled={locked || !dirty} loading={save.isPending} onPress={() => save.run()} />
      </View>
    </Section>
  );
}
