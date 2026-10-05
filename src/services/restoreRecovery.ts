import { Directory, File, Paths } from 'expo-file-system';

export interface RestoreStateMarker {
  phase: 'PREPARING' | 'RESTORING' | 'ROLLING_BACK';
  timestamp: number;
  manifest: any;
}

const MARKER_FILE_NAME = 'restore_state.json';

function getMarkerFile(): File {
  return new File(new Directory(Paths.document), MARKER_FILE_NAME);
}

export function writeRestoreMarker(phase: RestoreStateMarker['phase'], manifest: any): void {
  try {
    const file = getMarkerFile();
    const data: RestoreStateMarker = {
      phase,
      timestamp: Date.now(),
      manifest,
    };
    file.write(JSON.stringify(data));
  } catch (e) {
    console.warn('[RestoreRecovery] Failed to write restore marker:', e);
  }
}

export function readRestoreMarker(): RestoreStateMarker | null {
  try {
    const file = getMarkerFile();
    if (!file.exists) return null;
    const content = file.textSync();
    return JSON.parse(content) as RestoreStateMarker;
  } catch (e) {
    console.warn('[RestoreRecovery] Failed to read restore marker:', e);
    return null;
  }
}

export function clearRestoreMarker(): void {
  try {
    const file = getMarkerFile();
    if (file.exists) {
      file.delete();
    }
  } catch (e) {
    console.warn('[RestoreRecovery] Failed to clear restore marker:', e);
  }
}

export function hasInterruptedRestoreMarker(): boolean {
  try {
    return getMarkerFile().exists;
  } catch {
    return false;
  }
}
