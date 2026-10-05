import {
  shouldAttemptAutoBackup,
  getBackupFreshness,
  DEFAULT_MIN_AUTO_BACKUP_INTERVAL_MS,
  DEFAULT_STALE_THRESHOLD_MS,
} from '../driveBackupSchedule';

describe('shouldAttemptAutoBackup', () => {
  const now = new Date('2026-09-17T12:00:00.000Z');

  it('returns true when a backup has never happened', () => {
    expect(shouldAttemptAutoBackup({ lastBackupAt: null, now })).toBe(true);
  });

  it('returns false when the last backup was within the minimum interval', () => {
    const lastBackupAt = new Date(now.getTime() - (DEFAULT_MIN_AUTO_BACKUP_INTERVAL_MS - 1)).toISOString();
    expect(shouldAttemptAutoBackup({ lastBackupAt, now })).toBe(false);
  });

  it('returns true once the minimum interval has fully elapsed', () => {
    const lastBackupAt = new Date(now.getTime() - DEFAULT_MIN_AUTO_BACKUP_INTERVAL_MS).toISOString();
    expect(shouldAttemptAutoBackup({ lastBackupAt, now })).toBe(true);
  });

  it('respects a custom minIntervalMs', () => {
    const lastBackupAt = new Date(now.getTime() - 1000).toISOString();
    expect(shouldAttemptAutoBackup({ lastBackupAt, now, minIntervalMs: 500 })).toBe(true);
    expect(shouldAttemptAutoBackup({ lastBackupAt, now, minIntervalMs: 5000 })).toBe(false);
  });

  it('treats an unparseable timestamp as never backed up', () => {
    expect(shouldAttemptAutoBackup({ lastBackupAt: 'not-a-date', now })).toBe(true);
  });
});

describe('getBackupFreshness', () => {
  const now = new Date('2026-09-17T12:00:00.000Z');

  it('is "never" when no backup has ever completed', () => {
    expect(getBackupFreshness({ lastBackupAt: null, now })).toBe('never');
  });

  it('is "up-to-date" just under the stale threshold', () => {
    const lastBackupAt = new Date(now.getTime() - (DEFAULT_STALE_THRESHOLD_MS - 1)).toISOString();
    expect(getBackupFreshness({ lastBackupAt, now })).toBe('up-to-date');
  });

  it('is "stale" once the threshold has fully elapsed', () => {
    const lastBackupAt = new Date(now.getTime() - DEFAULT_STALE_THRESHOLD_MS).toISOString();
    expect(getBackupFreshness({ lastBackupAt, now })).toBe('stale');
  });

  it('respects a custom staleThresholdMs', () => {
    const lastBackupAt = new Date(now.getTime() - 2000).toISOString();
    expect(getBackupFreshness({ lastBackupAt, now, staleThresholdMs: 1000 })).toBe('stale');
    expect(getBackupFreshness({ lastBackupAt, now, staleThresholdMs: 3000 })).toBe('up-to-date');
  });

  it('treats an unparseable timestamp as never backed up', () => {
    expect(getBackupFreshness({ lastBackupAt: 'not-a-date', now })).toBe('never');
  });
});
