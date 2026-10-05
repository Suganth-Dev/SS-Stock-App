/**
 * Normalizes a raw filesystem path or URI into an absolute URI required by expo-file-system.
 * On Android, passing a bare path (e.g. /data/user/0/... or relative) without a file:// scheme
 * causes FileSystemFile.bytesSync to fail with java.lang.IllegalArgumentException: URI is not absolute.
 */
export function toFileUri(pathOrUri: string): string {
  if (pathOrUri.startsWith('file://') || pathOrUri.startsWith('content://')) {
    return pathOrUri;
  }
  const normalized = pathOrUri.startsWith('/') ? pathOrUri : `/${pathOrUri}`;
  return `file://${normalized}`;
}
