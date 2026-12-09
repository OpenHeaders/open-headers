/**
 * Ports that reach the worker before the host that serves them listens.
 *
 * The port hosts start while the worker boots — after settings, identity
 * and the stores are read — but a page dials as soon as it loads, and the
 * dial that wakes a sleeping worker is by definition early. The browser
 * opens such a port as long as any listener exists, so with nothing here it
 * stays open, unanswered and undropped: the page never redials and is deaf
 * until it reloads.
 *
 * So a listener set at the worker's first instant keeps every port that
 * arrives while it boots, with what the port said. A host that starts
 * later is handed the ports it missed once the turn it started in is over
 * — as the browser would have delivered them — and hears, first, what each
 * had said.
 *
 * A host registers through {@link listenForPorts} instead of the runtime's
 * own event. One that listens from the worker's first instant misses
 * nothing and needs neither.
 */

import { logger } from '@utils/logger';
import { getBrowserAPI } from '@/types/browser';

type PortListener = (port: chrome.runtime.Port) => void;
type MessageListener = Parameters<chrome.runtime.Port['onMessage']['addListener']>[0];

interface KeptPort {
  readonly port: chrome.runtime.Port;
  /** What it said since it arrived, in order. */
  readonly said: unknown[];
  readonly note: MessageListener;
  /** The hosts that heard it arrive, or were handed it since. */
  readonly servedBy: Set<PortListener>;
  gone: boolean;
}

let keeping = false;
let handOverQueued = false;
const kept: KeptPort[] = [];
const hosts = new Set<PortListener>();

/**
 * The port as a late host is handed it: every message listener the host
 * adds is also told, by `replay`, what the port said before the host was
 * there. Everything else is the port's own.
 */
function handedOver(entry: KeptPort): { port: chrome.runtime.Port; replay: () => void } {
  const real = entry.port;
  const late: MessageListener[] = [];
  const onMessage = new Proxy(real.onMessage, {
    get(target, key) {
      if (key === 'addListener') {
        return (listener: MessageListener): void => {
          late.push(listener);
          target.addListener(listener);
        };
      }
      const member: unknown = Reflect.get(target, key);
      return typeof member === 'function' ? member.bind(target) : member;
    },
  });
  const port: chrome.runtime.Port = {
    name: real.name,
    sender: real.sender,
    postMessage: (message) => real.postMessage(message),
    disconnect: () => real.disconnect(),
    onDisconnect: real.onDisconnect,
    onMessage,
  };
  return {
    port,
    replay: () => {
      for (const message of entry.said) {
        for (const listener of late) listener(message, port);
      }
    },
  };
}

function handOver(): void {
  handOverQueued = false;
  for (const entry of kept) {
    if (entry.gone) continue;
    const missedBy = [...hosts].filter((host) => !entry.servedBy.has(host));
    if (missedBy.length === 0) continue;
    const { port, replay } = handedOver(entry);
    for (const host of missedBy) {
      entry.servedBy.add(host);
      try {
        host(port);
      } catch (error) {
        logger.warn('EarlyPorts', 'A host failed on a port it was handed:', port.name, error);
      }
    }
    replay();
  }
}

/**
 * Keep the ports that arrive from now until `until` settles. Called at the
 * worker's first instant, so the port that woke it is kept too.
 */
export function keepEarlyPorts(until: Promise<void>): void {
  const onConnect = getBrowserAPI().runtime?.onConnect;
  if (!onConnect?.addListener) return;
  keeping = true;

  const keep: PortListener = (port) => {
    const said: unknown[] = [];
    const note: MessageListener = (message) => {
      said.push(message);
    };
    const entry: KeptPort = { port, said, note, servedBy: new Set(hosts), gone: false };
    kept.push(entry);
    port.onMessage.addListener(note);
    port.onDisconnect.addListener(() => {
      entry.gone = true;
    });
  };
  onConnect.addListener(keep);

  const stop = (): void => {
    keeping = false;
    onConnect.removeListener(keep);
    for (const entry of kept) {
      if (!entry.gone) entry.port.onMessage.removeListener(entry.note);
    }
    kept.length = 0;
    hosts.clear();
  };
  void until.then(stop, stop);
}

/**
 * Listen for ports as a host: every port from now on, and — when the turn
 * this is called in is over — every port kept before it. Returns the way
 * to stop listening.
 */
export function listenForPorts(listener: PortListener): () => void {
  const onConnect = getBrowserAPI().runtime?.onConnect;
  if (!onConnect?.addListener) return () => {};
  onConnect.addListener(listener);
  if (keeping) {
    hosts.add(listener);
    if (!handOverQueued) {
      handOverQueued = true;
      queueMicrotask(handOver);
    }
  }
  return () => {
    hosts.delete(listener);
    onConnect.removeListener(listener);
  };
}

/** Test-only — forget every kept port and host. */
export function __resetEarlyPortsForTests(): void {
  keeping = false;
  handOverQueued = false;
  kept.length = 0;
  hosts.clear();
}
