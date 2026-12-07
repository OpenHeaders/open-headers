/**
 * `devtools-port-presence` — "DevTools is open on this tab, as this
 * session": the DevTools ask of {@link CdpAttachController}, with its
 * identity.
 *
 * Reads the `devtools-har-source:<tabId>` port a DevTools page opens: the
 * `session` frame it posts first on every (re)connect names the DevTools
 * session (one token per DevTools-open), and the port's disconnect ends
 * it. A tab's live sessions are fanned whenever the set changes — empty
 * when DevTools closed, the tab closed, or the background was evicted.
 *
 * A port is nobody's ask until its `session` frame lands: an open port
 * with no token cannot be told from the session the user already said no
 * to, so it is never reported. Two ports of one session (a wake's
 * reconnect racing the old port's disconnect) are one session, and two
 * DevTools windows on a tab are two; the set changes only when a token
 * joins or leaves it, so an overlap never flaps the attachment.
 *
 * The chrome plumbing lives here so the controller stays effect-only over
 * its injected inputs. Inert when `chrome.runtime.onConnect` is absent.
 */

import { type HarSourceMessage, parseHarSourcePortName } from '@openheaders/core/types';
import { logger } from '@utils/logger';
import { getBrowserAPI } from '@/types/browser';
import { listenForPorts } from '../early-ports';
import { isExtensionOriginPort } from '../port-origin-gate';

export interface DevtoolsPortPresence {
  /** Detach the onConnect listener. Tests / SW shutdown only. */
  dispose(): void;
}

export interface DevtoolsPortPresenceOptions {
  /** The tab's live DevTools sessions changed (`[]` = none left). */
  onSessions(tabId: number, sessions: readonly string[]): void;
}

export function startDevtoolsPortPresence(options: DevtoolsPortPresenceOptions): DevtoolsPortPresence {
  const onConnect = getBrowserAPI().runtime?.onConnect;
  if (!onConnect?.addListener) {
    logger.info('DevtoolsPortPresence', 'runtime.onConnect unavailable — CDP port presence disabled');
    return { dispose: () => {} };
  }

  // Per tab: how many live ports carry each session token.
  const portsBySession = new Map<number, Map<string, number>>();

  const fan = (tabId: number): void => {
    options.onSessions(tabId, [...(portsBySession.get(tabId)?.keys() ?? [])]);
  };

  const listener = (port: chrome.runtime.Port): void => {
    const tabId = parseHarSourcePortName(port.name);
    if (tabId === null) return;
    if (!isExtensionOriginPort(port, 'DevtoolsPortPresence')) return;

    let session: string | null = null;
    port.onMessage.addListener((msg: HarSourceMessage) => {
      if (session !== null || msg?.type !== 'session' || typeof msg.token !== 'string') return;
      session = msg.token;
      const sessions = portsBySession.get(tabId) ?? new Map<string, number>();
      portsBySession.set(tabId, sessions);
      const ports = sessions.get(session) ?? 0;
      sessions.set(session, ports + 1);
      if (ports === 0) fan(tabId);
    });
    port.onDisconnect.addListener(() => {
      if (session === null) return;
      const sessions = portsBySession.get(tabId);
      const ports = sessions?.get(session) ?? 0;
      if (!sessions || ports === 0) return;
      if (ports > 1) {
        sessions.set(session, ports - 1);
        return;
      }
      sessions.delete(session);
      if (sessions.size === 0) portsBySession.delete(tabId);
      fan(tabId);
    });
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
