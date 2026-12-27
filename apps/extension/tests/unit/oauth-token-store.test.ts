/**
 * oauth-token-store — verifies workspace scoping + change-listener
 * semantics over the real engine of each workspace: every write goes
 * through the engine of the workspace it names, the active one or not,
 * and is read back after that workspace's service is built again.
 * Storage is the same chrome.storage Map-backing the rest of the store
 * tests use.
 */

import type { WorkspaceAct } from '@openheaders/core/identity';
import type { OAuth2TokenBundle } from '@openheaders/core/oauth';
import type { OAuth2Auth } from '@openheaders/core/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@utils/logger', () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

vi.mock('@/background/modules/workspace/workspace-store', () => ({
  getActiveWorkspaceId: vi.fn(() => 'ws-oauth'),
}));

import {
  installBackingStorage,
  installHostStorage,
  seedSensitiveStorage,
  snapshotStorage,
} from '../helpers/chrome-storage-backing';

const ACTIVE = 'ws-oauth';
const OTHER = 'ws-payments';
const SLOT_OF_ACTIVE = 'oh.ws.ws-oauth.oauth';
const SLOT_OF_OTHER = 'oh.ws.ws-payments.oauth';

let store: typeof import('@openheaders/oracle/entity/oauth-token-store');
let service: typeof import('@openheaders/oracle/sync/service');

beforeEach(async () => {
  installBackingStorage();
  vi.resetModules();
  await installHostStorage();
  const { setOracleHostHooks } = await import('@openheaders/oracle/sync');
  setOracleHostHooks({ getActiveWorkspaceId: () => ACTIVE });
  // A person's write is judged at the engine's door: John Doe owns the Org both workspaces are in.
  const { installTestIdentitySnapshot } = await import('../helpers/identity-snapshot');
  installTestIdentitySnapshot();
  const { InMemoryMutationLog } = await import('@openheaders/oracle/sync/mutation-log');
  const { InMemoryPendingIntents } = await import('@openheaders/oracle/sync/pending-intents');
  service = await import('@openheaders/oracle/sync/service');
  service.__initSyncServiceForTests(ACTIVE);
  // One log a workspace, kept across builds: a service built again replays what the one before it wrote.
  const logs = new Map<string, InstanceType<typeof InMemoryMutationLog>>();
  service.__setWireDepsFactoryForTests((id) => {
    const log = logs.get(id) ?? new InMemoryMutationLog();
    logs.set(id, log);
    return {
      workspaceId: id,
      log,
      intents: new InMemoryPendingIntents(),
      lock: (_ws, _t, _id, fn) => Promise.resolve().then(fn),
      recompile: () => {},
      sink: () => {},
      remadeSink: () => {},
      awarenessSink: () => {},
    };
  });
  store = await import('@openheaders/oracle/entity/oauth-token-store');
});

afterEach(() => {
  service.dispose();
});

function fixtureBundle(overrides: Partial<OAuth2TokenBundle> = {}): OAuth2TokenBundle {
  return {
    accessToken: 'at-xyz',
    tokenType: 'Bearer',
    scope: 'read',
    issuedAt: 1_000_000,
    expiresAt: 1_000_000 + 3600_000,
    ...overrides,
  };
}

const refreshConfig: OAuth2Auth = {
  type: 'oauth2',
  credentialRef: 'cred-1',
  flow: 'authorization-code-pkce',
  authorizationEndpoint: 'https://auth.openheaders.io/authorize',
  tokenEndpoint: 'https://auth.openheaders.io/token',
  clientId: 'client-xyz',
  scopes: ['read'],
};

