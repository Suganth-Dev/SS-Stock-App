import { toFileUri } from '../fileUri';

describe('toFileUri', () => {
  it('converts raw absolute posix/android paths to file:// URIs', () => {
    expect(toFileUri('/data/user/0/com.stockmanager.app/files/SQLite/stock-manager.db')).toBe(
      'file:///data/user/0/com.stockmanager.app/files/SQLite/stock-manager.db'
    );
  });

  it('preserves existing file:// URIs unchanged', () => {
    expect(toFileUri('file:///data/user/0/com.stockmanager.app/files/SQLite/stock-manager.db')).toBe(
      'file:///data/user/0/com.stockmanager.app/files/SQLite/stock-manager.db'
    );
  });

  it('preserves content:// URIs unchanged', () => {
    const contentUri = 'content://com.android.providers.downloads.documents/document/123';
    expect(toFileUri(contentUri)).toBe(contentUri);
  });

  it('handles paths without leading slash', () => {
    expect(toFileUri('storage/emulated/0/backup.zip')).toBe('file:///storage/emulated/0/backup.zip');
  });
});
