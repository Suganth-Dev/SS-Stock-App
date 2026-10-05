import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { Directory, File, Paths, UploadType } from 'expo-file-system';

import { backupService } from './backupService';
import { useCompanyStore } from '../store/companyStore';
import {
  useDriveAccountStore,
  loadPersistedDriveAccountState,
  persistDriveSignedInEmail,
  persistDriveBackupFileId,
  clearPersistedDriveBackupFileId,
  persistDriveLastBackupAt,
  persistDriveLastBackupModifiedTime,
  persistDriveLastBackupCounts,
  clearPersistedDriveAccount,
  getOrCreateDeviceId,
  type BackupCountsSnapshot,
} from '../store/driveAccountStore';
import { buildBackupFileQuery, pickBackupFileFromList, type DriveFileRef } from '../utils/driveFilesList';
import { detectBackupConflict } from '../utils/driveConflict';
import { shouldAttemptAutoBackup } from '../utils/driveBackupSchedule';

/**
 * Web-application OAuth client id from Google Cloud Console. Not a secret — OAuth client ids are
 * public identifiers safe to embed in a client app (the client SECRET, shown once at creation
 * time, is never used or stored here — this app has no backend to send it to).
 */
const WEB_CLIENT_ID = '304772631660-3bdnunrvlonvlofa9i044j5rgum6dl50.apps.googleusercontent.com';
const DRIVE_FILE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const BACKUP_FILE_NAME = 'stock-manager-backup.zip';
const FILES_ENDPOINT = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD_ENDPOINT = 'https://www.googleapis.com/upload/drive/v3/files';

let configured = false;

/** Idempotent — safe to call before every entry point rather than requiring callers to sequence
 *  it themselves. Requests the drive.file scope up front so a single signIn() covers both basic
 *  identity and Drive access (see Phase 34 plan §1 for why no separate authorization call is
 *  needed with this library's actual, verified API). */
function ensureConfigured(): void {
  if (configured) return;
  GoogleSignin.configure({ webClientId: WEB_CLIENT_ID, scopes: [DRIVE_FILE_SCOPE] });
  configured = true;
}

function resetAccountState(): void {
  const store = useDriveAccountStore.getState();
  store.setSignedInEmail(null);
  store.setBackupFileId(null);
  store.setLastBackupAt(null);
  store.setLastBackupModifiedTime(null);
  store.setLastBackupCounts(null);
  store.setLastBackupError(null);
  store.setLastBackupConflict(false);
}

async function getDriveAccessToken(): Promise<string> {
  try {
    const { accessToken } = await GoogleSignin.getTokens();
    return accessToken;
  } catch (err) {
    try {
      await GoogleSignin.signInSilently();
      const { accessToken } = await GoogleSignin.getTokens();
      return accessToken;
    } catch {
      throw err;
    }
  }
}

