/**
 * The host's side of the acts a server tells — frame claiming, the fold
 * into the delivering wire's own entry, and the WELCOME's rule. The slot
 * and its writers run for real on a host-storage fake.
 */

import {
  SYNC_ACTS_TYPE,
  SYNC_MUTATION_TYPE,
  type SyncActsChangeMessage,
  type SyncActsWholeMessage,
} from '@openheaders/core/protocol';
import { hostStorage, OH, setHostStorage } from '@openheaders/core/storage';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { handleIncomingActsFrame, heedWelcomeTellsActs } from '../../../src/sync/client/acts-receiver';
import { createHostStorageFake } from './_host-storage-fake';

const TEAM_SERVER = { backendId: 'backend-team', isLoopback: () => false };
const DESKTOP_APP = { backendId: 'backend-desktop', isLoopback: () => true };

const READS = ['workspace:read', 'activity:read'];
const EDITS = ['workspace:read', 'rule:update', 'request:run'];

const WHOLE: SyncActsWholeMessage = {
  type: SYNC_ACTS_TYPE,
  whole: true,
  known: ['workspace:read', 'activity:read', 'rule:update', 'request:run', 'user:read'],
  server: [],
  lists: [READS],
  workspaces: { 'ws-docs': 0 },
};

const PROMOTED: SyncActsChangeMessage = {
  type: SYNC_ACTS_TYPE,
  whole: false,
  lists: [EDITS],
  workspaces: { 'ws-docs': 0 },
};

const KEPT_WHOLE = { known: WHOLE.known, server: [], lists: [READS], workspaces: { 'ws-docs': 0 } };

async function expectKept(kept: Record<string, unknown> | undefined): Promise<void> {
  await vi.waitFor(async () => expect(await hostStorage.get(OH.backendActs)).toEqual(kept));
}

beforeEach(() => {
  setHostStorage(createHostStorageFake());
});

describe('handleIncomingActsFrame', () => {
  it('leaves other frames unclaimed', async () => {
    expect(await handleIncomingActsFrame({ type: SYNC_MUTATION_TYPE }, TEAM_SERVER)).toBe(false);
    expect(await handleIncomingActsFrame({ whole: true }, TEAM_SERVER)).toBe(false);
    expect(await handleIncomingActsFrame(null, TEAM_SERVER)).toBe(false);
    expect(await handleIncomingActsFrame('nope', TEAM_SERVER)).toBe(false);
    expect(await hostStorage.get(OH.backendActs)).toBeUndefined();
  });

  it('claims but drops a malformed frame', async () => {
    expect(await handleIncomingActsFrame({ type: SYNC_ACTS_TYPE }, TEAM_SERVER)).toBe(true);
    expect(await handleIncomingActsFrame({ ...WHOLE, known: undefined }, TEAM_SERVER)).toBe(true);
    expect(await hostStorage.get(OH.backendActs)).toBeUndefined();
  });

  it('claims but drops a frame whose workspace points outside its lists', async () => {
    expect(await handleIncomingActsFrame({ ...WHOLE, workspaces: { 'ws-docs': 1 } }, TEAM_SERVER)).toBe(true);
    expect(await hostStorage.get(OH.backendActs)).toBeUndefined();
  });

  it("keeps a whole message under the delivering wire's backend", async () => {
    expect(await handleIncomingActsFrame(WHOLE, TEAM_SERVER)).toBe(true);

    expect(await hostStorage.get(OH.backendActs)).toEqual({ 'backend-team': KEPT_WHOLE });
  });

  it('folds a change into what that wire delivered before', async () => {
    await handleIncomingActsFrame(WHOLE, TEAM_SERVER);

    expect(await handleIncomingActsFrame(PROMOTED, TEAM_SERVER)).toBe(true);

    expect(await hostStorage.get(OH.backendActs)).toEqual({ 'backend-team': { ...KEPT_WHOLE, lists: [EDITS] } });
  });

  it('claims a change that arrives with no whole message kept, and keeps nothing', async () => {
    expect(await handleIncomingActsFrame(PROMOTED, TEAM_SERVER)).toBe(true);

    expect(await hostStorage.get(OH.backendActs)).toBeUndefined();
  });

  it("a wire writes its own backend's entry and never another's", async () => {
    await handleIncomingActsFrame(WHOLE, TEAM_SERVER);
    await handleIncomingActsFrame({ ...WHOLE, server: ['user:read'] }, DESKTOP_APP);

    await handleIncomingActsFrame(PROMOTED, DESKTOP_APP);

    expect(await hostStorage.get(OH.backendActs)).toEqual({
      'backend-team': KEPT_WHOLE,
      'backend-desktop': { ...KEPT_WHOLE, server: ['user:read'], lists: [EDITS] },
    });
  });
});

describe('heedWelcomeTellsActs', () => {
  it("a backend that does not tell acts loses its entry, and the other backend's stays", async () => {
    await handleIncomingActsFrame(WHOLE, TEAM_SERVER);
    await handleIncomingActsFrame(WHOLE, DESKTOP_APP);

    heedWelcomeTellsActs('backend-team', false);

    await expectKept({ 'backend-desktop': KEPT_WHOLE });
  });

  it('a backend that tells acts keeps its entry until its next whole message', async () => {
    await handleIncomingActsFrame(WHOLE, TEAM_SERVER);

    heedWelcomeTellsActs('backend-team', true);
    await handleIncomingActsFrame({ ...WHOLE, lists: [EDITS] }, TEAM_SERVER);

    expect(await hostStorage.get(OH.backendActs)).toEqual({ 'backend-team': { ...KEPT_WHOLE, lists: [EDITS] } });
  });

  it('a clear and the whole message behind it land in that order', async () => {
    await handleIncomingActsFrame(WHOLE, TEAM_SERVER);

    heedWelcomeTellsActs('backend-team', false);
    await handleIncomingActsFrame({ ...WHOLE, lists: [EDITS] }, TEAM_SERVER);

    expect(await hostStorage.get(OH.backendActs)).toEqual({ 'backend-team': { ...KEPT_WHOLE, lists: [EDITS] } });
  });
});
