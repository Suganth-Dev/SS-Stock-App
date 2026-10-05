export interface DetectBackupConflictInput {
  /** Drive's own `modifiedTime` for the backup file as it currently stands on the server. */
  remoteModifiedTime: string;
  /** The `deviceId` this file's `properties` map says last wrote it — null if unset (e.g. a file
   *  predating this device-tracking, or created by some other Drive client). */
  remoteDeviceId: string | null;
  /** What this device itself persisted as `modifiedTime` the last time *it* successfully wrote
   *  this file — null if this device has never synced this specific file before. */
  lastSyncedModifiedTime: string | null;
  thisDeviceId: string;
}

/**
 * True when overwriting the remote backup right now would silently discard another device's
 * data. Checking `remoteDeviceId` first (rather than only comparing timestamps) matters because
 * Drive's own `modifiedTime` can differ trivially for this device's own prior write (formatting/
 * clock-quantization on Drive's side) without a different writer ever having touched the file.
 */
export function detectBackupConflict({
  remoteModifiedTime,
  remoteDeviceId,
  lastSyncedModifiedTime,
  thisDeviceId,
}: DetectBackupConflictInput): boolean {
  if (remoteDeviceId === thisDeviceId) return false;
  if (lastSyncedModifiedTime === null) return true;
  return remoteModifiedTime !== lastSyncedModifiedTime;
}
