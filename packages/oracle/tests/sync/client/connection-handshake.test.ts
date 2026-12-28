/**
 * Connection handshake — HELLO/WELCOME FSM coverage (U6.3 Part B).
 *
 * The connection handshake runs once per socket and owns auth + the
 * `onJoinedOrg` Org join. Per-scope catch-up is a separate concern
 * (see scope-catchup-driver.test.ts).
 */
import {
  BACKEND_REACH,
  HANDSHAKE_REJECT_REASONS,
  HANDSHAKE_ROLES,
  PROTOCOL_VERSION,
  SYNC_HELLO_TYPE,
  SYNC_WELCOME_TYPE,
  type SyncWelcomeAccept,
} from '@openheaders/core/protocol';
import { describe, expect, it, vi } from 'vitest';

import { createConnectionHandshake } from '../../../src/sync/client/connection-handshake';

const welcomeAccept: SyncWelcomeAccept = {
  type: SYNC_WELCOME_TYPE,
  accepted: true,
  protocolVersion: PROTOCOL_VERSION,
  role: HANDSHAKE_ROLES.DESKTOP,
  nodeId: 'desktop-1',
  workspaceId: 'ws-1',
  agent: '@openheaders/desktop@0.0.0-test',
};

const TEST_BACKEND_ORG = {
  id: '01900000-0000-7000-8000-0000000000bb',
  name: 'Backend Org',
  hostKind: 'desktop',
  isPrivate: true,
};

function makeDeps(overrides: Partial<Parameters<typeof createConnectionHandshake>[0]> = {}) {
  const send = vi.fn<(frame: object) => boolean>(() => true);
  const onConnected = vi.fn<() => void>();
  const onJoinedOrg = vi.fn<(org: unknown, activeWorkspaceId?: string) => Promise<void>>(async () => {});
  const onRejected = vi.fn<(reason: string, detail?: string) => void>();
  const deps = {
    send,
    role: HANDSHAKE_ROLES.EXTENSION,
    getActiveWorkspaceId: () => 'ws-1' as string | null,
    getNodeId: () => 'sw-1',
    getAgent: () => '@openheaders/extension@0.0.0-test',
    onConnected,
    onJoinedOrg,
    onRejected,
    ...overrides,
  };
  return { deps, send, onConnected, onJoinedOrg, onRejected };
}

