/**
 * The door's judge: a person's batch judged by what its writes ask, on
 * the workspace each write names — one audit row a decision, a refusal
 * in the shape of a failed apply with the act named, and a record the
 * server writes by itself refused whoever the person is.
 */

import {
  clearIdentitySnapshot,
  ensureSyntheticIdentity,
  type IdentitySnapshot,
  type PriorOfWrite,
  type ResolvedAuditEntry,
  refreshIdentitySnapshotFromHostStorage,
  resetAuditSink,
  setAuditSink,
} from '@openheaders/core/identity';
import { setHostStorage } from '@openheaders/core/storage';
import { EXTENSION_WORKSPACE_GLOBAL_SCOPE, type MutationEnvelope } from '@openheaders/core/sync';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { judgePersonWrite, type WriteRefusal } from '../../../src/sync/door';
import { madeFor } from '../../../src/sync/write-source';
import { createHostStorageFake } from '../client/_host-storage-fake';
import {
  aLayoutWrite,
  aPeopleWrite,
  aRuleWrite,
  EDITOR,
  JOHN_DOE,
  NOTHING_HELD,
  OPERATOR,
  OTHER_WORKSPACE,
  OWNER,
  theActivePointer,
  theDeleteOf,
  theSlotOf,
  VIEWER,
  WORKSPACE,
} from './_people';

let audits: ResolvedAuditEntry[];

beforeEach(() => {
  audits = [];
  setAuditSink((entry) => audits.push(entry));
});

afterEach(() => {
  resetAuditSink();
});

const judgedAs = (
  snapshot: IdentitySnapshot | null,
  writes: readonly MutationEnvelope[],
  prior: PriorOfWrite = NOTHING_HELD,
): WriteRefusal | null => judgePersonWrite(writes, madeFor({ userId: JOHN_DOE, snapshot }), prior);

const denied = (first: MutationEnvelope, detail: string): WriteRefusal => ({
  mutationId: first.mutationId,
  status: 'permission-denied',
  detail,
});

describe("a person's batch at the door", () => {
  it('is refused for the act a write asks, named with the workspace it was judged on', () => {
    const rule = aRuleWrite();

    expect(judgedAs(VIEWER, [rule, aLayoutWrite()])).toEqual(
      denied(rule, `permission denied: rule:update on ${WORKSPACE} (insufficient-workspace-role)`),
    );
    expect(audits).toHaveLength(1);
    expect(audits[0]).toMatchObject({
      actorUserId: JOHN_DOE,
      capability: 'workspace.write',
      act: 'rule:update',
      workspaceId: WORKSPACE,
      decision: { allow: false, reason: 'insufficient-workspace-role' },
    });
  });

  it('is taken in one row under its capability, on the workspace of its first write, naming no act', () => {
    expect(judgedAs(EDITOR, [aRuleWrite(), aLayoutWrite()])).toBeNull();

    expect(audits).toHaveLength(1);
    expect(audits[0]).toMatchObject({
      capability: 'workspace.write',
      workspaceId: WORKSPACE,
      decision: { allow: true },
    });
    expect(audits[0]?.act).toBeUndefined();
  });

  it('is taken outside the table whatever they hold', () => {
    expect(judgedAs(VIEWER, [aLayoutWrite()])).toBeNull();
    expect(audits).toMatchObject([{ workspaceId: WORKSPACE, decision: { allow: true } }]);
  });

  it("has a workspace's delete judged on that workspace, not on the list it is written to", () => {
    expect(judgedAs(OWNER, [theDeleteOf(WORKSPACE)])).toBeNull();

    const deletion = theDeleteOf(WORKSPACE);
    expect(judgedAs(EDITOR, [deletion])).toEqual(
      denied(deletion, `permission denied: workspace:delete on ${WORKSPACE} (insufficient-workspace-role)`),
    );
    expect(audits.at(-1)).toMatchObject({ act: 'workspace:delete', workspaceId: WORKSPACE });
  });

  it("has a write that is the operator's alone asked of the operator, and names no act when refusing it", () => {
    expect(judgedAs(OPERATOR, [theActivePointer()])).toBeNull();

    const pointer = theActivePointer();
    expect(judgedAs(OWNER, [pointer])).toEqual(
      denied(
        pointer,
        `permission denied: workspace.write on ${EXTENSION_WORKSPACE_GLOBAL_SCOPE} (not-daemon-operator)`,
      ),
    );
    expect(audits.at(-1)?.act).toBeUndefined();
  });

  it('reads what is held before the write: a slot not held is a creation, one held an update', () => {
    const holdingTheSlot: PriorOfWrite = { setMember: ({ itemId }) => (itemId === WORKSPACE ? {} : undefined) };

    expect(judgedAs(EDITOR, [theSlotOf(WORKSPACE)], holdingTheSlot)).toBeNull();

    const made = theSlotOf(OTHER_WORKSPACE);
    expect(judgedAs(EDITOR, [made], holdingTheSlot)).toEqual(
      denied(made, `permission denied: workspace:create on ${OTHER_WORKSPACE} (workspace-create-not-granted)`),
    );
  });

  it('is refused as nobody when no identity is resolved, a batch outside the table included', () => {
    const layout = aLayoutWrite();

    expect(judgedAs(null, [layout])).toEqual(
      denied(layout, `permission denied: workspace.write on ${WORKSPACE} (no-current-user)`),
    );
    expect(audits).toHaveLength(1);
    expect(audits[0]?.act).toBeUndefined();
  });
});

describe('a batch that names a record the server writes by itself', () => {
  it.each([
    ['the operator', OPERATOR],
    ['a viewer', VIEWER],
    ['nobody', null],
  ])('is refused for %s, naming the write, with no audit row', (_who, snapshot) => {
    const row = aPeopleWrite();

    expect(judgedAs(snapshot, [aRuleWrite(), row])).toEqual(denied(row, "people is the server's alone to write"));
    expect(audits).toEqual([]);
  });
});

describe('who is judged', () => {
  beforeEach(() => {
    clearIdentitySnapshot();
    setHostStorage(createHostStorageFake());
  });

  afterEach(() => {
    clearIdentitySnapshot();
  });

  it("is the host's own person where the write is said bare, read as the write is applied", async () => {
    const rule = aRuleWrite();
    expect(judgePersonWrite([rule], 'person', NOTHING_HELD)).toEqual(
      denied(rule, `permission denied: workspace.write on ${WORKSPACE} (no-current-user)`),
    );
    expect(audits.at(-1)?.actorUserId).toBe('unknown');

    const operator = await ensureSyntheticIdentity({ hostKind: 'browser', now: '2026-12-08T00:00:00.000Z' });
    await refreshIdentitySnapshotFromHostStorage();

    expect(judgePersonWrite([aRuleWrite()], 'person', NOTHING_HELD)).toBeNull();
    expect(audits.at(-1)).toMatchObject({ actorUserId: operator.user.id, decision: { allow: true } });
  });

  it("is the named person by what their caller resolved, whoever the host's own person is", async () => {
    await ensureSyntheticIdentity({ hostKind: 'daemon', now: '2026-12-08T00:00:00.000Z' });
    await refreshIdentitySnapshotFromHostStorage();
    const rule = aRuleWrite();

    expect(judgedAs(VIEWER, [rule])).toEqual(
      denied(rule, `permission denied: rule:update on ${WORKSPACE} (insufficient-workspace-role)`),
    );
    expect(audits.at(-1)?.actorUserId).toBe(JOHN_DOE);
  });
});
