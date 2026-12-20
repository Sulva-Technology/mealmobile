import * as ImagePicker from 'expo-image-picker';

export type PickedImage = { uri: string; contentType: 'image/jpeg' | 'image/png' | 'image/webp'; sizeBytes: number };

/**
 * Opens the photo library (or camera) and returns one compressed image the
 * backend accepts (jpeg/png/webp). Returns null if the user cancels.
 */
export async function pickImage(opts: { camera?: boolean; aspect?: [number, number]; maxBytes: number }): Promise<PickedImage | null> {
  if (opts.camera) {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new Error('Camera permission is off. Turn it on in Android settings to take a photo.');
  }
  const launch = opts.camera ? ImagePicker.launchCameraAsync : ImagePicker.launchImageLibraryAsync;
  const res = await launch({ mediaTypes: ['images'], allowsEditing: true, aspect: opts.aspect ?? [4, 3], quality: 0.7 });
  if (res.canceled || !res.assets?.[0]) return null;
  const a = res.assets[0];
  const mime = (a.mimeType ?? '').toLowerCase();
  const contentType = mime === 'image/png' ? 'image/png' : mime === 'image/webp' ? 'image/webp' : 'image/jpeg';
  let sizeBytes = a.fileSize ?? 0;
  if (!sizeBytes) sizeBytes = (await (await fetch(a.uri)).blob()).size;
  if (sizeBytes > opts.maxBytes) {
    throw new Error(`That photo is ${(sizeBytes / 1024 / 1024).toFixed(1)} MB. The limit is ${Math.round(opts.maxBytes / 1024 / 1024)} MB. Crop it smaller and try again.`);
  }
  return { uri: a.uri, contentType, sizeBytes };
}
