import { buildBackupFileQuery, pickBackupFileFromList, type DriveFileRef } from '../driveFilesList';

describe('buildBackupFileQuery', () => {
  it('builds a name+not-trashed query for a plain filename', () => {
    expect(buildBackupFileQuery('stock-manager-backup.zip')).toBe(
      "name='stock-manager-backup.zip' and trashed=false",
    );
  });

  it('escapes a single quote in the name', () => {
    expect(buildBackupFileQuery("it's-a-backup.zip")).toBe(
      "name='it\\'s-a-backup.zip' and trashed=false",
    );
  });

  it('escapes a backslash in the name', () => {
    expect(buildBackupFileQuery('back\\up.zip')).toBe("name='back\\\\up.zip' and trashed=false");
  });
});

describe('pickBackupFileFromList', () => {
  const NAME = 'stock-manager-backup.zip';

  it('returns null when the list is empty', () => {
    expect(pickBackupFileFromList([], NAME)).toBeNull();
  });

  it('returns null when nothing matches the expected name', () => {
    const files: DriveFileRef[] = [{ id: '1', name: 'other.zip', modifiedTime: '2026-01-01T00:00:00.000Z' }];
    expect(pickBackupFileFromList(files, NAME)).toBeNull();
  });

  it('ignores a trashed file even if the name matches', () => {
    const files: DriveFileRef[] = [{ id: '1', name: NAME, modifiedTime: '2026-01-01T00:00:00.000Z', trashed: true }];
    expect(pickBackupFileFromList(files, NAME)).toBeNull();
  });

  it('picks the single matching, non-trashed file', () => {
    const files: DriveFileRef[] = [{ id: '1', name: NAME, modifiedTime: '2026-01-01T00:00:00.000Z' }];
    expect(pickBackupFileFromList(files, NAME)?.id).toBe('1');
  });

  it('picks the most recently modified when more than one candidate exists', () => {
    const files: DriveFileRef[] = [
      { id: 'older', name: NAME, modifiedTime: '2026-01-01T00:00:00.000Z' },
      { id: 'newer', name: NAME, modifiedTime: '2026-06-01T00:00:00.000Z' },
    ];
    expect(pickBackupFileFromList(files, NAME)?.id).toBe('newer');
  });
});
