export interface DriveFileRef {
  id: string;
  name: string;
  modifiedTime: string;
  trashed?: boolean;
  properties?: Record<string, string>;
}

/** Drive's `q` query syntax escapes a literal `'` as `\'` and a literal `\` as `\\` inside a
 *  single-quoted string value. Our filename is a fixed constant today, but this stays correct if
 *  that ever changes. */
function escapeQueryValue(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

/** Builds the `q` parameter for Drive's `files.list`, matching this app's backup file by exact
 *  name and excluding anything already in the trash — `drive.file` scope already restricts the
 *  result set to files this app itself created, so no owner/parent filtering is needed on top. */
export function buildBackupFileQuery(name: string): string {
  return `name='${escapeQueryValue(name)}' and trashed=false`;
}

/** Picks the correct backup file out of a `files.list` response: exact name match, not trashed,
 *  and — on the (normally impossible, but not API-guaranteed) chance more than one such file
 *  exists — the most recently modified, since ISO-8601 timestamps sort correctly as plain strings. */
export function pickBackupFileFromList(files: DriveFileRef[], expectedName: string): DriveFileRef | null {
  const candidates = files.filter((f) => f.name === expectedName && !f.trashed);
  if (candidates.length === 0) return null;
  return candidates.reduce((latest, current) => (current.modifiedTime > latest.modifiedTime ? current : latest));
}
