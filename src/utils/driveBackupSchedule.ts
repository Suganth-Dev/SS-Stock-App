/** Minimum time between two real Drive upload attempts triggered automatically (app lifecycle
 *  events, not the manual "Back Up Now" button, which always bypasses this). Chosen so a normal
 *  business day never goes more than a few hours without a chance to back up, without re-uploading
 *  on every single app open/close. */
export const DEFAULT_MIN_AUTO_BACKUP_INTERVAL_MS = 6 * 60 * 60 * 1000;

/** Past this age, a missing recent backup is worth surfacing to the user as a warning rather than
 *  treated as normal interval spacing — well past DEFAULT_MIN_AUTO_BACKUP_INTERVAL_MS, so a stale
 *  warning means automatic backup itself has likely been failing repeatedly (e.g. no network for
 *  a day), not just "hasn't hit the next interval yet". */
export const DEFAULT_STALE_THRESHOLD_MS = 24 * 60 * 60 * 1000;

interface ShouldAttemptAutoBackupInput {
  lastBackupAt: string | null;
  now: Date;
  minIntervalMs?: number;
}

/** Whether an automatic (lifecycle-triggered) backup attempt should run right now. `now` is an
 *  explicit parameter, not read internally via `new Date()`, so callers/tests are deterministic. */
export function shouldAttemptAutoBackup({
  lastBackupAt,
  now,
  minIntervalMs = DEFAULT_MIN_AUTO_BACKUP_INTERVAL_MS,
}: ShouldAttemptAutoBackupInput): boolean {
  if (!lastBackupAt) return true;
  const last = new Date(lastBackupAt).getTime();
  if (Number.isNaN(last)) return true;
  return now.getTime() - last >= minIntervalMs;
}

export type BackupFreshness = 'never' | 'up-to-date' | 'stale';

interface GetBackupFreshnessInput {
  lastBackupAt: string | null;
  now: Date;
  staleThresholdMs?: number;
}

/** Drives the "✓ Up to date" / "⚠ Last backup was X ago" status line on the Cloud Backup screen. */
export function getBackupFreshness({
  lastBackupAt,
  now,
  staleThresholdMs = DEFAULT_STALE_THRESHOLD_MS,
}: GetBackupFreshnessInput): BackupFreshness {
  if (!lastBackupAt) return 'never';
  const last = new Date(lastBackupAt).getTime();
  if (Number.isNaN(last)) return 'never';
  return now.getTime() - last >= staleThresholdMs ? 'stale' : 'up-to-date';
}
