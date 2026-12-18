/**
 * Telemetry stream host — the extension side of the browser live-
 * telemetry plane (the observability plan Phase 1).
 *
 * Serves the desktop's watch of browser tabs over the backend WS wire,
 * mirroring what `lifecycle-port-host` does for a chrome runtime port:
 * a forwarded `subscribe` raises a tab-telemetry tracking ref (so
 * webRequest ingestion runs at all — subscription gating at the
 * source) and attaches a hub sink whose deliveries are tick-coalesced
 * into `oh.telemetry.lifecycle.batch` frames; the forwarded detach (or
 * the wire closing) detaches and releases the ref. The engine-owned
 * per-tab watch floors govern exactly as they do for the panel.
 *
 * A session also holds, from its subscribe to its teardown, the headers
 * the browser gives a listener only on request (`holdHeaderOptIn`): the
 * desktop's list and a connected agent read them from these rows.
 *
 * Privacy gate: telemetry frames are honored from SAME-DEVICE
 * (loopback) wires only. A remote daemon asking to watch live browsing
 * is claimed and dropped — streaming a user's browsing off-device is a
 * posture no current phase ratifies.
 *
 * Consent gate (`backend.allowDesktopWatch`, see `./consent`): with
 * consent off a subscribe answers with a typed refusal instead of a
 * session, the inventory reply reports `watchConsent: false`, and
 * Debug-mode control commands are ignored. A mid-watch flip to off
 * tears every live session down with the same refusal; a flip back on
 * re-announces host-ready so the relay re-joins its live watches.
 *
 * Frames are cut by size, never by what the tab did (see
 * `./frame-batcher`): the host closes the whole wire on a frame over
 * its limit, so a replay crosses as several frames and a row that
 * cannot fit one crosses without the part that is too large
 * (`fitLifecycleWireMessage`).
 */

import type {
  BrowserTabWire,
  TelemetryDebugControlMessage,
  TelemetryDebugState,
  TelemetryLifecycleConsumerMessage,
  TelemetryLifecycleDetachMessage,
  TelemetryTabsFavicons,
  TelemetryTabsFaviconsMessage,
  TelemetryTabsFaviconsResponsePayload,
} from '@openheaders/core/protocol';
import {
  TELEMETRY_DEBUG_CONTROL_TYPE,
  TELEMETRY_HOST_READY_TYPE,
  TELEMETRY_LIFECYCLE_BATCH_TYPE,
  TELEMETRY_LIFECYCLE_CONSUMER_TYPE,
  TELEMETRY_LIFECYCLE_DETACH_TYPE,
  TELEMETRY_TABS_FAVICONS_TYPE,
  TELEMETRY_TABS_LIST_TYPE,
} from '@openheaders/core/protocol';
import {
  fitLifecycleWireMessage,
  type LifecycleWireMessage,
  type RequestLifecycleUpdate,
} from '@openheaders/core/request-lifecycle';
import { type CdpScopeMode, cdpScopeModeSchema } from '@openheaders/core/types';
import type { AttachmentHandle, RequestLifecycleHub, Sink } from '@openheaders/oracle/request-lifecycle-hub';
import {
  type BackendWireHandle,
  backendMaxFrameBytes,
  listConnectedWires,
  registerInboundFrameHandler,
  sendSerializedToBackend,
  sendToBackend,
  subscribeOnWebSocketClose,
} from '@openheaders/oracle/sync/client/backend-connection-manager';
import { logger } from '@utils/logger';
import * as v from 'valibot';
import type { HoldHeaderOptIn, LifecycleBodyFetcher, LifecycleProvenance } from '../lifecycle-port-host';
import { startTracking, stopTracking } from '../modules/tab-telemetry';
import { desktopWatchAllowed, subscribeDesktopWatchConsent, watchRefusedFrame } from './consent';
import { createFrameBatcher, type FrameBatcher } from './frame-batcher';
import { faviconsFor } from './tab-favicons';
import { browserIdentity, DEBUG_UNAVAILABLE, faviconsAskedBy, queryBrowserTabs } from './tab-snapshot';
import { watchActivityDrop, watchActivityRaise, watchActivitySync } from './watch-activity';

const SCOPE = 'TelemetryStreamHost';

/** Tick cadence for batch flushes — the rAF-batch posture on the wire. */
export const TELEMETRY_FLUSH_INTERVAL_MS = 25;

/**
 * Debug-mode (CDP) seam for the desktop's per-tab fidelity affordance:
 * `getState` snapshots the attach reconciler's posture for the
 * inventory reply; `setPin` / `setEnabled` / `setScope` feed its inputs
 * on a relayed control command. Absent on hosts without CDP — the reply then reports
 * `available: false` and control frames are dropped.
 */
