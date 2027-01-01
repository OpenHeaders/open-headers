/**
 * Browser live-telemetry relay — the daemon bridge between workbench
 * qualified lifecycle lifelines and the owning extension peer. Asserts:
 *   - qualified port names are claimed, local/synthetic shapes refused
 *   - consumer messages forward to the OWNING peer only
 *   - batches route by the sender's registry nodeId, point-to-point to
 *     the one consumer they address
 *   - each port's disconnect sends a consumer-scoped detach frame
 *   - a peer reconnect re-sends subscribe for live watches
 *   - listTabs correlates per-peer replies and drops silent peers
 *   - debugControl targets the named peer, resolves its snapshot, and
 *     nulls out on unknown peers / the reply timeout
 */

import { type IncomingLifelinePort, setLifelineServer } from '@openheaders/core/awareness';
import { setHostLogger } from '@openheaders/core/logger';
import {
  TELEMETRY_CONSOLE_BATCH_TYPE,
  TELEMETRY_CONSOLE_CONSUMER_TYPE,
  TELEMETRY_CONSOLE_DETACH_TYPE,
  TELEMETRY_DEBUG_CONTROL_TYPE,
  TELEMETRY_HOST_READY_TYPE,
  TELEMETRY_LIFECYCLE_BATCH_TYPE,
  TELEMETRY_LIFECYCLE_CONSUMER_TYPE,
  TELEMETRY_LIFECYCLE_DETACH_TYPE,
  TELEMETRY_STORAGE_CALL_TYPE,
  TELEMETRY_STORAGE_CONSUMER_TYPE,
  TELEMETRY_STORAGE_DETACH_TYPE,
  TELEMETRY_STORAGE_INVALIDATION_TYPE,
  TELEMETRY_TABS_DETACH_TYPE,
  TELEMETRY_TABS_LIST_TYPE,
  TELEMETRY_TABS_PORT_NAME,
  TELEMETRY_TABS_PUSH_TYPE,
  TELEMETRY_TABS_SUBSCRIBE_TYPE,
  TELEMETRY_WATCH_REFUSED_TYPE,
} from '@openheaders/core/protocol';
import type { LifecycleConsumerMessage } from '@openheaders/core/request-lifecycle';
import { logger as consoleLogger } from '@openheaders/core/utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createBrowserLiveRelay,
  DEBUG_CONTROL_TIMEOUT_MS,
  STORAGE_CALL_TIMEOUT_MS,
  TABS_LIST_TIMEOUT_MS,
} from '../../../src/daemon/telemetry/browser-live-relay';
import type { OracleWsServer, PeerChangeListener, PeerSummary } from '../../../src/host-runtime/ws-server';

interface FakePort extends IncomingLifelinePort {
  posted: unknown[];
  send(msg: LifecycleConsumerMessage): void;
  disconnect(): void;
}

function fakePort(name: string): FakePort {
  const posted: unknown[] = [];
  const messageHandlers: Array<(m: unknown) => void> = [];
  const disconnectHandlers: Array<(info: { errorMessage?: string }) => void> = [];
  return {
    name,
    posted,
    postMessage: (m) => posted.push(m),
    onMessage: (h) => messageHandlers.push(h as (m: unknown) => void),
    onDisconnect: (h) => disconnectHandlers.push(h),
    send: (msg) => {
      for (const h of messageHandlers) h(msg);
    },
    disconnect: () => {
      for (const h of disconnectHandlers) h({});
    },
  };
}

function peerSummary(nodeId: string, peerId = `peer-${nodeId}`, installId: string | null = null): PeerSummary {
  return {
    peerId,
    role: 'extension',
    agent: '@openheaders/extension@1.0.0',
    workspaceId: 'default',
    nodeId,
    installId,
    tokenId: null,
    userId: null,
    isLoopback: true,
  };
}

interface SentFrame {
  frame: Record<string, unknown>;
  to: string[];
}

function fakeServer(peers: PeerSummary[]): {
  server: OracleWsServer;
  frames: SentFrame[];
  emitPeerConnect: (peer: PeerSummary) => void;
  emitPeerDisconnect: (peer: PeerSummary) => void;
} {
  const frames: SentFrame[] = [];
  const listeners = new Set<PeerChangeListener>();
  const server: OracleWsServer = {
    broadcast: () => undefined,
    broadcastFrame(frame, opts) {
      const to = peers
        .filter((p) => !opts?.loopbackOnly || p.isLoopback)
        .filter((p) => (opts?.filterPeer ? opts.filterPeer(p) : true))
        .map((p) => p.peerId);
      frames.push({ frame, to });
    },
    connectedCount: () => peers.length,
    connectedTokenIds: () => new Set<string>(),
    closePeersByTokenId: () => 0,
    listConnectedPeers: () => peers,
    subscribePeerChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    close: async () => undefined,
  };
  return {
    server,
    frames,
    emitPeerConnect: (peer) => {
      for (const listener of listeners) listener({ kind: 'connect', peer });
    },
    emitPeerDisconnect: (peer) => {
      for (const listener of listeners) listener({ kind: 'disconnect', peer });
    },
  };
}

/** Install a lifeline-server fake and hand back the connect trigger. */
function installFakeLifeline(): (port: IncomingLifelinePort) => void {
  const handlers = new Set<(port: IncomingLifelinePort) => void>();
  setLifelineServer({
    onConnect(handler) {
      handlers.add(handler);
      return () => handlers.delete(handler);
    },
  });
  return (port) => {
    for (const handler of handlers) handler(port);
  };
}