async function findExistingBackupFile(): Promise<DriveFileRef | null> {
  const accessToken = await getDriveAccessToken();
  const query = buildBackupFileQuery(BACKUP_FILE_NAME);
  const fields = encodeURIComponent('files(id,name,modifiedTime,properties,trashed)');
  const response = await fetch(`${FILES_ENDPOINT}?q=${encodeURIComponent(query)}&spaces=drive&fields=${fields}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) {
    throw new Error(`Google Drive lookup failed (${response.status})`);
  }
  const json = (await response.json()) as { files?: DriveFileRef[] };
  return pickBackupFileFromList(json.files ?? [], BACKUP_FILE_NAME);
}

async function downloadBackupToLocalFile(fileId: string): Promise<string> {
  const accessToken = await getDriveAccessToken();
  const destinationDir = new Directory(Paths.cache, 'drive-restore');
  destinationDir.create({ intermediates: true, idempotent: true });
  const destination = new File(destinationDir, BACKUP_FILE_NAME);
  const file = await File.downloadFileAsync(`${FILES_ENDPOINT}/${fileId}?alt=media`, destination, {
    headers: { Authorization: `Bearer ${accessToken}` },
    idempotent: true,
  });
  return file.uri;
}

function toCountsSnapshot(manifest: {
  companyCount: number;
  itemCount: number;
  saleCount: number;
  purchaseCount: number;
  partyCount?: number;
}): BackupCountsSnapshot {
  return {
    companyCount: manifest.companyCount,
    itemCount: manifest.itemCount,
    saleCount: manifest.saleCount,
    purchaseCount: manifest.purchaseCount,
    partyCount: manifest.partyCount,
  };
}

export const driveBackupService = {
  /**
   * Restores whatever Google session already exists (native SDK's own persisted session) and
   * loads this device's own persisted Drive-sync state. Safe to call on every app launch — a
   * no-op if the user never signed in.
   */
  async restoreSessionOnLaunch(): Promise<void> {
    ensureConfigured();
    const persisted = await loadPersistedDriveAccountState();
    const store = useDriveAccountStore.getState();
    store.setBackupFileId(persisted.backupFileId);
    store.setLastBackupAt(persisted.lastBackupAt);
    store.setLastBackupModifiedTime(persisted.lastBackupModifiedTime);
    store.setLastBackupCounts(persisted.lastBackupCounts);
    store.setAutoBackupEnabled(persisted.autoBackupEnabled);

    if (!GoogleSignin.hasPreviousSignIn()) return;
    try {
      const response = await GoogleSignin.signInSilently();
      if (response.type === 'success') {
        store.setSignedInEmail(response.data.user.email);
      }
    } catch {
      // A failed silent restore just means this session isn't signed in — not fatal to app launch.
    }
  },

  async signIn(): Promise<{ email: string; id?: string }> {
    ensureConfigured();
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const response = await GoogleSignin.signIn();
    if (response.type === 'cancelled') {
      throw new Error('Sign-in was cancelled.');
    }
    const email = response.data.user.email;
    const id = response.data.user.id;
    await Promise.all([persistDriveSignedInEmail(email), getOrCreateDeviceId()]);
    useDriveAccountStore.getState().setSignedInEmail(email);
    return { email, id };
  },

  async signOut(): Promise<void> {
    await GoogleSignin.signOut();
    await clearPersistedDriveAccount();
    resetAccountState();
  },

  findExistingBackupFile,
  downloadBackupToLocalFile,

  /**
   * Uploads the current local data to Drive, creating the backup file on first use or
   * overwriting it in place thereafter. Returns `{ conflict: true }` without uploading if another
   * device wrote a newer version since this device last synced — the caller (a manual "Back Up
   * Now" action) decides whether to retry with `force: true`. Never called with `force: true` from
   * the unattended automatic trigger (see maybeAutoBackup) — a background attempt must never
   * silently resolve a conflict on its own.
   */
  async backupNow(options?: { force?: boolean }): Promise<{ conflict: boolean }> {
    const store = useDriveAccountStore.getState();
    if (!store.signedInEmail) {
      throw new Error('Not signed in to Google Drive.');
    }

    const deviceId = await getOrCreateDeviceId();
    const existing = await findExistingBackupFile();

    if (existing && !options?.force) {
      const conflict = detectBackupConflict({
        remoteModifiedTime: existing.modifiedTime,
        remoteDeviceId: existing.properties?.deviceId ?? null,
        lastSyncedModifiedTime: store.lastBackupModifiedTime,
        thisDeviceId: deviceId,
      });
      if (conflict) {
        useDriveAccountStore.getState().setLastBackupConflict(true);
        return { conflict: true };
      }
    }

    const accessToken = await getDriveAccessToken();
    let fileId = existing?.id ?? store.backupFileId;
    if (!fileId) {
      const created = await fetch(FILES_ENDPOINT, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: BACKUP_FILE_NAME, mimeType: 'application/zip' }),
      });
      if (!created.ok) {
        throw new Error(`Could not create the Drive backup file (${created.status})`);
      }
      fileId = ((await created.json()) as { id: string }).id;
    }

    const localZipUri = await backupService.exportBackup();
    const uploadResult = await new File(localZipUri).upload(`${UPLOAD_ENDPOINT}/${fileId}?uploadType=media`, {
      httpMethod: 'PATCH',
      uploadType: UploadType.BINARY_CONTENT,
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/zip' },
    });

    if (uploadResult.status === 404) {
      await clearPersistedDriveBackupFileId();
      useDriveAccountStore.getState().setBackupFileId(null);
      throw new Error('The Drive backup file was missing and has been reset — please try again.');
    }
    if (uploadResult.status < 200 || uploadResult.status >= 300) {
      throw new Error(`Google Drive upload failed (${uploadResult.status})`);
    }

    // Tag this write as this device's, and read back the resulting modifiedTime as the new
    // conflict-detection anchor — a separate metadata-only call since the content upload above
    // (uploadType=media) can't also carry a JSON properties body.
    const metadataUpdate = await fetch(`${FILES_ENDPOINT}/${fileId}?fields=modifiedTime`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ properties: { deviceId } }),
    });
    const modifiedTime = metadataUpdate.ok
      ? ((await metadataUpdate.json()) as { modifiedTime: string }).modifiedTime
      : new Date().toISOString();

    const manifest = await backupService.readManifest(localZipUri);
    const counts = toCountsSnapshot(manifest);
    const nowIso = new Date().toISOString();

    await Promise.all([
      persistDriveBackupFileId(fileId),
      persistDriveLastBackupAt(nowIso),
      persistDriveLastBackupModifiedTime(modifiedTime),
      persistDriveLastBackupCounts(counts),
    ]);

    const finalStore = useDriveAccountStore.getState();
    finalStore.setBackupFileId(fileId);
    finalStore.setLastBackupAt(nowIso);
    finalStore.setLastBackupModifiedTime(modifiedTime);
    finalStore.setLastBackupCounts(counts);
    finalStore.setLastBackupError(null);
    finalStore.setLastBackupConflict(false);

    return { conflict: false };
  },

  /** The single gate for lifecycle-triggered (app background / hourly foreground) backup
   *  attempts — never surfaces an error or a conflict to the user directly; both are recorded for
   *  the Cloud Backup screen to show, since an unattended trigger must never interrupt the user
   *  or silently resolve a conflict itself. */
  async maybeAutoBackup(): Promise<void> {
    const store = useDriveAccountStore.getState();
    if (!store.signedInEmail || !store.autoBackupEnabled) return;
    if (useCompanyStore.getState().activeCompanyId == null) return;
    if (!shouldAttemptAutoBackup({ lastBackupAt: store.lastBackupAt, now: new Date() })) return;

    try {
      await driveBackupService.backupNow();
    } catch (error) {
      useDriveAccountStore.getState().setLastBackupError(error instanceof Error ? error.message : 'Automatic backup failed.');
    }
  },
};