describe('oauth-token-store', () => {
  it('putTokenBundle + getTokenBundle round-trip by credentialRef', async () => {
    await store.putTokenBundle('cred-1', fixtureBundle({ accessToken: 'first' }), 'person');
    const roundtrip = await store.getTokenBundle('cred-1');
    expect(roundtrip?.accessToken).toBe('first');
  });

  it('getTokenBundle returns null for unknown credentialRef', async () => {
    expect(await store.getTokenBundle('missing')).toBeNull();
  });

  it('listTokenBundles returns every credential as a map copy', async () => {
    await store.putTokenBundle('cred-1', fixtureBundle({ accessToken: 'one' }), 'person');
    await store.putTokenBundle('cred-2', fixtureBundle({ accessToken: 'two' }), 'person');
    const all = await store.listTokenBundles();
    expect(all['cred-1']?.accessToken).toBe('one');
    expect(all['cred-2']?.accessToken).toBe('two');

    all['cred-3'] = fixtureBundle({ accessToken: 'three' });
    expect(await store.listTokenBundles()).not.toHaveProperty('cred-3');
  });

  it('deleteTokenBundle returns true when removing, false when absent', async () => {
    await store.putTokenBundle('cred-1', fixtureBundle(), 'person');
    expect(await store.deleteTokenBundle('cred-1')).toBe(true);
    expect(await store.deleteTokenBundle('cred-1')).toBe(false);
  });

  it("purgeOAuthForWorkspace removes the workspace's stored slot", async () => {
    await store.putTokenBundle('cred-1', fixtureBundle(), 'person');
    await store.putTokenBundle('cred-2', fixtureBundle(), 'person');
    await vi.waitFor(() => expect(snapshotStorage()[SLOT_OF_ACTIVE]).toBeDefined());
    await store.purgeOAuthForWorkspace(ACTIVE);
    expect(snapshotStorage()[SLOT_OF_ACTIVE]).toBeUndefined();
  });

  it('getTokenBundle answers null after a purge of the workspace the mirror follows', async () => {
    await store.putTokenBundle('cred-1', fixtureBundle({ accessToken: 'mirrored' }), 'person');
    store.wireOAuthSyncEngine();
    expect((await store.getTokenBundle('cred-1'))?.accessToken).toBe('mirrored');

    await store.purgeOAuthForWorkspace(ACTIVE);

    expect(await store.getTokenBundle('cred-1')).toBeNull();
  });

  it('lands every one of several puts made at once', async () => {
    const puts = Array.from({ length: 5 }, (_, i) =>
      store.putTokenBundle(`cred-${i}`, fixtureBundle({ accessToken: `t${i}` }), 'person'),
    );
    await Promise.all(puts);
    const all = await store.listTokenBundles();
    expect(Object.keys(all)).toHaveLength(5);
  });

  it('fires onOAuthStoreChange listener after putTokenBundle', async () => {
    const spy = vi.fn();
    const unsub = store.onOAuthStoreChange(spy);
    await store.putTokenBundle('cred-1', fixtureBundle(), 'person');
    expect(spy).toHaveBeenCalledTimes(1);
    unsub();
  });

  it('fires listener after successful delete; stays silent on no-op delete', async () => {
    await store.putTokenBundle('cred-1', fixtureBundle(), 'person');
    const spy = vi.fn();
    const unsub = store.onOAuthStoreChange(spy);
    await store.deleteTokenBundle('cred-1');
    expect(spy).toHaveBeenCalledTimes(1);
    await store.deleteTokenBundle('missing');
    expect(spy).toHaveBeenCalledTimes(1);
    unsub();
  });
});

describe('oauth-token-store — a workspace that is not the active one', () => {
  it('holds its bundle apart from the active workspace', async () => {
    await store.putTokenBundle('cred-1', fixtureBundle({ accessToken: 'theirs' }), 'host', undefined, OTHER);

    expect((await store.getTokenBundle('cred-1', OTHER))?.accessToken).toBe('theirs');
    expect(await store.getTokenBundle('cred-1')).toBeNull();
    expect(await store.listTokenBundles(OTHER)).toEqual({ 'cred-1': fixtureBundle({ accessToken: 'theirs' }) });
  });

  it('reads a newer bundle back after its service is built again', async () => {
    await store.putTokenBundle('cred-1', fixtureBundle({ accessToken: 'first' }), 'person', undefined, OTHER);
    await store.putTokenBundle('cred-1', fixtureBundle({ accessToken: 'second' }), 'host', undefined, OTHER);

    service.disposeWorkspace(OTHER);

    expect((await store.getTokenBundle('cred-1', OTHER))?.accessToken).toBe('second');
  });

  it("writes the workspace's stored slot, which the scheduler enumerates", async () => {
    await store.putTokenBundle('cred-1', fixtureBundle(), 'host', undefined, OTHER);

    await vi.waitFor(() => expect(snapshotStorage()[SLOT_OF_OTHER]).toBeDefined());
  });

  it('keeps the refresh config a later put does not name', async () => {
    await store.putTokenBundle('cred-1', fixtureBundle(), 'person', refreshConfig, OTHER);
    await store.putTokenBundle('cred-1', fixtureBundle({ accessToken: 'renewed' }), 'host', undefined, OTHER);

    expect(await store.getRefreshConfig('cred-1', OTHER)).toEqual(refreshConfig);
  });

  it('counts refresh failures up, and from one again after a put', async () => {
    const failuresAfterOneMore = async (): Promise<number> =>
      (await store.recordRefreshError('cred-1', 'the token endpoint said 500', OTHER)).consecutiveFailures;
    await store.putTokenBundle('cred-1', fixtureBundle(), 'person', undefined, OTHER);

    expect(await failuresAfterOneMore()).toBe(1);
    expect(await failuresAfterOneMore()).toBe(2);

    await store.putTokenBundle('cred-1', fixtureBundle({ accessToken: 'renewed' }), 'host', undefined, OTHER);
    expect(await failuresAfterOneMore()).toBe(1);
  });

  it('deletes a bundle with its refresh config, and answers false for one it does not hold', async () => {
    await store.putTokenBundle('cred-1', fixtureBundle(), 'person', refreshConfig, OTHER);

    expect(await store.deleteTokenBundle('cred-1', OTHER)).toBe(true);
    expect(await store.getTokenBundle('cred-1', OTHER)).toBeNull();
    expect(await store.getRefreshConfig('cred-1', OTHER)).toBeNull();
    expect(await store.deleteTokenBundle('cred-1', OTHER)).toBe(false);
  });

  it('tells a listener the workspace a write named', async () => {
    const told: string[] = [];
    const unsub = store.onOAuthStoreChange((workspaceId) => told.push(workspaceId));
    await store.putTokenBundle('cred-1', fixtureBundle(), 'host', undefined, OTHER);
    unsub();

    expect(told).toEqual([OTHER]);
  });

  it('leaves no engine of it resident after a put and a read', async () => {
    await store.putTokenBundle('cred-1', fixtureBundle(), 'host', undefined, OTHER);
    await store.getTokenBundle('cred-1', OTHER);

    expect(service.getOracleForWorkspace(OTHER)).toBeNull();
  });
});