export interface TelemetryDebugSeam {
  getState(): TelemetryDebugState;
  setPin(tabId: number, pinned: boolean): void;
  setEnabled(enabled: boolean): void;
  /**
   * Choose the attach scope's breadth. Optional — a seam without it
   * ignores the command and still answers with its state.
   */
  setScope?(scope: CdpScopeMode): void;
  /**
   * Subscribe to effective-state changes (attach commits after the
   * banner handshake, pin/master-switch flips). The inventory watch
   * pushes a fresh snapshot on each change so the desktop's Debug
   * indicators converge without a re-read. Optional — a seam without it
   * still answers reads; the indicators then converge on the next
   * inventory event.
   */
  onChange?(listener: () => void): () => void;
}

export interface TelemetryStreamHostOptions {
  readonly hub: RequestLifecycleHub;
  /** Hydration gate for the watch-session floors, as for the port host. */
  readonly ready?: Promise<void>;
  /** Per-tab CDP-vs-heuristic provenance for the "CDP-enhanced" badge. */
  readonly provenance?: LifecycleProvenance;
  /** On-demand response-body fetch for the `request-body` pull. */
  readonly bodyFetcher?: LifecycleBodyFetcher;
  /** Debug-mode posture + controls; absent where the browser has no CDP. */
  readonly debug?: TelemetryDebugSeam;
  /** Held by each session for as long as it stands. */
  readonly holdHeaderOptIn?: HoldHeaderOptIn;
  /** Test seams — default to the real connection manager + chrome.tabs. */
  readonly send?: (backendId: string, frame: Record<string, unknown>) => boolean;
  /**
   * Where a batch frame goes, as the text it crosses the wire as. A host
   * given only `send` is handed each batch parsed back from that text.
   */
  readonly sendSerialized?: (backendId: string, frame: string) => boolean;
  /** The largest frame a backend accepts, in bytes. */
  readonly maxFrameBytes?: (backendId: string) => number;
  readonly registerInbound?: typeof registerInboundFrameHandler;
  readonly subscribeClose?: typeof subscribeOnWebSocketClose;
  readonly listWires?: typeof listConnectedWires;
  readonly queryTabs?: (favicons?: TelemetryTabsFavicons) => Promise<BrowserTabWire[]>;
  readonly flushIntervalMs?: number;
}

export interface TelemetryStreamHost {
  dispose(): void;
}

interface StreamSession {
  readonly backendId: string;
  readonly tabId: number;
  /** The relay-minted workbench-viewer id this stream is addressed to. */
  readonly consumerId: string;
  readonly trackingReason: string;
  handle: AttachmentHandle | null;
  readonly batcher: FrameBatcher<LifecycleWireMessage>;
  unsubscribeProvenance: (() => void) | null;
  releaseHeaderOptIn: (() => void) | null;
  closed: boolean;
}

/**
 * One independent session per `(wire, tab, consumer)` — each workbench
 * viewer gets its own replay stream, so a late-joining viewer's fresh
 * `ready` never rides a sibling's stream. The per-tab ingestion refs
 * refcount across consumers, so the no-viewer → silence law holds
 * unchanged.
 */
function sessionKey(backendId: string, tabId: number, consumerId: string): string {
  return `${backendId} ${tabId} ${consumerId}`;
}