beforeEach(() => {
  setHostLogger(consoleLogger);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('createBrowserLiveRelay', () => {
  it('forwards consumer messages to the owning peer and routes batches back by registry nodeId', () => {
    const connect = installFakeLifeline();
    const relay = createBrowserLiveRelay();
    const { server, frames } = fakeServer([peerSummary('node-a'), peerSummary('node-b')]);
    relay.setWsServer(server);
    relay.installLifeline();

    const port = fakePort('oh-lifecycle:7@node-a');
    connect(port);
    port.send({ kind: 'subscribe' });

    const consumerFrames = frames.filter((f) => f.frame.type === TELEMETRY_LIFECYCLE_CONSUMER_TYPE);
    expect(consumerFrames).toHaveLength(1);
    expect(consumerFrames[0].frame.tabId).toBe(7);
    // The relay mints the consumer id the whole stream is scoped by.
    expect(consumerFrames[0].frame.consumerId).toBe('c1');
    expect(consumerFrames[0].to).toEqual(['peer-node-a']);

    // Batch from the owning peer reaches the port; the same tab id from
    // ANOTHER peer does not (partition identity is peer-qualified).
    relay.peerPush.handle(
      {
        type: TELEMETRY_LIFECYCLE_BATCH_TYPE,
        tabId: 7,
        consumerId: 'c1',
        messages: [{ kind: 'tab-cleared', tabId: 7 }],
      },
      peerSummary('node-a'),
    );
    relay.peerPush.handle(
      {
        type: TELEMETRY_LIFECYCLE_BATCH_TYPE,
        tabId: 7,
        consumerId: 'c1',
        messages: [{ kind: 'tab-cleared', tabId: 7 }],
      },
      peerSummary('node-b'),
    );
    expect(port.posted).toHaveLength(1);

    relay.dispose();
  });

  it('routes lifecycle watch refusals to the viewer port; other planes only log', () => {
    const connect = installFakeLifeline();
    const relay = createBrowserLiveRelay();
    const { server } = fakeServer([peerSummary('node-a')]);
    relay.setWsServer(server);
    relay.installLifeline();

    const port = fakePort('oh-lifecycle:7@node-a');
    connect(port);
    port.send({ kind: 'subscribe' });

    relay.peerPush.handle(
      { type: TELEMETRY_WATCH_REFUSED_TYPE, plane: 'lifecycle', tabId: 7, consumerId: 'c1', reason: 'consent-off' },
      peerSummary('node-a'),
    );
    expect(port.posted).toEqual([{ kind: 'watch-refused', tabId: 7, reason: 'consent-off' }]);

    // Console/storage refusals carry no port vocabulary of their own —
    // the lifecycle envelope already marks the whole tab refused.
    relay.peerPush.handle(
      { type: TELEMETRY_WATCH_REFUSED_TYPE, plane: 'console', tabId: 7, consumerId: 'c1', reason: 'consent-off' },
      peerSummary('node-a'),
    );
    expect(port.posted).toHaveLength(1);

    // A refusal from a DIFFERENT peer never crosses partitions.
    relay.peerPush.handle(
      { type: TELEMETRY_WATCH_REFUSED_TYPE, plane: 'lifecycle', tabId: 7, consumerId: 'c1', reason: 'consent-off' },
      peerSummary('node-b'),
    );
    expect(port.posted).toHaveLength(1);

    relay.dispose();
  });

  it('routes batches point-to-point by consumer id', () => {
    const connect = installFakeLifeline();
    const relay = createBrowserLiveRelay();
    const { server } = fakeServer([peerSummary('node-a')]);
    relay.setWsServer(server);
    relay.installLifeline();

    const first = fakePort('oh-lifecycle:7@node-a');
    const second = fakePort('oh-lifecycle:7@node-a');
    connect(first);
    connect(second);

    // Each viewer rides its own extension-side session — a batch lands
    // ONLY on the consumer it addresses (a late joiner's replay can't
    // reset a sibling's mirror).
    relay.peerPush.handle(
      {
        type: TELEMETRY_LIFECYCLE_BATCH_TYPE,
        tabId: 7,
        consumerId: 'c2',
        messages: [{ kind: 'tab-cleared', tabId: 7 }],
      },
      peerSummary('node-a'),
    );
    expect(first.posted).toHaveLength(0);
    expect(second.posted).toHaveLength(1);
    relay.dispose();
  });

  it('refuses local and synthetic port shapes', () => {
    const connect = installFakeLifeline();
    const relay = createBrowserLiveRelay();
    const { server, frames } = fakeServer([peerSummary('node-a')]);
    relay.setWsServer(server);
    relay.installLifeline();

    for (const name of ['oh-lifecycle:7', 'oh-lifecycle:-59210', 'oh-lifecycle:-1@node-a', 'oh-page:7@node-a']) {
      const port = fakePort(name);
      connect(port);
      port.send({ kind: 'subscribe' });
    }
    expect(frames.filter((f) => f.frame.type === TELEMETRY_LIFECYCLE_CONSUMER_TYPE)).toHaveLength(0);
    relay.dispose();
  });

  it('sends a consumer-scoped detach per leaving port and re-subscribes survivors on peer reconnect', () => {
    const connect = installFakeLifeline();
    const relay = createBrowserLiveRelay();
    const { server, frames, emitPeerConnect } = fakeServer([peerSummary('node-a')]);
    relay.setWsServer(server);
    relay.installLifeline();

    const first = fakePort('oh-lifecycle:7@node-a');
    const second = fakePort('oh-lifecycle:7@node-a');
    connect(first);
    connect(second);
    first.send({ kind: 'subscribe' });
    second.send({ kind: 'subscribe' });

    // A leaving viewer ends ITS stream session only — the extension's
    // per-tab ingestion refs refcount across consumers.
    first.disconnect();
    let detaches = frames.filter((f) => f.frame.type === TELEMETRY_LIFECYCLE_DETACH_TYPE);
    expect(detaches).toHaveLength(1);
    expect(detaches[0].frame.consumerId).toBe('c1');

    // A peer reconnect while a watch is live re-sends the subscribe for
    // each SURVIVING consumer so the extension re-attaches and replays.
    const before = frames.filter((f) => f.frame.type === TELEMETRY_LIFECYCLE_CONSUMER_TYPE).length;
    emitPeerConnect(peerSummary('node-a'));
    const rejoins = frames.filter((f) => f.frame.type === TELEMETRY_LIFECYCLE_CONSUMER_TYPE).slice(before);
    expect(rejoins).toHaveLength(1);
    expect(rejoins[0].frame.consumerId).toBe('c2');

    second.disconnect();
    detaches = frames.filter((f) => f.frame.type === TELEMETRY_LIFECYCLE_DETACH_TYPE);
    expect(detaches).toHaveLength(2);
    expect(detaches[1].frame.tabId).toBe(7);
    expect(detaches[1].frame.consumerId).toBe('c2');

    // Batches after the watch ended are dropped.
    relay.peerPush.handle(
      {
        type: TELEMETRY_LIFECYCLE_BATCH_TYPE,
        tabId: 7,
        consumerId: 'c2',
        messages: [{ kind: 'tab-cleared', tabId: 7 }],
      },
      peerSummary('node-a'),
    );
    expect(first.posted).toHaveLength(0);
    expect(second.posted).toHaveLength(0);
    relay.dispose();
  });

  it('keys watches on installId so a reconnect with a changed nodeId still re-subscribes', () => {
    const connect = installFakeLifeline();
    const relay = createBrowserLiveRelay();
    // The peer sends a stable installId; its nodeId is the ACTIVE
    // workspace's writer identity and changes after a join → adopt.
    const { server, frames, emitPeerConnect } = fakeServer([peerSummary('node-home', 'peer-1', 'install-a')]);
    relay.setWsServer(server);
    relay.installLifeline();

    // The workbench opens the lifeline against the inventory's stable
    // qualifier (the installId).
    const port = fakePort('oh-lifecycle:7@install-a');
    connect(port);
    port.send({ kind: 'subscribe' });
    expect(frames.filter((f) => f.frame.type === TELEMETRY_LIFECYCLE_CONSUMER_TYPE)).toHaveLength(1);

    // Reconnect under a DIFFERENT nodeId, same install: the watch must
    // re-subscribe (the wire-flap orphan bug) and batches still route.
    const before = frames.filter((f) => f.frame.type === TELEMETRY_LIFECYCLE_CONSUMER_TYPE).length;
    emitPeerConnect(peerSummary('node-adopted', 'peer-2', 'install-a'));
    expect(frames.filter((f) => f.frame.type === TELEMETRY_LIFECYCLE_CONSUMER_TYPE).length).toBe(before + 1);

    relay.peerPush.handle(
      {
        type: TELEMETRY_LIFECYCLE_BATCH_TYPE,
        tabId: 7,
        consumerId: 'c1',
        messages: [{ kind: 'tab-cleared', tabId: 7 }],
      },
      peerSummary('node-adopted', 'peer-2', 'install-a'),
    );
    expect(port.posted).toHaveLength(1);
    relay.dispose();
  });

  it('re-subscribes live watches on the telemetry-host-ready announce', () => {
    const connect = installFakeLifeline();
    const relay = createBrowserLiveRelay();
    const { server, frames } = fakeServer([peerSummary('node-a')]);
    relay.setWsServer(server);
    relay.installLifeline();

    const port = fakePort('oh-lifecycle:7@node-a');
    connect(port);
    port.send({ kind: 'subscribe' });
    const before = frames.filter((f) => f.frame.type === TELEMETRY_LIFECYCLE_CONSUMER_TYPE).length;

    // A cold SW registers its telemetry handlers AFTER the wire's
    // HELLO — the ready announce re-joins the watches it missed.
    relay.peerPush.handle({ type: TELEMETRY_HOST_READY_TYPE }, peerSummary('node-a'));
    expect(frames.filter((f) => f.frame.type === TELEMETRY_LIFECYCLE_CONSUMER_TYPE).length).toBe(before + 1);
    relay.dispose();
  });

  it('listTabs correlates per-peer replies and drops silent peers on the timeout', async () => {
    vi.useFakeTimers();
    const relay = createBrowserLiveRelay();
    const { server, frames } = fakeServer([peerSummary('node-a'), peerSummary('node-b')]);
    relay.setWsServer(server);

    const pending = relay.listTabs();
    const requests = frames.filter((f) => f.frame.type === TELEMETRY_TABS_LIST_TYPE);
    expect(requests).toHaveLength(2);

    relay.peerPush.handle(
      {
        type: `${TELEMETRY_TABS_LIST_TYPE}:response`,
        payload: {
          tabs: [{ tabId: 7, windowId: 1, title: 'Docs', url: 'https://openheaders.io/docs', active: true }],
          browser: { name: 'Chrome', platform: 'macOS' },
          debug: { available: true, enabled: false, attachedTabs: [], pinnedTabs: [7] },
        },
      },
      peerSummary('node-a'),
    );
    await vi.advanceTimersByTimeAsync(TABS_LIST_TIMEOUT_MS + 10);

    const result = await pending;
    expect(result.peers).toHaveLength(1);
    expect(result.peers[0].nodeId).toBe('node-a');
    expect(result.peers[0].tabs[0].url).toBe('https://openheaders.io/docs');
    expect(result.peers[0].browser).toEqual({ name: 'Chrome', platform: 'macOS' });
    // The Debug-mode posture rides the same reply, per peer.
    expect(result.peers[0].debug).toEqual({ available: true, enabled: false, attachedTabs: [], pinnedTabs: [7] });
    // No consent field on the wire means consenting (older peers).
    expect(result.peers[0].watchConsent).toBe(true);
    relay.dispose();
  });

  it('listTabs carries a peer-reported consent refusal through to the inventory', async () => {
    vi.useFakeTimers();
    const relay = createBrowserLiveRelay();
    const { server } = fakeServer([peerSummary('node-a')]);
    relay.setWsServer(server);

    const pending = relay.listTabs();
    relay.peerPush.handle(
      {
        type: `${TELEMETRY_TABS_LIST_TYPE}:response`,
        payload: {
          tabs: [],
          browser: { name: 'Chrome', platform: 'macOS' },
          debug: { available: false, enabled: false, attachedTabs: [], pinnedTabs: [] },
          watchConsent: false,
        },
      },
      peerSummary('node-a'),
    );
    await vi.advanceTimersByTimeAsync(TABS_LIST_TIMEOUT_MS + 10);
    const result = await pending;
    expect(result.peers[0].watchConsent).toBe(false);
    relay.dispose();
  });

  it('storageCall settles ok:false on a consent-refused reply instead of timing out', async () => {
    const relay = createBrowserLiveRelay();
    const { server, frames } = fakeServer([peerSummary('node-a')]);
    relay.setWsServer(server);

    const pending = relay.storageCall('node-a', 'getDomStorageEntries', { tabId: 7 });
    const call = frames.find((f) => f.frame.type === TELEMETRY_STORAGE_CALL_TYPE);
    expect(call).toBeDefined();
    relay.peerPush.handle(
      {
        type: `${TELEMETRY_STORAGE_CALL_TYPE}:response`,
        callId: call?.frame.callId as string,
        payload: null,
        refused: 'consent-off',
      },
      peerSummary('node-a'),
    );
    await expect(pending).resolves.toEqual({ ok: false, payload: null });
    relay.dispose();
  });

  it('debugControl targets the named peer and resolves its post-command snapshot', async () => {
    const relay = createBrowserLiveRelay();
    const { server, frames } = fakeServer([peerSummary('node-a'), peerSummary('node-b')]);
    relay.setWsServer(server);

    const pending = relay.debugControl('node-a', { kind: 'pin', tabId: 7, pinned: true });
    const requests = frames.filter((f) => f.frame.type === TELEMETRY_DEBUG_CONTROL_TYPE);
    expect(requests).toHaveLength(1);
    expect(requests[0].to).toEqual(['peer-node-a']);
    expect(requests[0].frame.command).toEqual({ kind: 'pin', tabId: 7, pinned: true });

    relay.peerPush.handle(
      {
        type: `${TELEMETRY_DEBUG_CONTROL_TYPE}:response`,
        payload: { debug: { available: true, enabled: true, attachedTabs: [], pinnedTabs: [7] } },
      },
      peerSummary('node-a'),
    );
    expect(await pending).toEqual({ available: true, enabled: true, attachedTabs: [], pinnedTabs: [7] });
    relay.dispose();
  });

  it('debugControl resolves null for an unknown peer and on the reply timeout', async () => {
    vi.useFakeTimers();
    const relay = createBrowserLiveRelay();
    const { server } = fakeServer([peerSummary('node-a')]);
    relay.setWsServer(server);

    expect(await relay.debugControl('node-gone', { kind: 'enable', enabled: true })).toBeNull();

    const pending = relay.debugControl('node-a', { kind: 'enable', enabled: true });
    await vi.advanceTimersByTimeAsync(DEBUG_CONTROL_TIMEOUT_MS + 10);
    expect(await pending).toBeNull();
    relay.dispose();
  });

  it('accepts storage ports, opens a per-consumer watch, and routes invalidations point-to-point', () => {
    const connect = installFakeLifeline();
    const relay = createBrowserLiveRelay();
    const { server, frames, emitPeerConnect } = fakeServer([peerSummary('node-a')]);
    relay.setWsServer(server);
    relay.installLifeline();

    const first = fakePort('oh-storage:7@node-a');
    const second = fakePort('oh-storage:7@node-a');
    connect(first);
    connect(second);

    const opens = frames.filter((f) => f.frame.type === TELEMETRY_STORAGE_CONSUMER_TYPE);
    expect(opens).toHaveLength(2);
    expect(opens[0].frame.tabId).toBe(7);
    expect(opens[0].to).toEqual(['peer-node-a']);
    const firstId = opens[0].frame.consumerId as string;
    const secondId = opens[1].frame.consumerId as string;

    // The note lands ONLY on the consumer it addresses, and only from
    // the owning peer (partition identity is peer-qualified).
    relay.peerPush.handle(
      { type: TELEMETRY_STORAGE_INVALIDATION_TYPE, tabId: 7, consumerId: secondId, kind: 'indexeddb' },
      peerSummary('node-a'),
    );
    relay.peerPush.handle(
      { type: TELEMETRY_STORAGE_INVALIDATION_TYPE, tabId: 7, consumerId: firstId, kind: 'indexeddb' },
      peerSummary('node-other'),
    );
    expect(first.posted).toHaveLength(0);
    expect(second.posted).toEqual([{ tabId: 7, kind: 'indexeddb' }]);

    // A leaving viewer ends ITS watch; a reconnect re-opens survivors.
    first.disconnect();
    const detaches = frames.filter((f) => f.frame.type === TELEMETRY_STORAGE_DETACH_TYPE);
    expect(detaches).toHaveLength(1);
    expect(detaches[0].frame.consumerId).toBe(firstId);
    const before = frames.filter((f) => f.frame.type === TELEMETRY_STORAGE_CONSUMER_TYPE).length;
    emitPeerConnect(peerSummary('node-a'));
    const rejoins = frames.filter((f) => f.frame.type === TELEMETRY_STORAGE_CONSUMER_TYPE).slice(before);
    expect(rejoins).toHaveLength(1);
    expect(rejoins[0].frame.consumerId).toBe(secondId);
    relay.dispose();
  });

  it('accepts console ports, opens a per-consumer watch, and routes batches point-to-point', () => {
    const connect = installFakeLifeline();
    const relay = createBrowserLiveRelay();
    const { server, frames, emitPeerConnect } = fakeServer([peerSummary('node-a')]);
    relay.setWsServer(server);
    relay.installLifeline();

    const first = fakePort('oh-console:7@node-a');
    const second = fakePort('oh-console:7@node-a');
    connect(first);
    connect(second);

    const opens = frames.filter((f) => f.frame.type === TELEMETRY_CONSOLE_CONSUMER_TYPE);
    expect(opens).toHaveLength(2);
    expect(opens[0].frame.tabId).toBe(7);
    expect(opens[0].to).toEqual(['peer-node-a']);
    const firstId = opens[0].frame.consumerId as string;
    const secondId = opens[1].frame.consumerId as string;

    // The batch lands ONLY on the consumer it addresses, and only from
    // the owning peer (partition identity is peer-qualified).
    relay.peerPush.handle(
      {
        type: TELEMETRY_CONSOLE_BATCH_TYPE,
        tabId: 7,
        consumerId: secondId,
        messages: [{ kind: 'ready', tabId: 7 }],
      },
      peerSummary('node-a'),
    );
    relay.peerPush.handle(
      {
        type: TELEMETRY_CONSOLE_BATCH_TYPE,
        tabId: 7,
        consumerId: firstId,
        messages: [{ kind: 'ready', tabId: 7 }],
      },
      peerSummary('node-other'),
    );
    expect(first.posted).toHaveLength(0);
    expect(second.posted).toEqual([{ kind: 'ready', tabId: 7 }]);

    // A leaving viewer ends ITS watch; a reconnect re-opens survivors.
    first.disconnect();
    const detaches = frames.filter((f) => f.frame.type === TELEMETRY_CONSOLE_DETACH_TYPE);
    expect(detaches).toHaveLength(1);
    expect(detaches[0].frame.consumerId).toBe(firstId);
    const before = frames.filter((f) => f.frame.type === TELEMETRY_CONSOLE_CONSUMER_TYPE).length;
    emitPeerConnect(peerSummary('node-a'));
    const rejoins = frames.filter((f) => f.frame.type === TELEMETRY_CONSOLE_CONSUMER_TYPE).slice(before);
    expect(rejoins).toHaveLength(1);
    expect(rejoins[0].frame.consumerId).toBe(secondId);
    relay.dispose();
  });

  it('storageCall correlates concurrent replies by callId, out of order', async () => {
    const relay = createBrowserLiveRelay();
    const { server, frames } = fakeServer([peerSummary('node-a')]);
    relay.setWsServer(server);

    const firstPending = relay.storageCall('node-a', 'getDomStorageEntries', { tabId: 7, frameId: 0, area: 'local' });
    const secondPending = relay.storageCall('node-a', 'getStorageQuota', { tabId: 7, frameId: 0 });
    const calls = frames.filter((f) => f.frame.type === TELEMETRY_STORAGE_CALL_TYPE);
    expect(calls).toHaveLength(2);
    expect(calls[0].to).toEqual(['peer-node-a']);
    const firstCallId = calls[0].frame.callId as string;
    const secondCallId = calls[1].frame.callId as string;
    expect(firstCallId).not.toBe(secondCallId);

    // Replies land LIFO — each must settle its own caller.
    relay.peerPush.handle(
      {
        type: `${TELEMETRY_STORAGE_CALL_TYPE}:response`,
        callId: secondCallId,
        payload: { quota: { usage: 1, quota: 2 } },
      },
      peerSummary('node-a'),
    );
    relay.peerPush.handle(
      {
        type: `${TELEMETRY_STORAGE_CALL_TYPE}:response`,
        callId: firstCallId,
        payload: { entries: [], truncated: false },
      },
      peerSummary('node-a'),
    );
    expect(await firstPending).toEqual({ ok: true, payload: { entries: [], truncated: false } });
    expect(await secondPending).toEqual({ ok: true, payload: { quota: { usage: 1, quota: 2 } } });
    relay.dispose();
  });

  it('opens the peer tab-inventory watches on the first oh-tabs port and detaches on the last disconnect', () => {
    const connect = installFakeLifeline();
    const relay = createBrowserLiveRelay();
    const { server, frames } = fakeServer([peerSummary('node-a'), peerSummary('node-b')]);
    relay.setWsServer(server);
    relay.installLifeline();

    const first = fakePort(TELEMETRY_TABS_PORT_NAME);
    connect(first);
    // Subscribe broadcasts to every (loopback) peer.
    expect(frames.filter((f) => f.frame.type === TELEMETRY_TABS_SUBSCRIBE_TYPE)).toHaveLength(1);

    // A second viewer re-broadcasts — each peer's snapshot-on-subscribe
    // push seeds the late joiner (idempotent upserts for the first).
    const second = fakePort(TELEMETRY_TABS_PORT_NAME);
    connect(second);
    expect(frames.filter((f) => f.frame.type === TELEMETRY_TABS_SUBSCRIBE_TYPE)).toHaveLength(2);

    // One viewer leaving keeps the peers subscribed; the LAST detaches.
    first.disconnect();
    expect(frames.filter((f) => f.frame.type === TELEMETRY_TABS_DETACH_TYPE)).toHaveLength(0);
    second.disconnect();
    expect(frames.filter((f) => f.frame.type === TELEMETRY_TABS_DETACH_TYPE)).toHaveLength(1);
    relay.dispose();
  });

  it('fans pushed inventory snapshots to every viewer keyed by the stable qualifier', () => {
    const connect = installFakeLifeline();
    const relay = createBrowserLiveRelay();
    // The peer's nodeId is workspace identity; installId is the stable
    // qualifier the inventory reports.
    const { server } = fakeServer([peerSummary('node-home', 'peer-1', 'install-a')]);
    relay.setWsServer(server);
    relay.installLifeline();

    const first = fakePort(TELEMETRY_TABS_PORT_NAME);
    const second = fakePort(TELEMETRY_TABS_PORT_NAME);
    connect(first);
    connect(second);

    relay.peerPush.handle(
      {
        type: TELEMETRY_TABS_PUSH_TYPE,
        payload: {
          tabs: [{ tabId: 7, windowId: 1, title: 'Docs', url: 'https://openheaders.io/docs', active: true }],
          browser: { name: 'Chrome', platform: 'macOS' },
          debug: { available: true, enabled: false, attachedTabs: [], pinnedTabs: [] },
        },
      },
      peerSummary('node-home', 'peer-1', 'install-a'),
    );
    for (const port of [first, second]) {
      // The opening roster, then the push.
      expect(port.posted).toHaveLength(2);
      const message = port.posted[1] as { kind: string; peer: { nodeId: string; watchConsent: boolean } };
      expect(message.kind).toBe('peer-tabs');
      expect(message.peer.nodeId).toBe('install-a');
      expect(message.peer.watchConsent).toBe(true);
    }

    // A malformed push (no tabs array) is dropped, never fanned.
    relay.peerPush.handle({ type: TELEMETRY_TABS_PUSH_TYPE, payload: {} }, peerSummary('node-home'));
    expect(first.posted).toHaveLength(2);
    relay.dispose();
  });

  it('opens every oh-tabs watch with the peers connected at that moment, by stable qualifier', () => {
    const connect = installFakeLifeline();
    const relay = createBrowserLiveRelay();
    const peers = [peerSummary('node-home', 'peer-1', 'install-a'), peerSummary('node-b')];
    const { server } = fakeServer(peers);
    relay.setWsServer(server);
    relay.installLifeline();

    const first = fakePort(TELEMETRY_TABS_PORT_NAME);
    connect(first);
    expect(first.posted).toEqual([{ kind: 'peers', nodeIds: ['install-a', 'node-b'] }]);

    // A viewer whose watch reopens after a peer left is told so by the
    // roster — that peer's `peer-gone` went to nobody.
    first.disconnect();
    peers.pop();
    const reopened = fakePort(TELEMETRY_TABS_PORT_NAME);
    connect(reopened);
    expect(reopened.posted).toEqual([{ kind: 'peers', nodeIds: ['install-a'] }]);
    relay.dispose();
  });

  it('opens an oh-tabs watch with an empty roster when no server is bound', () => {
    const connect = installFakeLifeline();
    const relay = createBrowserLiveRelay();
    relay.installLifeline();

    const port = fakePort(TELEMETRY_TABS_PORT_NAME);
    connect(port);

    expect(port.posted).toEqual([{ kind: 'peers', nodeIds: [] }]);
    relay.dispose();
  });

  it('fans peer-gone on a peer disconnect and re-subscribes the inventory on reconnect/host-ready', () => {
    const connect = installFakeLifeline();
    const relay = createBrowserLiveRelay();
    const { server, frames, emitPeerConnect, emitPeerDisconnect } = fakeServer([peerSummary('node-a')]);
    relay.setWsServer(server);
    relay.installLifeline();

    const port = fakePort(TELEMETRY_TABS_PORT_NAME);
    connect(port);
    const before = frames.filter((f) => f.frame.type === TELEMETRY_TABS_SUBSCRIBE_TYPE).length;

    emitPeerDisconnect(peerSummary('node-a'));
    expect(port.posted).toEqual([
      { kind: 'peers', nodeIds: ['node-a'] },
      { kind: 'peer-gone', nodeId: 'node-a' },
    ]);

    // Reconnect and the cold-SW ready announce both re-subscribe the
    // watched inventory — the peer's snapshot push re-adds it.
    emitPeerConnect(peerSummary('node-a'));
    relay.peerPush.handle({ type: TELEMETRY_HOST_READY_TYPE }, peerSummary('node-a'));
    const rejoins = frames.filter((f) => f.frame.type === TELEMETRY_TABS_SUBSCRIBE_TYPE).slice(before);
    expect(rejoins).toHaveLength(2);
    expect(rejoins[0].to).toEqual(['peer-node-a']);

    // With no viewers, pushes fan nowhere and reconnects stay silent.
    port.disconnect();
    const afterDetach = frames.filter((f) => f.frame.type === TELEMETRY_TABS_SUBSCRIBE_TYPE).length;
    emitPeerConnect(peerSummary('node-a'));
    expect(frames.filter((f) => f.frame.type === TELEMETRY_TABS_SUBSCRIBE_TYPE)).toHaveLength(afterDetach);
    relay.dispose();
  });

  it('storageCall settles ok:false for unknown peers, non-whitelisted methods, and the reply timeout', async () => {
    vi.useFakeTimers();
    const relay = createBrowserLiveRelay();
    const { server, frames } = fakeServer([peerSummary('node-a')]);
    relay.setWsServer(server);

    expect(await relay.storageCall('node-gone', 'getStorageQuota', { tabId: 7, frameId: 0 })).toEqual({
      ok: false,
      payload: null,
    });
    // The whitelist is enforced at the relay too — a console verb never
    // reaches the wire regardless of caller.
    expect(
      await relay.storageCall('node-a', 'consoleEval' as unknown as 'getStorageQuota', { tabId: 7, frameId: 0 }),
    ).toEqual({ ok: false, payload: null });
    expect(frames.filter((f) => f.frame.type === TELEMETRY_STORAGE_CALL_TYPE)).toHaveLength(0);

    const pending = relay.storageCall('node-a', 'getStorageQuota', { tabId: 7, frameId: 0 });
    await vi.advanceTimersByTimeAsync(STORAGE_CALL_TIMEOUT_MS + 10);
    expect(await pending).toEqual({ ok: false, payload: null });
    relay.dispose();
  });
});

/** The same peer, connected from another device. */
function offDevice(peer: PeerSummary): PeerSummary {
  return { ...peer, isLoopback: false };
}

describe('createBrowserLiveRelay — same-device wires only', () => {
  it('drops every push frame from a peer on another device, whatever key it names', () => {
    const connect = installFakeLifeline();
    const relay = createBrowserLiveRelay();
    const far = offDevice(peerSummary('node-a', 'peer-far'));
    const { server, frames } = fakeServer([peerSummary('node-a'), far]);
    relay.setWsServer(server);
    relay.installLifeline();

    const lifecycle = fakePort('oh-lifecycle:7@node-a');
    connect(lifecycle);
    lifecycle.send({ kind: 'subscribe' });
    const storage = fakePort('oh-storage:7@node-a');
    connect(storage);
    const consolePort = fakePort('oh-console:7@node-a');
    connect(consolePort);
    const tabs = fakePort(TELEMETRY_TABS_PORT_NAME);
    connect(tabs);
    const sent = frames.length;

    const pushes: Record<string, unknown>[] = [
      {
        type: TELEMETRY_LIFECYCLE_BATCH_TYPE,
        tabId: 7,
        consumerId: 'c1',
        messages: [{ kind: 'tab-cleared', tabId: 7 }],
      },
      { type: TELEMETRY_WATCH_REFUSED_TYPE, plane: 'lifecycle', tabId: 7, consumerId: 'c1', reason: 'consent-off' },
      { type: TELEMETRY_STORAGE_INVALIDATION_TYPE, tabId: 7, consumerId: 'c2', kind: 'indexeddb' },
      { type: TELEMETRY_CONSOLE_BATCH_TYPE, tabId: 7, consumerId: 'c3', messages: [{ kind: 'ready', tabId: 7 }] },
      { type: TELEMETRY_TABS_PUSH_TYPE, payload: { tabs: [], browser: { name: 'Chrome', platform: 'macOS' } } },
      { type: TELEMETRY_HOST_READY_TYPE },
    ];
    for (const push of pushes) relay.peerPush.handle(push, far);

    expect(lifecycle.posted).toEqual([]);
    expect(storage.posted).toEqual([]);
    expect(consolePort.posted).toEqual([]);
    expect(tabs.posted).toEqual([{ kind: 'peers', nodeIds: ['node-a'] }]);
    // The ready announce re-subscribed nothing.
    expect(frames).toHaveLength(sent);
    expect(frames.every((f) => !f.to.includes('peer-far'))).toBe(true);
    relay.dispose();
  });

  it('lists, asks and watches no peer on another device', async () => {
    const connect = installFakeLifeline();
    const relay = createBrowserLiveRelay();
    const { server, frames } = fakeServer([peerSummary('node-a'), offDevice(peerSummary('node-far'))]);
    relay.setWsServer(server);
    relay.installLifeline();

    const tabs = fakePort(TELEMETRY_TABS_PORT_NAME);
    connect(tabs);
    expect(tabs.posted).toEqual([{ kind: 'peers', nodeIds: ['node-a'] }]);

    const listed = relay.listTabs();
    const asks = frames.filter((f) => f.frame.type === TELEMETRY_TABS_LIST_TYPE);
    expect(asks).toHaveLength(1);
    expect(asks[0].to).toEqual(['peer-node-a']);

    expect(await relay.storageCall('node-far', 'getStorageQuota', { tabId: 7, frameId: 0 })).toEqual({
      ok: false,
      payload: null,
    });
    expect(await relay.debugControl('node-far', { kind: 'enable', enabled: true })).toBeNull();
    expect(await relay.favicons('node-far', ['k1'])).toEqual({});

    const watch = fakePort('oh-lifecycle:7@node-far');
    connect(watch);
    watch.send({ kind: 'subscribe' });

    expect(frames.every((f) => !f.to.includes('peer-node-far'))).toBe(true);
    relay.dispose();
    expect(await listed).toEqual({ peers: [] });
  });

  it('moves nothing when a peer on another device connects or closes under a watched key', () => {
    const connect = installFakeLifeline();
    const relay = createBrowserLiveRelay();
    const far = offDevice(peerSummary('node-a', 'peer-far'));
    const { server, frames, emitPeerConnect, emitPeerDisconnect } = fakeServer([peerSummary('node-a'), far]);
    relay.setWsServer(server);
    relay.installLifeline();

    const lifecycle = fakePort('oh-lifecycle:7@node-a');
    connect(lifecycle);
    lifecycle.send({ kind: 'subscribe' });
    const tabs = fakePort(TELEMETRY_TABS_PORT_NAME);
    connect(tabs);
    const sent = frames.length;

    emitPeerConnect(far);
    emitPeerDisconnect(far);

    expect(frames).toHaveLength(sent);
    expect(tabs.posted).toEqual([{ kind: 'peers', nodeIds: ['node-a'] }]);
    relay.dispose();
  });
});

describe('createBrowserLiveRelay — an answer settles only the ask sent to its socket', () => {
  it('leaves a storage call open for another socket’s answer, and settles it with the asked one’s', async () => {
    const relay = createBrowserLiveRelay();
    const { server, frames } = fakeServer([peerSummary('node-a'), peerSummary('node-b')]);
    relay.setWsServer(server);

    let settled = false;
    const pending = relay.storageCall('node-a', 'getStorageQuota', { tabId: 7, frameId: 0 }).then((result) => {
      settled = true;
      return result;
    });
    const callId = frames.find((f) => f.frame.type === TELEMETRY_STORAGE_CALL_TYPE)?.frame.callId as string;

    relay.peerPush.handle(
      { type: `${TELEMETRY_STORAGE_CALL_TYPE}:response`, callId, payload: { quota: { usage: 9, quota: 9 } } },
      peerSummary('node-b'),
    );
    await Promise.resolve();
    expect(settled).toBe(false);

    relay.peerPush.handle(
      { type: `${TELEMETRY_STORAGE_CALL_TYPE}:response`, callId, payload: { quota: { usage: 1, quota: 2 } } },
      peerSummary('node-a'),
    );
    expect(await pending).toEqual({ ok: true, payload: { quota: { usage: 1, quota: 2 } } });
    relay.dispose();
  });

  it('settles a debug command with the asked socket’s answer when two sockets name one key', async () => {
    const relay = createBrowserLiveRelay();
    const asked = peerSummary('node-home', 'peer-1', 'install-a');
    const other = peerSummary('node-other', 'peer-2', 'install-a');
    const { server, frames } = fakeServer([asked, other]);
    relay.setWsServer(server);

    const pending = relay.debugControl('install-a', { kind: 'enable', enabled: true });
    const commands = frames.filter((f) => f.frame.type === TELEMETRY_DEBUG_CONTROL_TYPE);
    expect(commands).toHaveLength(1);
    expect(commands[0].to).toEqual(['peer-1']);

    relay.peerPush.handle(
      {
        type: `${TELEMETRY_DEBUG_CONTROL_TYPE}:response`,
        payload: { debug: { available: true, enabled: false, attachedTabs: [], pinnedTabs: [99] } },
      },
      other,
    );
    relay.peerPush.handle(
      {
        type: `${TELEMETRY_DEBUG_CONTROL_TYPE}:response`,
        payload: { debug: { available: true, enabled: true, attachedTabs: [], pinnedTabs: [] } },
      },
      asked,
    );
    expect(await pending).toEqual({ available: true, enabled: true, attachedTabs: [], pinnedTabs: [] });
    relay.dispose();
  });

  it('files a tab list under the socket that answered when two sockets name one key', async () => {
    vi.useFakeTimers();
    const relay = createBrowserLiveRelay();
    const silent = peerSummary('node-home', 'peer-1', 'install-a');
    const answering: PeerSummary = {
      ...peerSummary('node-other', 'peer-2', 'install-a'),
      agent: '@openheaders/extension@2.0.0',
    };
    const { server } = fakeServer([silent, answering]);
    relay.setWsServer(server);

    const pending = relay.listTabs();
    relay.peerPush.handle(
      {
        type: `${TELEMETRY_TABS_LIST_TYPE}:response`,
        payload: { tabs: [], browser: { name: 'Chrome', platform: 'macOS' } },
      },
      answering,
    );
    await vi.advanceTimersByTimeAsync(TABS_LIST_TIMEOUT_MS + 10);

    const result = await pending;
    expect(result.peers.map((peer) => peer.agent)).toEqual(['@openheaders/extension@2.0.0']);
    relay.dispose();
  });
});