describe('oauth-token-store — a realm that holds no engine', () => {
  // A workspace no other case writes: a put an earlier case is still storing lands in a slot of its own.
  const STORED_IN = 'ws-billing';

  it("reads a workspace's stored slot and builds no service for it", async () => {
    const built: string[] = [];
    service.__setWireDepsFactoryForTests((id) => {
      built.push(id);
      throw new Error('this realm builds no service');
    });
    await seedSensitiveStorage(`oh.ws.${STORED_IN}.oauth`, {
      schemaVersion: 5,
      tokens: { 'cred-1': fixtureBundle({ accessToken: 'stored' }) },
      configs: { 'cred-1': refreshConfig },
      refreshErrors: {},
    });

    store.readOAuthBundlesOffStoredSlots();

    expect((await store.getTokenBundle('cred-1', STORED_IN))?.accessToken).toBe('stored');
    expect(await store.getRefreshConfig('cred-1', STORED_IN)).toEqual(refreshConfig);
    expect(await store.listTokenBundles(STORED_IN)).toEqual({ 'cred-1': fixtureBundle({ accessToken: 'stored' }) });
    expect(await store.getTokenBundle('cred-2', STORED_IN)).toBeNull();
    expect(built).toEqual([]);
  });
});

describe('oauth-token-store — a workspace whose server says what the person holds', () => {
  // A credential no other case writes: a slot an earlier case's put is still storing can seed its own into this one.
  const SEATED = 'cred-seated';
  const READS: readonly WorkspaceAct[] = ['workspace:read'];
  const RUNS: readonly WorkspaceAct[] = [...READS, 'request:run'];

  let seat: (acts: readonly WorkspaceAct[]) => void;

  beforeEach(async () => {
    const { ensureSyntheticIdentity, installIdentitySnapshot } = await import('@openheaders/core/identity');
    const person = await ensureSyntheticIdentity({ hostKind: 'browser', now: '2026-12-10T00:00:00.000Z' });
    seat = (acts) => {
      installIdentitySnapshot({ record: person, wras: [], saidActsByWorkspaceId: new Map([[OTHER, new Set(acts)]]) });
    };
  });

  it("refuses a put of a person who may not run requests there, and takes the host's renewal", async () => {
    seat(READS);

    await expect(
      store.putTokenBundle(SEATED, fixtureBundle({ accessToken: 'pressed' }), 'person', undefined, OTHER),
    ).rejects.toThrow('permission-denied');
    expect(await store.getTokenBundle(SEATED, OTHER)).toBeNull();

    await store.putTokenBundle(SEATED, fixtureBundle({ accessToken: 'renewed' }), 'host', undefined, OTHER);
    expect((await store.getTokenBundle(SEATED, OTHER))?.accessToken).toBe('renewed');
  });

  it("refuses that person's delete and keeps the bundle, and takes the host's count of a failure", async () => {
    seat(RUNS);
    await store.putTokenBundle(SEATED, fixtureBundle({ accessToken: 'kept' }), 'person', undefined, OTHER);
    seat(READS);

    await expect(store.deleteTokenBundle(SEATED, OTHER)).rejects.toThrow('permission-denied');
    expect((await store.getTokenBundle(SEATED, OTHER))?.accessToken).toBe('kept');

    const counted = await store.recordRefreshError(SEATED, 'the token endpoint said 500', OTHER);
    expect(counted.consecutiveFailures).toBe(1);
  });
});
