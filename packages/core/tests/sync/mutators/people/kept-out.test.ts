/**
 * Where a record the server writes by itself is not: git's files and an
 * export each choose what they carry by a named list, and neither names
 * it (the Permissions plan, section 2 — the people record is kept out of
 * five places; these are the two that need no code).
 */

import { describe, expect, it } from 'vitest';
import { SERVER_ALONE_SNAPSHOT_KEYS } from '../../../../src/protocol';
import { ExportEntitiesSchema } from '../../../../src/workspace-export';
import { readWorkspaceTree } from '../../../../src/workspace-tree';

describe.each(SERVER_ALONE_SNAPSHOT_KEYS)('the record the server writes by itself: %s', (key) => {
  it("is no family of git's files", () => {
    expect(Object.keys(readWorkspaceTree([]).state)).not.toContain(key);
  });

  it('is no entity of an export', () => {
    expect(Object.keys(ExportEntitiesSchema.entries)).not.toContain(key);
  });
});
