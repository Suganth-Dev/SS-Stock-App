/**
 * Last line of defense against a cross-company write: UI pickers only ever list options that
 * already belong to the active company, but nothing previously re-checked that at the point of
 * actually writing a record. This is the shared check every write path that accepts another
 * company-scoped entity's id (a party, item, category, unit) calls right after loading that row,
 * so a bug anywhere upstream fails loudly here instead of silently creating a cross-company
 * reference (e.g. a sale under Business A pointing at Business B's customer).
 */
export function assertBelongsToCompany(
  record: { companyId: number } | null | undefined,
  expectedCompanyId: number,
  entityLabel: string,
): void {
  if (!record) {
    throw new Error(`${entityLabel} not found.`);
  }
  if (record.companyId !== expectedCompanyId) {
    throw new Error(`${entityLabel} belongs to a different business.`);
  }
}
