/**
 * Trust at arrival at the tab's door: the four channels are answered in
 * the tab, over its own storage, and nothing of them goes up the wire to
 * the server.
 */

import { setHostLogger } from '@openheaders/core/logger';
import { type HostStorage, type StorageKey, setHostStorage } from '@openheaders/core/storage';
import { ARRIVAL_TRUST_RPC_TYPES } from '@openheaders/oracle/rpc';
import { setOracleHostHooks } from '@openheaders/oracle/sync';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { dispatchWebRpc } from '@/host/web-rpc-dispatch';
import { setWireRpcSender } from '@/host/wire-rpc';

const RECORD_KEY = 'oh.ws.ws-joined.arrivalTrust';
const HELD = { workspaceHeld: true, heldCollections: ['col00001'] };

/** Each of the four, asked in full. */
const ASKED_IN_FULL = ARRIVAL_TRUST_RPC_TYPES.map((type) => ({ type, workspaceId: 'ws-joined', uid: 'col00001' }));

let store: Map<string, unknown>;
let sentUp: Record<string, unknown>[];

beforeAll(() => {
  setHostLogger({ error() {}, warn() {}, info() {}, debug() {} });
});

beforeEach(() => {
  store = new Map<string, unknown>([[RECORD_KEY, HELD]]);
  const storage = {
    async get<T>(spec: StorageKey<T>): Promise<T | undefined> {
      return store.get(spec.key) as T | undefined;
    },
    async set<T>(spec: StorageKey<T>, value: T): Promise<void> {
      store.set(spec.key, value);
    },
    async remove(): Promise<void> {},
    subscribe() {
      return () => {};
    },
  };
  setHostStorage(storage as unknown as HostStorage);
  setOracleHostHooks({ keepsArrivalTrust: true });
  sentUp = [];
  setWireRpcSender((frame) => {
    sentUp.push(frame);
    return true;
  });
});

afterEach(() => {
  setOracleHostHooks({});
});

describe('the four channels, asked of the tab', () => {
  it('trusts the workspace in the tab’s own storage', async () => {
    expect(await dispatchWebRpc({ type: 'oh.arrivalTrust.trustWorkspace', workspaceId: 'ws-joined' })).toEqual({
      success: true,
    });
    expect(store.get(RECORD_KEY)).toEqual({ workspaceHeld: false, heldCollections: ['col00001'] });
  });

  it('answers each of the four, each change landing in the record and none sent up the wire', async () => {
    const afterEachChange = [
      { workspaceHeld: true, heldCollections: [] },
      { workspaceHeld: false, heldCollections: [] },
      { workspaceHeld: false, heldCollections: ['col00001'] },
      { workspaceHeld: true, heldCollections: ['col00001'] },
    ];
    for (const [index, message] of ASKED_IN_FULL.entries()) {
      expect(await dispatchWebRpc(message)).toEqual({ success: true });
      expect(store.get(RECORD_KEY)).toEqual(afterEachChange[index]);
    }
    expect(sentUp).toEqual([]);
  });
});
