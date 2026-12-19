/**
 * A list of records by uid: made once for a list, read once a row. A walk
 * that looked for each row's record by a search of the list would cost
 * the list's length a row.
 */
export function recordsByUid<Record extends { uid: string }>(records: readonly Record[]): ReadonlyMap<string, Record> {
  const byUid = new Map<string, Record>();
  for (const record of records) byUid.set(record.uid, record);
  return byUid;
}
