import { Directory, File, Paths } from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { resolveImageUri } from '../utils/imageUri';

function getDirectory(name: string): Directory {
  const directory = new Directory(Paths.document, name);
  if (!directory.exists) {
    directory.create({ intermediates: true, idempotent: true });
  }
  return directory;
}

export const getItemsDirectory = () => getDirectory('items');
export const getLogosDirectory = () => getDirectory('logos');

async function processAndStore(sourceUri: string, directory: Directory, maxWidth = 1280): Promise<string> {
  const manipulated = await ImageManipulator.manipulateAsync(sourceUri, [{ resize: { width: maxWidth } }], {
    compress: 0.75,
    format: ImageManipulator.SaveFormat.JPEG,
  });
  const filename = `${Date.now()}-${Math.round(Math.random() * 1e6)}.jpg`;
  const destination = new File(directory, filename);
  await new File(manipulated.uri).copy(destination);
  return destination.uri;
}

export const imageService = {
  async pickFromLibrary(): Promise<string | null> {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      throw new Error('Photo library permission is required to attach an image.');
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 1,
    });
    if (result.canceled || !result.assets?.[0]) return null;
    return processAndStore(result.assets[0].uri, getItemsDirectory());
  },

  async captureFromCamera(): Promise<string | null> {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      throw new Error('Camera permission is required to take a photo.');
    }
    const result = await ImagePicker.launchCameraAsync({ quality: 1 });
    if (result.canceled || !result.assets?.[0]) return null;
    return processAndStore(result.assets[0].uri, getItemsDirectory());
  },

  async pickLogoFromLibrary(): Promise<string | null> {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      throw new Error('Photo library permission is required to attach a logo.');
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    if (result.canceled || !result.assets?.[0]) return null;
    return processAndStore(result.assets[0].uri, getLogosDirectory(), 512);
  },

  async captureLogoFromCamera(): Promise<string | null> {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      throw new Error('Camera permission is required to take a photo.');
    }
    const result = await ImagePicker.launchCameraAsync({ quality: 1 });
    if (result.canceled || !result.assets?.[0]) return null;
    return processAndStore(result.assets[0].uri, getLogosDirectory(), 512);
  },

  async deleteImage(uri: string | null | undefined): Promise<void> {
    if (!uri) return;
    try {
      const file = new File(uri);
      if (file.exists) {
        file.delete();
      }
    } catch {
      // Best-effort cleanup — a missing file here is not a real failure.
    }
  },

  /**
   * Rebuilds a stored imageUri/logoUri against the current install's document directory,
   * regardless of which install's absolute path it was originally saved under — makes stored
   * references portable across reinstalls/restores with no data migration required.
   */
  resolveUri(stored: string | null | undefined): string | null {
    return resolveImageUri(stored, Paths.document.uri);
  },
};