export function startTelemetryStreamHost(options: TelemetryStreamHostOptions): TelemetryStreamHost {
  const { hub, ready, provenance, bodyFetcher, debug, holdHeaderOptIn } = options;
  const send = options.send ?? sendToBackend;
  const objectSeam = options.send;
  const sendSerialized =
    options.sendSerialized ??
    (objectSeam
      ? (backendId: string, frame: string) => objectSeam(backendId, JSON.parse(frame) as Record<string, unknown>)
      : sendSerializedToBackend);
  const maxFrameBytes = options.maxFrameBytes ?? backendMaxFrameBytes;
  const registerInbound = options.registerInbound ?? registerInboundFrameHandler;
  const subscribeClose = options.subscribeClose ?? subscribeOnWebSocketClose;
  const queryTabs = options.queryTabs ?? queryBrowserTabs;
  const flushIntervalMs = options.flushIntervalMs ?? TELEMETRY_FLUSH_INTERVAL_MS;

  const sessions = new Map<string, StreamSession>();
  let disposed = false;

  function enqueue(session: StreamSession, message: LifecycleWireMessage): void {
    if (!session.closed) session.batcher.enqueue(message);
  }

  function makeSink(session: StreamSession): Sink {
    return {
      deliverReady(tabId: number, watermarkMs: number, sessionToken: string | undefined): void {
        enqueue(session, {
          kind: 'ready',
          tabId,
          watermarkMs,
          ...(sessionToken !== undefined ? { sessionToken } : {}),
        });
      },
      deliverUpdate(update: RequestLifecycleUpdate): void {
        enqueue(session, { kind: 'lifecycle-update', update });
      },
      deliverTabCleared(tabId: number): void {
        enqueue(session, { kind: 'tab-cleared', tabId });
      },
      close(): void {
        // Hub-initiated detach; the daemon's next subscribe re-attaches.
      },
    };
  }

  function attach(session: StreamSession): void {
    session.handle?.detach();
    session.handle = hub.attach(session.tabId, makeSink(session));
    if (provenance) {
      enqueue(session, { kind: 'source', tabId: session.tabId, source: provenance.ownerOf(session.tabId) });
    }
  }

  function ensureSession(backendId: string, tabId: number, consumerId: string): StreamSession {
    const key = sessionKey(backendId, tabId, consumerId);
    let session = sessions.get(key);
    if (session) return session;
    const created: StreamSession = {
      backendId,
      tabId,
      consumerId,
      trackingReason: `desktop-watching:${tabId}:${backendId}:${consumerId}`,
      handle: null,
      batcher: createFrameBatcher<LifecycleWireMessage>({
        envelope: { type: TELEMETRY_LIFECYCLE_BATCH_TYPE, tabId, consumerId },
        flushIntervalMs,
        maxFrameBytes: () => maxFrameBytes(backendId),
        send: (frame) => sendSerialized(backendId, frame),
        fit: fitLifecycleWireMessage,
        onLeftOut: (message) => {
          const what = message.kind === 'lifecycle-update' ? message.update.kind : message.kind;
          logger.warn(SCOPE, `a ${what} message for tab ${tabId} cannot fit one frame — left out`);
        },
      }),
      unsubscribeProvenance: null,
      releaseHeaderOptIn: null,
      closed: false,
    };
    session = created;
    sessions.set(key, created);
    watchActivityRaise(`lc:${key}`);
    // The watch itself is what turns webRequest ingestion on for the
    // tab — the same ref-count plane the panel's port raises.
    startTracking(tabId, created.trackingReason);
    created.releaseHeaderOptIn = holdHeaderOptIn?.() ?? null;
    created.unsubscribeProvenance =
      provenance?.onOwnerChange((changedTabId, owner) => {
        if (changedTabId === created.tabId) enqueue(created, { kind: 'source', tabId: created.tabId, source: owner });
      }) ?? null;
    return created;
  }

  function teardown(session: StreamSession): void {
    if (session.closed) return;
    session.closed = true;
    const key = sessionKey(session.backendId, session.tabId, session.consumerId);
    sessions.delete(key);
    watchActivityDrop(`lc:${key}`);
    session.handle?.detach();
    session.handle = null;
    session.batcher.clear();
    session.unsubscribeProvenance?.();
    session.unsubscribeProvenance = null;
    stopTracking(session.tabId, session.trackingReason);
    session.releaseHeaderOptIn?.();
    session.releaseHeaderOptIn = null;
  }

  const whenReady = (run: () => void): void => {
    if (ready) {
      void ready.then(() => {
        if (!disposed) run();
      });
    } else {
      run();
    }
  };

  function handleConsumerFrame(frame: TelemetryLifecycleConsumerMessage, wire: BackendWireHandle): void {
    const { tabId, consumerId, message } = frame;
    if (typeof tabId !== 'number' || tabId < 0 || typeof consumerId !== 'string' || typeof message?.kind !== 'string')
      return;
    if (message.kind === 'subscribe') {
      if (!desktopWatchAllowed()) {
        // Typed refusal instead of a session — the desktop renders the
        // gate honestly rather than waiting on an empty stream.
        wire.send(watchRefusedFrame('lifecycle', tabId, consumerId));
        return;
      }
      const session = ensureSession(wire.backendId, tabId, consumerId);
      // Attach waits on the floors' hydration so a cold-SW re-subscribe
      // resolves the persisted session floor, exactly like the port host.
      whenReady(() => {
        if (!session.closed) attach(session);
      });
      return;
    }
    if (message.kind === 'clear-session') {
      whenReady(() => hub.resetSession(tabId));
      return;
    }
    if (message.kind === 'request-body') {
      void bodyFetcher?.requestBody(tabId, message.requestId, message.hopIndex);
    }
  }

  const unregisterInbound = registerInbound((frame, wire) => {
    if (!frame || typeof frame !== 'object') return false;
    const type = (frame as { type?: unknown }).type;
    if (type === TELEMETRY_LIFECYCLE_CONSUMER_TYPE) {
      // Same-device wires only — claimed and dropped otherwise.
      if (wire.isLoopback()) handleConsumerFrame(frame as TelemetryLifecycleConsumerMessage, wire);
      return true;
    }
    if (type === TELEMETRY_LIFECYCLE_DETACH_TYPE) {
      if (wire.isLoopback()) {
        const { tabId, consumerId } = frame as TelemetryLifecycleDetachMessage;
        if (typeof tabId === 'number' && typeof consumerId === 'string') {
          const session = sessions.get(sessionKey(wire.backendId, tabId, consumerId));
          if (session) teardown(session);
        }
      }
      return true;
    }
    if (type === TELEMETRY_TABS_LIST_TYPE) {
      if (wire.isLoopback()) {
        void queryTabs(faviconsAskedBy(frame)).then((tabs) => {
          wire.send({
            type: `${TELEMETRY_TABS_LIST_TYPE}:response`,
            payload: {
              tabs,
              browser: browserIdentity(),
              debug: debug?.getState() ?? DEBUG_UNAVAILABLE,
              watchConsent: desktopWatchAllowed(),
            },
          });
        });
      }
      return true;
    }
    if (type === TELEMETRY_TABS_FAVICONS_TYPE) {
      if (wire.isLoopback()) {
        const { callId, keys } = frame as Partial<TelemetryTabsFaviconsMessage>;
        if (typeof callId === 'string' && Array.isArray(keys)) {
          wire.send({
            type: `${TELEMETRY_TABS_FAVICONS_TYPE}:response`,
            callId,
            payload: { icons: faviconsFor(keys) } satisfies TelemetryTabsFaviconsResponsePayload,
          });
        }
      }
      return true;
    }
    if (type === TELEMETRY_DEBUG_CONTROL_TYPE) {
      if (wire.isLoopback()) {
        const { command } = frame as TelemetryDebugControlMessage;
        // Consent off ignores the command (arming CDP is watch-plane
        // reach) but still answers with the current snapshot so the
        // daemon's collection slot settles instead of timing out.
        if (debug && command && typeof command === 'object' && desktopWatchAllowed()) {
          if (command.kind === 'pin' && typeof command.tabId === 'number') {
            debug.setPin(command.tabId, command.pinned === true);
          } else if (command.kind === 'enable') {
            debug.setEnabled(command.enabled === true);
          } else if (command.kind === 'scope' && v.is(cdpScopeModeSchema, command.scope)) {
            debug.setScope?.(command.scope);
          }
        }
        // Reply even without a seam so the daemon's collection slot
        // settles instead of timing out; the attach a pin just triggered
        // may still be mid-handshake — the inventory read converges it.
        wire.send({
          type: `${TELEMETRY_DEBUG_CONTROL_TYPE}:response`,
          payload: { debug: debug?.getState() ?? DEBUG_UNAVAILABLE },
        });
      }
      return true;
    }
    return false;
  });

  // A closed wire ends every watch it carried — the daemon re-subscribes
  // live watches on the next connect, rebuilding sessions from scratch.
  const unsubscribeClose = subscribeClose((wire) => {
    for (const session of [...sessions.values()]) {
      if (session.backendId === wire.backendId) teardown(session);
    }
  });

  // Boot-race closer: a cold service worker HELLOs from eval-time sync
  // wiring BEFORE this host exists, so a subscribe the daemon relays at
  // the connect event can land unhandled. Announce on every wire that
  // is already up (same-device only — the whole plane is loopback-
  // gated) so the relay re-joins its live watches now that the
  // handlers are registered.
  const listWires = options.listWires ?? listConnectedWires;
  for (const wire of listWires()) {
    if (wire.isLoopback()) wire.send({ type: TELEMETRY_HOST_READY_TYPE });
  }

  // A fresh host publishes its (empty) activity count so a stale value
  // from a killed SW never leaves the popup indicator lit.
  watchActivitySync();

  // Live consent flips: off tears every session down with the typed
  // refusal (the desktop's view flips honest immediately); on
  // re-announces host-ready so the relay re-subscribes the live
  // watches it still holds viewer ports for.
  const unsubscribeConsent = subscribeDesktopWatchConsent((allowed) => {
    if (!allowed) {
      for (const session of [...sessions.values()]) {
        send(session.backendId, watchRefusedFrame('lifecycle', session.tabId, session.consumerId));
        teardown(session);
      }
      return;
    }
    for (const wire of listWires()) {
      if (wire.isLoopback()) wire.send({ type: TELEMETRY_HOST_READY_TYPE });
    }
  });

  return {
    dispose(): void {
      if (disposed) return;
      disposed = true;
      unregisterInbound();
      unsubscribeClose();
      unsubscribeConsent();
      for (const session of [...sessions.values()]) teardown(session);
    },
  };
}
