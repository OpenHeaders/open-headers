/**
 * Lifecycle port host — chrome adapter for `RequestLifecycleHub`.
 *
 * Wires `chrome.runtime.onConnect` so panel / popup / future surfaces
 * can open `oh-lifecycle:<tabId>` and receive `LifecycleWireMessage`
 * envelopes (a `ready` then the tab's lifecycle replay + live updates).
 * Acceptance also raises the panel-watching ref on `tab-telemetry` so
 * webrequest ingestion stays live while a panel is connected.
 */

import type { RequestLifecycleHub } from '@openheaders/oracle/request-lifecycle-hub';
import { logger } from '@utils/logger';
import { listenForPorts } from '../early-ports';
import {
  acceptLifecyclePort,
  type HoldHeaderOptIn,
  type LifecycleBodyFetcher,
  type LifecycleProvenance,
} from './accept-port';

export type { HoldHeaderOptIn, LifecycleBodyFetcher, LifecycleProvenance } from './accept-port';

export {
  createPersistentWatchSessionFloors,
  type PersistentWatchSessionFloors,
} from './watch-session-floors-storage';

export interface LifecyclePortHost {
  /** Detach the onConnect listener. Tests / SW shutdown only. */
  dispose(): void;
}

export interface LifecyclePortHostOptions {
  readonly hub: RequestLifecycleHub;
  /** Hydration gate for the watch-session floors; forwarded to each port. */
  readonly ready?: Promise<void>;
  /** Per-tab CDP-vs-heuristic provenance for the "CDP-enhanced" badge. */
  readonly provenance?: LifecycleProvenance;
  /** On-demand response-body fetch for the `request-body` pull message. */
  readonly bodyFetcher?: LifecycleBodyFetcher;
  /** Held by each port for as long as it is connected. */
  readonly holdHeaderOptIn?: HoldHeaderOptIn;
}

export function startLifecyclePortHost(options: LifecyclePortHostOptions): LifecyclePortHost {
  const { hub, ready, provenance, bodyFetcher, holdHeaderOptIn } = options;
  if (!chrome?.runtime?.onConnect?.addListener) {
    logger.info('LifecyclePortHost', 'runtime.onConnect unavailable — lifecycle ports disabled');
    return { dispose: () => {} };
  }
  const listener = (port: chrome.runtime.Port): void => {
    acceptLifecyclePort(hub, port, { ready, provenance, bodyFetcher, holdHeaderOptIn });
  };
  const stopListening = listenForPorts(listener);
  return {
    dispose: () => {
      try {
        stopListening();
      } catch {
        /* already gone — SW shutdown */
      }
    },
  };
}
