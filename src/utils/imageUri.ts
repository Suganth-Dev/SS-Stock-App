/**
 * Stored image/logo URIs are always written as `.../<items|logos>/<filename>` — but the leading
 * absolute portion is rooted in whichever install's document directory was active at the time
 * the file was saved. After a fresh install or a restore, that absolute root is not guaranteed
 * to match the current one (especially on iOS, where the app container path rotates per
 * install). Resolving at read time — extracting just the `<dir>/<filename>` tail and rebuilding
 * it against the *current* document directory — makes every stored value portable without ever
 * needing to migrate or rewrite what's actually stored in the database.
 */
export function extractImageRef(stored: string): { dir: string; filename: string } | null {
  const parts = stored.split('/').filter(Boolean);
  if (parts.length < 2) return null;
  return { dir: parts[parts.length - 2], filename: parts[parts.length - 1] };
}

export function resolveImageUri(stored: string | null | undefined, documentDirectoryUri: string): string | null {
  if (!stored) return null;
  const ref = extractImageRef(stored);
  if (!ref) return stored;
  const base = documentDirectoryUri.endsWith('/') ? documentDirectoryUri : `${documentDirectoryUri}/`;
  return `${base}${ref.dir}/${ref.filename}`;
}
