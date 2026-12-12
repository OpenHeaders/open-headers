/**
 * The web tab's inbound router and the acts its serving daemon tells: an
 * `oh.sync.acts` frame is claimed and kept under the tab's one backend
 * id, in the tab's own storage, and is there after a reload. Runs
 * against fake-indexeddb: the tab's real host storage, fresh per case.
 */

import { IDBFactory } from 'fake-indexeddb';
import 'fake-indexeddb/auto';
import { setHostLogger } from '@openheaders/core/logger';
import {
  SYNC_ACTS_TYPE,
  SYNC_MUTATION_TYPE,
  type SyncActsChangeMessage,
  type SyncActsWholeMessage,
  type SyncMutationRefusal,
} from '@openheaders/core/protocol';
import { OH, setHostStorage } from '@openheaders/core/storage';
import { setMutationReplyRefusalSink } from '@openheaders/oracle/sync/client/mutation-reply-receiver';
import type { RefusedWrites } from '@openheaders/oracle/sync/refusal';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { IdbHostStorage } from '@/host/idb-host-storage';
import { WEB_DAEMON_BACKEND_ID } from '@/host/web-backend-id';
import { handleInboundWireFrame } from '@/host/wire-inbound';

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

describe("the web tab's inbound router and the acts its daemon tells", () => {
  let storage: IdbHostStorage;

  beforeAll(() => {
    setHostLogger({ error() {}, warn() {}, info() {}, debug() {} });
  });

  beforeEach(() => {
    globalThis.indexedDB = new IDBFactory();
    storage = new IdbHostStorage();
    setHostStorage(storage);
  });

  it("claims an acts frame and keeps it under the tab's one backend id", async () => {
    expect(await handleInboundWireFrame(WHOLE)).toBe(true);

    expect(await storage.get(OH.backendActs)).toEqual({ [WEB_DAEMON_BACKEND_ID]: KEPT_WHOLE });
  });

  it('folds a change into what is kept, and a reload finds it', async () => {
    await handleInboundWireFrame(WHOLE);

    expect(await handleInboundWireFrame(PROMOTED)).toBe(true);

    const reloaded = new IdbHostStorage();
    expect(await reloaded.get(OH.backendActs)).toEqual({
      [WEB_DAEMON_BACKEND_ID]: { ...KEPT_WHOLE, lists: [EDITS] },
    });
  });

  it('passes a frame of no kind it reads onward', async () => {
    expect(await handleInboundWireFrame({ type: 'pong' })).toBe(false);

    expect(await storage.get(OH.backendActs)).toBeUndefined();
  });
});

describe("the web tab's inbound router and its daemon's answer to a write the tab sent", () => {
  const REPLY = `${SYNC_MUTATION_TYPE}:response`;

  const REFUSED: SyncMutationRefusal = {
    ok: false,
    code: 'permission-denied',
    scopeId: 'ws-docs',
    capability: 'workspace.write',
    workspaceId: 'ws-docs',
    reason: 'insufficient-workspace-role',
    mutationIds: ['rule-edit'],
  };

  let taken: RefusedWrites[][];

  beforeEach(() => {
    taken = [];
    setMutationReplyRefusalSink(async (refused) => {
      taken.push([...refused]);
    });
  });

  afterEach(() => {
    setMutationReplyRefusalSink(null);
  });

  it("claims a refusal and hands it on under the tab's one backend id", async () => {
    expect(await handleInboundWireFrame({ type: REPLY, payload: REFUSED })).toBe(true);

    expect(taken).toEqual([[{ scopeId: 'ws-docs', mutationIds: ['rule-edit'], backendId: WEB_DAEMON_BACKEND_ID }]]);
  });

  it('claims a yes and tells nobody', async () => {
    expect(await handleInboundWireFrame({ type: REPLY, payload: { ok: true } })).toBe(true);

    expect(taken).toEqual([]);
  });
});
