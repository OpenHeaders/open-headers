/**
 * The host's side of a back end's answer to a write this host sent:
 * which frames are claimed, what a refusal is handed on as, and what
 * tells nobody.
 */

import {
  SYNC_ACTS_TYPE,
  SYNC_MUTATION_BATCH_TYPE,
  SYNC_MUTATION_TYPE,
  type SyncMutationRefusal,
} from '@openheaders/core/protocol';
import { EXTENSION_WORKSPACE_GLOBAL_SCOPE } from '@openheaders/core/sync';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  handleIncomingMutationReplyFrame,
  setMutationReplyRefusalSink,
} from '../../../src/sync/client/mutation-reply-receiver';
import type { RefusedWrites } from '../../../src/sync/refusal/refused-writes';

const TEAM_SERVER = { backendId: 'backend-team', isLoopback: () => false };
const DESKTOP_APP = { backendId: 'backend-desktop', isLoopback: () => true };

const REPLY = `${SYNC_MUTATION_TYPE}:response`;
const BATCH_REPLY = `${SYNC_MUTATION_BATCH_TYPE}:response`;

const WORKSPACE = 'ws-payments';

/** A rename of the workspace's row: the refusal names the workspace, its write lives in the list's scope. */
const RENAME_REFUSED: SyncMutationRefusal = {
  ok: false,
  code: 'permission-denied',
  scopeId: EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  capability: 'workspace.write',
  workspaceId: WORKSPACE,
  reason: 'insufficient-workspace-role',
  mutationIds: ['rename'],
};

const REMOVAL_REFUSED: SyncMutationRefusal = {
  ...RENAME_REFUSED,
  act: 'workspace:delete',
  mutationIds: ['removal'],
};

let taken: RefusedWrites[][];
let uncaught: unknown[];

const takes = async (refused: readonly RefusedWrites[]): Promise<void> => {
  taken.push([...refused]);
};

const noteUncaught = (reason: unknown): void => {
  uncaught.push(reason);
};

/** The process tells of a rejection nobody caught once a turn of the loop has passed. */
const turn = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  taken = [];
  uncaught = [];
  process.on('unhandledRejection', noteUncaught);
  setMutationReplyRefusalSink(takes);
});

afterEach(() => {
  process.off('unhandledRejection', noteUncaught);
});

describe('handleIncomingMutationReplyFrame', () => {
  it('leaves other frames unclaimed', () => {
    expect(handleIncomingMutationReplyFrame({ type: SYNC_MUTATION_TYPE }, TEAM_SERVER)).toBe(false);
    expect(handleIncomingMutationReplyFrame({ type: SYNC_ACTS_TYPE }, TEAM_SERVER)).toBe(false);
    expect(handleIncomingMutationReplyFrame({ type: 'oh.sync.snapshotFiles:response' }, TEAM_SERVER)).toBe(false);
    expect(handleIncomingMutationReplyFrame({ payload: RENAME_REFUSED }, TEAM_SERVER)).toBe(false);
    expect(handleIncomingMutationReplyFrame({ type: 7, payload: RENAME_REFUSED }, TEAM_SERVER)).toBe(false);
    expect(handleIncomingMutationReplyFrame(null, TEAM_SERVER)).toBe(false);
    expect(handleIncomingMutationReplyFrame('nope', TEAM_SERVER)).toBe(false);

    expect(taken).toEqual([]);
  });

  it('claims a yes and tells nobody', () => {
    expect(handleIncomingMutationReplyFrame({ type: REPLY, payload: { ok: true } }, TEAM_SERVER)).toBe(true);
    expect(handleIncomingMutationReplyFrame({ type: BATCH_REPLY, payload: { ok: true } }, TEAM_SERVER)).toBe(true);

    expect(taken).toEqual([]);
  });

  it('hands a refusal on with the scope its writes live in and the back end that said it', () => {
    expect(handleIncomingMutationReplyFrame({ type: REPLY, payload: RENAME_REFUSED }, TEAM_SERVER)).toBe(true);

    expect(taken).toEqual([
      [{ scopeId: EXTENSION_WORKSPACE_GLOBAL_SCOPE, mutationIds: ['rename'], backendId: 'backend-team' }],
    ]);
  });

  it('hands the act on where the refusal names one', () => {
    handleIncomingMutationReplyFrame({ type: REPLY, payload: REMOVAL_REFUSED }, DESKTOP_APP);

    expect(taken).toEqual([
      [
        {
          scopeId: EXTENSION_WORKSPACE_GLOBAL_SCOPE,
          mutationIds: ['removal'],
          act: 'workspace:delete',
          backendId: 'backend-desktop',
        },
      ],
    ]);
  });

  it("hands a batch's refusal on with every write it names", () => {
    const batch = { ...RENAME_REFUSED, scopeId: WORKSPACE, mutationIds: ['first', 'second'] };

    expect(handleIncomingMutationReplyFrame({ type: BATCH_REPLY, payload: batch }, TEAM_SERVER)).toBe(true);

    expect(taken).toEqual([[{ scopeId: WORKSPACE, mutationIds: ['first', 'second'], backendId: 'backend-team' }]]);
  });

  it('claims but drops a malformed reply', () => {
    expect(handleIncomingMutationReplyFrame({ type: REPLY }, TEAM_SERVER)).toBe(true);
    expect(handleIncomingMutationReplyFrame({ type: REPLY, payload: { ok: false } }, TEAM_SERVER)).toBe(true);
    expect(
      handleIncomingMutationReplyFrame(
        { type: REPLY, payload: { ...RENAME_REFUSED, scopeId: undefined } },
        TEAM_SERVER,
      ),
    ).toBe(true);
    expect(
      handleIncomingMutationReplyFrame({ type: REPLY, payload: { ...RENAME_REFUSED, mutationIds: [] } }, TEAM_SERVER),
    ).toBe(true);
    expect(
      handleIncomingMutationReplyFrame({ type: REPLY, payload: { ...RENAME_REFUSED, code: 'elsewhere' } }, TEAM_SERVER),
    ).toBe(true);

    expect(taken).toEqual([]);
  });

  it('claims a reply that says the frame threw, and tells nobody', () => {
    expect(handleIncomingMutationReplyFrame({ type: REPLY, __error: 'apply failed' }, TEAM_SERVER)).toBe(true);
    expect(
      handleIncomingMutationReplyFrame({ type: REPLY, __error: 'apply failed', payload: RENAME_REFUSED }, TEAM_SERVER),
    ).toBe(true);

    expect(taken).toEqual([]);
  });

  it('claims a refusal and drops it with no sink installed', () => {
    setMutationReplyRefusalSink(null);

    expect(handleIncomingMutationReplyFrame({ type: REPLY, payload: RENAME_REFUSED }, TEAM_SERVER)).toBe(true);

    expect(taken).toEqual([]);
  });

  it('does not wait for the sink, and stays whole where the sink rejects', async () => {
    let asked = 0;
    setMutationReplyRefusalSink(() => {
      asked += 1;
      return Promise.reject(new Error('not taken'));
    });

    expect(handleIncomingMutationReplyFrame({ type: REPLY, payload: RENAME_REFUSED }, TEAM_SERVER)).toBe(true);
    await turn();

    setMutationReplyRefusalSink(takes);
    handleIncomingMutationReplyFrame({ type: REPLY, payload: REMOVAL_REFUSED }, TEAM_SERVER);

    expect(asked).toBe(1);
    expect(taken.map(([refused]) => refused?.mutationIds)).toEqual([['removal']]);
    expect(uncaught).toEqual([]);
  });
});