describe('createConnectionHandshake', () => {
  it('start() sends HELLO carrying the active workspace + nodeId', async () => {
    const { deps, send } = makeDeps();
    const handshake = createConnectionHandshake(deps);
    await handshake.start();
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0]).toMatchObject({ type: SYNC_HELLO_TYPE, workspaceId: 'ws-1', nodeId: 'sw-1' });
    expect(handshake.state()).toBe('hello-sent');
  });

  it('start() includes the auth token when configured', async () => {
    const { deps, send } = makeDeps({ getAuthToken: () => 'paired-token' });
    const handshake = createConnectionHandshake(deps);
    await handshake.start();
    expect(send.mock.calls[0][0]).toMatchObject({ authToken: 'paired-token' });
  });

  it('start() says the browser, the operating system and the machine name it was given, and none it was not', async () => {
    const said = makeDeps({ browser: 'firefox', platform: 'ubuntu', deviceName: 'johns-laptop' });
    await createConnectionHandshake(said.deps).start();
    expect(said.send.mock.calls[0][0]).toMatchObject({
      browser: 'firefox',
      platform: 'ubuntu',
      deviceName: 'johns-laptop',
    });
    const silent = makeDeps();
    await createConnectionHandshake(silent.deps).start();
    const hello = silent.send.mock.calls[0][0];
    expect(hello).not.toHaveProperty('browser');
    expect(hello).not.toHaveProperty('platform');
    expect(hello).not.toHaveProperty('deviceName');
  });

  it('aborts when no active workspace', async () => {
    const { deps, send } = makeDeps({ getActiveWorkspaceId: () => null });
    const handshake = createConnectionHandshake(deps);
    await handshake.start();
    expect(send).not.toHaveBeenCalled();
    expect(handshake.state()).toBe('aborted');
  });

  it('WELCOME (accept) reaches connected + fires onConnected', async () => {
    const { deps, onConnected } = makeDeps();
    const handshake = createConnectionHandshake(deps);
    await handshake.start();
    await handshake.handle(welcomeAccept);
    expect(handshake.state()).toBe('connected');
    expect(onConnected).toHaveBeenCalledTimes(1);
  });

  it('WELCOME (accept) fires onJoinedOrg before onConnected', async () => {
    const order: string[] = [];
    const { deps } = makeDeps({
      onJoinedOrg: async () => {
        order.push('joined');
      },
      onConnected: () => {
        order.push('connected');
      },
    });
    const handshake = createConnectionHandshake(deps);
    await handshake.start();
    await handshake.handle({ ...welcomeAccept, org: TEST_BACKEND_ORG, activeWorkspaceId: 'backend-ws-7' });
    expect(order).toEqual(['joined', 'connected']);
  });

  it('reaches connected even when onJoinedOrg throws', async () => {
    const { deps, onConnected } = makeDeps({
      onJoinedOrg: async () => {
        throw new Error('storage write failed');
      },
    });
    const handshake = createConnectionHandshake(deps);
    await handshake.start();
    await handshake.handle({ ...welcomeAccept, org: TEST_BACKEND_ORG });
    expect(handshake.state()).toBe('connected');
    expect(onConnected).toHaveBeenCalledTimes(1);
  });

  it('WELCOME (reject) transitions to rejected + fires onRejected', async () => {
    const { deps, onRejected, onConnected } = makeDeps();
    const handshake = createConnectionHandshake(deps);
    await handshake.start();
    await handshake.handle({
      type: SYNC_WELCOME_TYPE,
      accepted: false,
      reason: HANDSHAKE_REJECT_REASONS.AUTH_REQUIRED,
      protocolVersion: PROTOCOL_VERSION,
      detail: 'pairing required',
    });
    expect(handshake.state()).toBe('rejected');
    expect(handshake.rejectReason()).toBe(HANDSHAKE_REJECT_REASONS.AUTH_REQUIRED);
    expect(onRejected).toHaveBeenCalledWith(HANDSHAKE_REJECT_REASONS.AUTH_REQUIRED, 'pairing required');
    expect(onConnected).not.toHaveBeenCalled();
  });

  it('fires onReach with the WELCOME reach value', async () => {
    const onReach = vi.fn();
    const { deps } = makeDeps({ onReach });
    const handshake = createConnectionHandshake(deps);
    await handshake.start();
    await handshake.handle({ ...welcomeAccept, reach: BACKEND_REACH.LAN });
    expect(onReach).toHaveBeenCalledWith(BACKEND_REACH.LAN);
  });

  it('fires onReach with null when the WELCOME omits reach', async () => {
    const onReach = vi.fn();
    const { deps } = makeDeps({ onReach });
    const handshake = createConnectionHandshake(deps);
    await handshake.start();
    await handshake.handle(welcomeAccept);
    expect(onReach).toHaveBeenCalledWith(null);
  });

  it('fires onRunsMocks with true when the WELCOME says the backend runs mocks', async () => {
    const onRunsMocks = vi.fn();
    const { deps } = makeDeps({ onRunsMocks });
    const handshake = createConnectionHandshake(deps);
    await handshake.start();
    await handshake.handle({ ...welcomeAccept, runsMocks: true });
    expect(onRunsMocks).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('fires onRunsMocks with false when the WELCOME does not say so', async () => {
    const onRunsMocks = vi.fn();
    const { deps } = makeDeps({ onRunsMocks });
    const handshake = createConnectionHandshake(deps);
    await handshake.start();
    await handshake.handle(welcomeAccept);
    expect(onRunsMocks).toHaveBeenCalledExactlyOnceWith(false);
  });

  it('a rejected WELCOME says nothing about mocks', async () => {
    const onRunsMocks = vi.fn();
    const { deps } = makeDeps({ onRunsMocks });
    const handshake = createConnectionHandshake(deps);
    await handshake.start();
    await handshake.handle({
      type: SYNC_WELCOME_TYPE,
      accepted: false,
      reason: HANDSHAKE_REJECT_REASONS.AUTH_REQUIRED,
      protocolVersion: PROTOCOL_VERSION,
    });
    expect(onRunsMocks).not.toHaveBeenCalled();
  });

  it.each(['https://mocks.openheaders.io', null])(
    'fires onMocksAddress with what the WELCOME says of the address (%s)',
    async (address) => {
      const onMocksAddress = vi.fn();
      const { deps } = makeDeps({ onMocksAddress });
      const handshake = createConnectionHandshake(deps);
      await handshake.start();
      await handshake.handle({ ...welcomeAccept, mocks: { address } });
      expect(onMocksAddress).toHaveBeenCalledExactlyOnceWith({ address });
    },
  );

  it('fires onMocksAddress with null when the WELCOME does not say', async () => {
    const onMocksAddress = vi.fn();
    const { deps } = makeDeps({ onMocksAddress });
    const handshake = createConnectionHandshake(deps);
    await handshake.start();
    await handshake.handle(welcomeAccept);
    expect(onMocksAddress).toHaveBeenCalledExactlyOnceWith(null);
  });

  it('a word about mocks of a shape this build does not read is nothing said, and the WELCOME is kept', async () => {
    const onMocksAddress = vi.fn();
    const { deps } = makeDeps({ onMocksAddress });
    const handshake = createConnectionHandshake(deps);
    await handshake.start();
    await handshake.handle({ ...welcomeAccept, mocks: { addresses: ['https://mocks.openheaders.io'] } });
    expect(onMocksAddress).toHaveBeenCalledExactlyOnceWith(null);
    expect(handshake.state()).toBe('connected');
  });

  it('a rejected WELCOME says nothing about the address of mocks', async () => {
    const onMocksAddress = vi.fn();
    const { deps } = makeDeps({ onMocksAddress });
    const handshake = createConnectionHandshake(deps);
    await handshake.start();
    await handshake.handle({
      type: SYNC_WELCOME_TYPE,
      accepted: false,
      reason: HANDSHAKE_REJECT_REASONS.AUTH_REQUIRED,
      protocolVersion: PROTOCOL_VERSION,
    });
    expect(onMocksAddress).not.toHaveBeenCalled();
  });

  it('fires onTellsActs with true when the WELCOME says the backend tells acts', async () => {
    const onTellsActs = vi.fn();
    const { deps } = makeDeps({ onTellsActs });
    const handshake = createConnectionHandshake(deps);
    await handshake.start();
    await handshake.handle({ ...welcomeAccept, tellsActs: true });
    expect(onTellsActs).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('fires onTellsActs with false when the WELCOME does not say so', async () => {
    const onTellsActs = vi.fn();
    const { deps } = makeDeps({ onTellsActs });
    const handshake = createConnectionHandshake(deps);
    await handshake.start();
    await handshake.handle(welcomeAccept);
    expect(onTellsActs).toHaveBeenCalledExactlyOnceWith(false);
  });

  it('a rejected WELCOME says nothing about acts', async () => {
    const onTellsActs = vi.fn();
    const { deps } = makeDeps({ onTellsActs });
    const handshake = createConnectionHandshake(deps);
    await handshake.start();
    await handshake.handle({
      type: SYNC_WELCOME_TYPE,
      accepted: false,
      reason: HANDSHAKE_REJECT_REASONS.AUTH_REQUIRED,
      protocolVersion: PROTOCOL_VERSION,
    });
    expect(onTellsActs).not.toHaveBeenCalled();
  });

  it.each([true, false])('fires onServesPublicCopies with %s when the WELCOME says so', async (said) => {
    const onServesPublicCopies = vi.fn();
    const { deps } = makeDeps({ onServesPublicCopies });
    const handshake = createConnectionHandshake(deps);
    await handshake.start();
    await handshake.handle({ ...welcomeAccept, servesPublicCopies: said });
    expect(onServesPublicCopies).toHaveBeenCalledExactlyOnceWith(said);
  });

  it('fires onServesPublicCopies with null when the WELCOME does not say', async () => {
    const onServesPublicCopies = vi.fn();
    const { deps } = makeDeps({ onServesPublicCopies });
    const handshake = createConnectionHandshake(deps);
    await handshake.start();
    await handshake.handle(welcomeAccept);
    expect(onServesPublicCopies).toHaveBeenCalledExactlyOnceWith(null);
  });

  it('a rejected WELCOME says nothing about public links', async () => {
    const onServesPublicCopies = vi.fn();
    const { deps } = makeDeps({ onServesPublicCopies });
    const handshake = createConnectionHandshake(deps);
    await handshake.start();
    await handshake.handle({
      type: SYNC_WELCOME_TYPE,
      accepted: false,
      reason: HANDSHAKE_REJECT_REASONS.AUTH_REQUIRED,
      protocolVersion: PROTOCOL_VERSION,
    });
    expect(onServesPublicCopies).not.toHaveBeenCalled();
  });

  it('times out when WELCOME never arrives', async () => {
    let fired: (() => void) | null = null;
    const setTimer = vi.fn((fn: () => void) => {
      fired = fn;
      return 1 as unknown;
    });
    const { deps } = makeDeps({ setTimer, clearTimer: vi.fn(), timeoutMs: 50 });
    const handshake = createConnectionHandshake(deps);
    await handshake.start();
    fired!();
    expect(handshake.state()).toBe('timed-out');
  });

  it('reset() returns to idle so the next socket re-runs start()', async () => {
    const { deps, send } = makeDeps();
    const handshake = createConnectionHandshake(deps);
    await handshake.start();
    handshake.reset();
    expect(handshake.state()).toBe('idle');
    send.mockClear();
    await handshake.start();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('handles() claims WELCOME + HELLO only', () => {
    const { deps } = makeDeps();
    const handshake = createConnectionHandshake(deps);
    expect(handshake.handles({ type: SYNC_WELCOME_TYPE })).toBe(true);
    expect(handshake.handles({ type: SYNC_HELLO_TYPE })).toBe(true);
    expect(handshake.handles({ type: 'oh.sync.synced' })).toBe(false);
    expect(handshake.handles(null)).toBe(false);
  });
});
