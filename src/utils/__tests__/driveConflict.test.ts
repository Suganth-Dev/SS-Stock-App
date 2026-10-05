import { detectBackupConflict } from '../driveConflict';

describe('detectBackupConflict', () => {
  const DEVICE_A = 'device-a';
  const DEVICE_B = 'device-b';
  const T1 = '2026-09-01T00:00:00.000Z';
  const T2 = '2026-09-02T00:00:00.000Z';

  it('is not a conflict when this device wrote the remote file last, even if timestamps differ', () => {
    expect(
      detectBackupConflict({
        remoteModifiedTime: T2,
        remoteDeviceId: DEVICE_A,
        lastSyncedModifiedTime: T1,
        thisDeviceId: DEVICE_A,
      }),
    ).toBe(false);
  });

  it('is not a conflict when the remote timestamp exactly matches what this device last synced', () => {
    expect(
      detectBackupConflict({
        remoteModifiedTime: T1,
        remoteDeviceId: DEVICE_B,
        lastSyncedModifiedTime: T1,
        thisDeviceId: DEVICE_A,
      }),
    ).toBe(false);
  });

  it('is a conflict when a different device wrote a newer version than this device last synced', () => {
    expect(
      detectBackupConflict({
        remoteModifiedTime: T2,
        remoteDeviceId: DEVICE_B,
        lastSyncedModifiedTime: T1,
        thisDeviceId: DEVICE_A,
      }),
    ).toBe(true);
  });

  it('is a conflict when this device has never synced but a different device already has a file', () => {
    expect(
      detectBackupConflict({
        remoteModifiedTime: T1,
        remoteDeviceId: DEVICE_B,
        lastSyncedModifiedTime: null,
        thisDeviceId: DEVICE_A,
      }),
    ).toBe(true);
  });

  it('is not a conflict when this device has never synced but the remote file is already its own', () => {
    expect(
      detectBackupConflict({
        remoteModifiedTime: T1,
        remoteDeviceId: DEVICE_A,
        lastSyncedModifiedTime: null,
        thisDeviceId: DEVICE_A,
      }),
    ).toBe(false);
  });

  it('is a conflict when the remote device id is unknown (null) and this device never synced', () => {
    expect(
      detectBackupConflict({
        remoteModifiedTime: T1,
        remoteDeviceId: null,
        lastSyncedModifiedTime: null,
        thisDeviceId: DEVICE_A,
      }),
    ).toBe(true);
  });
});
