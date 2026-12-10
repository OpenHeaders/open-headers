/**
 * Where the "Not accepted" record is not (the Permissions plan, section
 * 5): on no wire, under no act of the table, and in none of the three
 * lists that choose by name what leaves a host — a snapshot's slots,
 * git's files and an export.
 */

import { describe, expect, it } from 'vitest';
import { actsOfWrite } from '../../../../src/identity/acts/of-write';
import { WorkspaceSnapshotSchema } from '../../../../src/protocol';
import {
  discardNotAccepted,
  isHostLocalEntityType,
  isHostLocalMutation,
  keepNotAccepted,
  type MutatorContext,
  NOT_ACCEPTED_ENTITY_TYPE,
  REQUEST_ENTITY_TYPE,
} from '../../../../src/sync';
import { ExportEntitiesSchema } from '../../../../src/workspace-export';
import { readWorkspaceTree } from '../../../../src/workspace-tree';

const ctx = (): MutatorContext => ({
  workspaceId: 'ws-1',
  orgId: 'org-test',
  hlc: { physicalMs: 1_000, logical: 0, nodeId: 'node-host' },
  surfaceId: 'host',
  deviceId: 'device-host',
});

const kept = keepNotAccepted(ctx(), {
  entry: {
    itemType: REQUEST_ENTITY_TYPE,
    itemId: 'req-login',
    name: 'Log in',
    writes: [],
    refusedAt: 1_800_000_000_000,
  },
}).batch.mutations[0];
const discarded = discardNotAccepted(ctx(), { itemType: REQUEST_ENTITY_TYPE, itemId: 'req-login' }).batch.mutations[0];

const namingIt = (names: readonly string[]): string[] => names.filter((name) => /accepted/i.test(name));

describe('the "Not accepted" record', () => {
  it('is host-local: neither of its writes crosses a wire', () => {
    expect(isHostLocalEntityType(NOT_ACCEPTED_ENTITY_TYPE)).toBe(true);
    expect(isHostLocalMutation(kept)).toBe(true);
    expect(isHostLocalMutation(discarded)).toBe(true);
  });

  it('is outside the table: no act is asked of whoever keeps or discards an entry', () => {
    const nothingHeld = { setMember: () => undefined };
    expect(actsOfWrite(kept, nothingHeld)).toEqual({ judged: 'outside-the-table' });
    expect(actsOfWrite(discarded, nothingHeld)).toEqual({ judged: 'outside-the-table' });
  });

  it('has no slot in a snapshot', () => {
    expect(namingIt(Object.keys(WorkspaceSnapshotSchema.entries))).toEqual([]);
  });

  it("is no family of git's files", () => {
    expect(namingIt(Object.keys(readWorkspaceTree([]).state))).toEqual([]);
  });

  it('is no entity of an export', () => {
    expect(namingIt(Object.keys(ExportEntitiesSchema.entries))).toEqual([]);
  });
});
