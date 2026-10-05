import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import { randomUUID } from 'expo-crypto';

/** A small snapshot of the manifest counts from the last successful Drive backup — shown on the
 *  Cloud Backup screen ("Backup contains: 3 Businesses, 248 Items…") without re-querying the live
 *  (possibly newer, not-yet-backed-up) local database. */
export interface BackupCountsSnapshot {
  companyCount: number;
  itemCount: number;
  saleCount: number;
  purchaseCount: number;
  partyCount?: number;
}

const SIGNED_IN_EMAIL_KEY = 'drive_backup_account_email';
const BACKUP_FILE_ID_KEY = 'drive_backup_file_id';
const LAST_BACKUP_AT_KEY = 'drive_backup_last_at';
const LAST_BACKUP_MODIFIED_TIME_KEY = 'drive_backup_last_modified_time';
const LAST_BACKUP_COUNTS_KEY = 'drive_backup_last_counts';
const AUTO_BACKUP_ENABLED_KEY = 'drive_backup_auto_enabled';
const DEVICE_ID_KEY = 'drive_backup_device_id';

interface DriveAccountState {
  signedInEmail: string | null;
  backupFileId: string | null;
  lastBackupAt: string | null;
  lastBackupModifiedTime: string | null;
  lastBackupCounts: BackupCountsSnapshot | null;
  autoBackupEnabled: boolean;
  /** In-memory only — never persisted, always re-derived from the next attempt. */
  lastBackupError: string | null;
  lastBackupConflict: boolean;
  setSignedInEmail: (email: string | null) => void;
  setBackupFileId: (id: string | null) => void;
  setLastBackupAt: (iso: string | null) => void;
  setLastBackupModifiedTime: (modifiedTime: string | null) => void;
  setLastBackupCounts: (counts: BackupCountsSnapshot | null) => void;
  setAutoBackupEnabled: (enabled: boolean) => void;
  setLastBackupError: (message: string | null) => void;
  setLastBackupConflict: (conflict: boolean) => void;
}

export const useDriveAccountStore = create<DriveAccountState>((set) => ({
  signedInEmail: null,
  backupFileId: null,
  lastBackupAt: null,
  lastBackupModifiedTime: null,
  lastBackupCounts: null,
  autoBackupEnabled: false,
  lastBackupError: null,
  lastBackupConflict: false,
  setSignedInEmail: (email) => set({ signedInEmail: email }),
  setBackupFileId: (id) => set({ backupFileId: id }),
  setLastBackupAt: (iso) => set({ lastBackupAt: iso }),
  setLastBackupModifiedTime: (modifiedTime) => set({ lastBackupModifiedTime: modifiedTime }),
  setLastBackupCounts: (counts) => set({ lastBackupCounts: counts }),
  setAutoBackupEnabled: (enabled) => set({ autoBackupEnabled: enabled }),
  setLastBackupError: (message) => set({ lastBackupError: message }),
  setLastBackupConflict: (conflict) => set({ lastBackupConflict: conflict }),
}));

/** Reads back everything persisted across app restarts, seeding the in-memory store on launch. */
export async function loadPersistedDriveAccountState(): Promise<{
  signedInEmail: string | null;
  backupFileId: string | null;
  lastBackupAt: string | null;
  lastBackupModifiedTime: string | null;
  lastBackupCounts: BackupCountsSnapshot | null;
  autoBackupEnabled: boolean;
}> {
  const [signedInEmail, backupFileId, lastBackupAt, lastBackupModifiedTime, lastBackupCountsRaw, autoBackupEnabledRaw] =
    await Promise.all([
      SecureStore.getItemAsync(SIGNED_IN_EMAIL_KEY).catch(() => null),
      SecureStore.getItemAsync(BACKUP_FILE_ID_KEY).catch(() => null),
      SecureStore.getItemAsync(LAST_BACKUP_AT_KEY).catch(() => null),
      SecureStore.getItemAsync(LAST_BACKUP_MODIFIED_TIME_KEY).catch(() => null),
      SecureStore.getItemAsync(LAST_BACKUP_COUNTS_KEY).catch(() => null),
      SecureStore.getItemAsync(AUTO_BACKUP_ENABLED_KEY).catch(() => null),
    ]);

  let lastBackupCounts: BackupCountsSnapshot | null = null;
  if (lastBackupCountsRaw) {
    try {
      lastBackupCounts = JSON.parse(lastBackupCountsRaw) as BackupCountsSnapshot;
    } catch {
      lastBackupCounts = null;
    }
  }

  return {
    signedInEmail,
    backupFileId,
    lastBackupAt,
    lastBackupModifiedTime,
    lastBackupCounts,
    autoBackupEnabled: autoBackupEnabledRaw === 'true',
  };
}

export async function persistDriveSignedInEmail(email: string): Promise<void> {
  await SecureStore.setItemAsync(SIGNED_IN_EMAIL_KEY, email);
}

export async function persistDriveBackupFileId(id: string): Promise<void> {
  await SecureStore.setItemAsync(BACKUP_FILE_ID_KEY, id);
}

export async function clearPersistedDriveBackupFileId(): Promise<void> {
  await SecureStore.deleteItemAsync(BACKUP_FILE_ID_KEY);
}

export async function persistDriveLastBackupAt(iso: string): Promise<void> {
  await SecureStore.setItemAsync(LAST_BACKUP_AT_KEY, iso);
}

export async function persistDriveLastBackupModifiedTime(modifiedTime: string): Promise<void> {
  await SecureStore.setItemAsync(LAST_BACKUP_MODIFIED_TIME_KEY, modifiedTime);
}

export async function persistDriveLastBackupCounts(counts: BackupCountsSnapshot): Promise<void> {
  await SecureStore.setItemAsync(LAST_BACKUP_COUNTS_KEY, JSON.stringify(counts));
}

export async function persistDriveAutoBackupEnabled(enabled: boolean): Promise<void> {
  await SecureStore.setItemAsync(AUTO_BACKUP_ENABLED_KEY, String(enabled));
}

/** A random id generated once per install and never regenerated — survives sign-out/sign-in on
 *  the same device, used to tell "this device wrote it last" apart from "a different device did"
 *  (see src/utils/driveConflict.ts). */
export async function getOrCreateDeviceId(): Promise<string> {
  const existing = await SecureStore.getItemAsync(DEVICE_ID_KEY).catch(() => null);
  if (existing) return existing;
  const id = randomUUID();
  await SecureStore.setItemAsync(DEVICE_ID_KEY, id);
  return id;
}

/** Called on sign-out: clears everything that's meaningless without an active session, so
 *  re-signing in (even to the same account) re-discovers state fresh via findExistingBackupFile()
 *  rather than trusting stale values. Deliberately leaves autoBackupEnabled and the device id
 *  standing — both are device-level preferences/identity independent of any particular session. */
export async function clearPersistedDriveAccount(): Promise<void> {
  await Promise.all([
    SecureStore.deleteItemAsync(SIGNED_IN_EMAIL_KEY),
    SecureStore.deleteItemAsync(BACKUP_FILE_ID_KEY),
    SecureStore.deleteItemAsync(LAST_BACKUP_AT_KEY),
    SecureStore.deleteItemAsync(LAST_BACKUP_MODIFIED_TIME_KEY),
    SecureStore.deleteItemAsync(LAST_BACKUP_COUNTS_KEY),
  ]);
}
