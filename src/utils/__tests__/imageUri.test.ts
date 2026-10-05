import { extractImageRef, resolveImageUri } from '../imageUri';

describe('extractImageRef', () => {
  it('extracts the directory and filename from a full absolute URI', () => {
    expect(extractImageRef('file:///data/user/0/com.app/files/items/172345-9182.jpg')).toEqual({
      dir: 'items',
      filename: '172345-9182.jpg',
    });
  });

  it('extracts from a logos path the same way', () => {
    expect(extractImageRef('file:///data/user/0/com.app/files/logos/555-1.jpg')).toEqual({
      dir: 'logos',
      filename: '555-1.jpg',
    });
  });

  it('returns null for a bare filename with no directory', () => {
    expect(extractImageRef('photo.jpg')).toBeNull();
  });

  it('returns null for an empty string', () => {
    expect(extractImageRef('')).toBeNull();
  });
});

describe('resolveImageUri', () => {
  const currentDocDir = 'file:///data/user/0/com.app/files';

  it('resolves a legacy absolute URI from a different install root to the current one', () => {
    const legacy = 'file:///data/user/0/com.oldinstall/files/items/172345-9182.jpg';
    expect(resolveImageUri(legacy, currentDocDir)).toBe('file:///data/user/0/com.app/files/items/172345-9182.jpg');
  });

  it('resolves a same-session URI to itself (no-op)', () => {
    const current = 'file:///data/user/0/com.app/files/items/172345-9182.jpg';
    expect(resolveImageUri(current, currentDocDir)).toBe(current);
  });

  it('handles a document directory uri with a trailing slash', () => {
    const legacy = 'file:///old/files/logos/1.jpg';
    expect(resolveImageUri(legacy, 'file:///data/user/0/com.app/files/')).toBe('file:///data/user/0/com.app/files/logos/1.jpg');
  });

  it('falls back to the raw stored value when it cannot be parsed, rather than hiding it', () => {
    expect(resolveImageUri('not-a-path', currentDocDir)).toBe('not-a-path');
  });

  it('passes through null', () => {
    expect(resolveImageUri(null, currentDocDir)).toBeNull();
  });

  it('passes through undefined as null', () => {
    expect(resolveImageUri(undefined, currentDocDir)).toBeNull();
  });
});
