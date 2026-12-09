/**
 * `early-ports` — a port that reaches the worker before its host listens
 * is kept, with what it said, and handed to the host once the turn the
 * host started in is over.
 */

import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { RequestLifecycleHub } from '@openheaders/oracle/request-lifecycle-hub';
import { RequestLifecycleStore } from '@openheaders/oracle/request-lifecycle-store';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { startDevtoolsPortPresence } from '@/background/correlator-host/devtools-port-presence';
import { __resetEarlyPortsForTests, keepEarlyPorts, listenForPorts } from '@/background/early-ports';
import { startLifecyclePortHost } from '@/background/lifecycle-port-host';

type Heard = (message: unknown) => void;

interface FakePort {
  name: string;
  sender: { url: string };
  messageListeners: Set<Heard>;
  disconnectListeners: Set<() => void>;
  onMessage: { addListener: (fn: Heard) => void; removeListener: (fn: Heard) => void };
  onDisconnect: { addListener: (fn: () => void) => void };
  postMessage: ReturnType<typeof vi.fn<(message: unknown) => void>>;
  disconnect: ReturnType<typeof vi.fn<() => void>>;
  /** The page says something. */
  say: (message: unknown) => void;
  /** The page goes away. */
  drop: () => void;
}

function fakePort(name: string): FakePort {
  const port: FakePort = {
    name,
    sender: { url: 'chrome-extension://test-id/panel.html' },
    messageListeners: new Set(),
    disconnectListeners: new Set(),
    onMessage: {
      addListener: (fn) => port.messageListeners.add(fn),
      removeListener: (fn) => port.messageListeners.delete(fn),
    },
    onDisconnect: { addListener: (fn) => port.disconnectListeners.add(fn) },
    postMessage: vi.fn<(message: unknown) => void>(),
    disconnect: vi.fn<() => void>(),
    say: (message) => {
      for (const fn of [...port.messageListeners]) fn(message);
    },
    drop: () => {
      for (const fn of [...port.disconnectListeners]) fn();
    },
  };
  return port;
}

type ConnectListener = (port: chrome.runtime.Port) => void;

let connectListeners: Set<ConnectListener>;
let settle: () => void;
let fail: (reason: Error) => void;
let until: Promise<void>;

/** The browser delivers a port: to every listener there at that moment. */
function arrive(port: FakePort): FakePort {
  for (const fn of [...connectListeners]) fn(port as unknown as chrome.runtime.Port);
  return port;
}

/** A host that records the ports it is given and everything each says. */
function recordingHost(): { listener: ConnectListener; ports: chrome.runtime.Port[]; heard: unknown[] } {
  const ports: chrome.runtime.Port[] = [];
  const heard: unknown[] = [];
  return {
    ports,
    heard,
    listener: (port) => {
      ports.push(port);
      port.onMessage.addListener((message: unknown) => {
        heard.push(message);
      });
    },
  };
}

const turnEnds = (): Promise<void> => Promise.resolve();

beforeEach(() => {
  __resetEarlyPortsForTests();
  connectListeners = new Set();
  const onConnect = chrome.runtime.onConnect as unknown as {
    addListener: ReturnType<typeof vi.fn>;
    removeListener: ReturnType<typeof vi.fn>;
  };
  onConnect.addListener = vi.fn((fn: ConnectListener) => {
    connectListeners.add(fn);
  });
  onConnect.removeListener = vi.fn((fn: ConnectListener) => {
    connectListeners.delete(fn);
  });
  until = new Promise<void>((resolve, reject) => {
    settle = resolve;
    fail = reject;
  });
});

describe('a port that arrived before its host', () => {
  it('is handed to the host when the turn the host started in is over, not inside it', async () => {
    keepEarlyPorts(until);
    arrive(fakePort('oh-lifecycle:5'));

    const host = recordingHost();
    listenForPorts(host.listener);
    expect(host.ports).toHaveLength(0);

    await turnEnds();
    expect(host.ports).toHaveLength(1);
    expect(host.ports[0].name).toBe('oh-lifecycle:5');
  });

  it('tells the host first what it said before, in order, then what it says after — each once', async () => {
    keepEarlyPorts(until);
    const port = arrive(fakePort('oh-lifecycle:5'));
    port.say({ kind: 'subscribe' });
    port.say({ kind: 'clear-session' });

    const host = recordingHost();
    listenForPorts(host.listener);
    await turnEnds();
    expect(host.heard).toEqual([{ kind: 'subscribe' }, { kind: 'clear-session' }]);

    port.say({ kind: 'request-body' });
    expect(host.heard).toEqual([{ kind: 'subscribe' }, { kind: 'clear-session' }, { kind: 'request-body' }]);
  });

  it('is heard whole by every host that missed it, message by message in the hosts’ order', async () => {
    keepEarlyPorts(until);
    const port = arrive(fakePort('devtools-har-source:5'));
    port.say('session');
    port.say('nav');

    const order: string[] = [];
    const hostNamed =
      (name: string): ConnectListener =>
      (handed) => {
        handed.onMessage.addListener((message: unknown) => {
          order.push(`${name}:${String(message)}`);
        });
      };
    listenForPorts(hostNamed('first'));
    listenForPorts(hostNamed('second'));
    await turnEnds();

    expect(order).toEqual(['first:session', 'second:session', 'first:nav', 'second:nav']);
  });

  it('is not handed again to a host that was listening when it arrived', async () => {
    keepEarlyPorts(until);
    const early = recordingHost();
    listenForPorts(early.listener);
    await turnEnds();

    const port = arrive(fakePort('oh-page:5'));
    port.say('first');
    const late = recordingHost();
    listenForPorts(late.listener);
    await turnEnds();

    expect(early.ports).toHaveLength(1);
    expect(early.heard).toEqual(['first']);
    expect(late.ports).toHaveLength(1);
    expect(late.heard).toEqual(['first']);
  });

  it('is handed to a host that starts in a later turn too, with all it said until then', async () => {
    keepEarlyPorts(until);
    const port = arrive(fakePort('oh-lifecycle:5'));
    port.say('one');
    const first = recordingHost();
    listenForPorts(first.listener);
    await turnEnds();

    port.say('two');
    const second = recordingHost();
    listenForPorts(second.listener);
    await turnEnds();
    port.say('three');

    expect(first.ports).toHaveLength(1);
    expect(first.heard).toEqual(['one', 'two', 'three']);
    expect(second.ports).toHaveLength(1);
    expect(second.heard).toEqual(['one', 'two', 'three']);
  });

  it('is never handed over once it dropped', async () => {
    keepEarlyPorts(until);
    const port = arrive(fakePort('oh-lifecycle:5'));
    port.say({ kind: 'subscribe' });
    port.drop();

    const host = recordingHost();
    listenForPorts(host.listener);
    await turnEnds();
    expect(host.ports).toHaveLength(0);
  });

  it('is not handed to a host that stopped listening before its turn was over', async () => {
    keepEarlyPorts(until);
    arrive(fakePort('oh-lifecycle:5'));

    const host = recordingHost();
    listenForPorts(host.listener)();
    await turnEnds();
    expect(host.ports).toHaveLength(0);
  });

  it('reaches the other hosts when one of them throws on it', async () => {
    keepEarlyPorts(until);
    const port = arrive(fakePort('oh-lifecycle:5'));
    port.say('kept');

    listenForPorts(() => {
      throw new Error('host failed');
    });
    const host = recordingHost();
    listenForPorts(host.listener);
    await turnEnds();

    expect(host.ports).toHaveLength(1);
    expect(host.heard).toEqual(['kept']);
  });
});

describe('the port a late host is handed', () => {
  it('is the page’s own port: its name, its sender, and what the host does to it', async () => {
    keepEarlyPorts(until);
    const port = arrive(fakePort('oh-lifecycle:5'));
    const host = recordingHost();
    listenForPorts(host.listener);
    await turnEnds();
    const handed = host.ports[0];

    expect(handed.name).toBe('oh-lifecycle:5');
    expect(handed.sender).toBe(port.sender);
    handed.postMessage({ kind: 'ready' });
    expect(port.postMessage).toHaveBeenCalledWith({ kind: 'ready' });
    handed.disconnect();
    expect(port.disconnect).toHaveBeenCalledTimes(1);
  });

  it('tells the host when the page goes away', async () => {
    keepEarlyPorts(until);
    const port = arrive(fakePort('oh-lifecycle:5'));
    const gone = vi.fn();
    listenForPorts((handed) => handed.onDisconnect.addListener(gone));
    await turnEnds();

    expect(gone).not.toHaveBeenCalled();
    port.drop();
    expect(gone).toHaveBeenCalledTimes(1);
  });

  it('says nothing twice to a listener the host adds later', async () => {
    keepEarlyPorts(until);
    const port = arrive(fakePort('oh-lifecycle:5'));
    port.say('before');
    const host = recordingHost();
    listenForPorts(host.listener);
    await turnEnds();

    const later: unknown[] = [];
    host.ports[0].onMessage.addListener((message: unknown) => {
      later.push(message);
    });
    port.say('after');
    expect(later).toEqual(['after']);
  });
});

describe('once the worker is ready', () => {
  it('keeps nothing more: a host that starts later hears only the ports that arrive from then on', async () => {
    keepEarlyPorts(until);
    settle();
    await turnEnds();

    const missed = arrive(fakePort('oh-lifecycle:5'));
    const host = recordingHost();
    listenForPorts(host.listener);
    await turnEnds();
    expect(host.ports).toHaveLength(0);
    expect(missed.messageListeners.size).toBe(0);

    const live = arrive(fakePort('oh-lifecycle:6'));
    expect(host.ports).toHaveLength(1);
    expect(host.ports[0]).toBe(live);
  });

  it('lets go of the ports it kept and stops listening itself', async () => {
    keepEarlyPorts(until);
    const port = arrive(fakePort('oh-lifecycle:5'));
    const host = recordingHost();
    listenForPorts(host.listener);
    await turnEnds();
    expect(port.messageListeners.size).toBe(2);

    settle();
    await turnEnds();
    expect(port.messageListeners.size).toBe(1);
    expect(connectListeners.size).toBe(1);
    port.say('live');
    expect(host.heard).toEqual(['live']);
  });

  it('stops the same way when the boot failed', async () => {
    keepEarlyPorts(until);
    fail(new Error('boot failed'));
    await turnEnds();
    await turnEnds();

    arrive(fakePort('oh-lifecycle:5'));
    const host = recordingHost();
    listenForPorts(host.listener);
    await turnEnds();
    expect(host.ports).toHaveLength(0);
  });
});

describe('with nothing kept', () => {
  it('a host listens on the runtime’s own event, and its return stops it', () => {
    const host = recordingHost();
    const stop = listenForPorts(host.listener);
    expect(connectListeners.has(host.listener)).toBe(true);

    const port = arrive(fakePort('oh-lifecycle:5'));
    expect(host.ports[0]).toBe(port);

    stop();
    expect(connectListeners.has(host.listener)).toBe(false);
  });
});

describe('the worker’s port hosts', () => {
  const SRC = resolve(__dirname, '../../../src');
  /** The two that listen on the runtime’s own event: the keeper, and a host there from the first instant. */
  const FROM_THE_FIRST_INSTANT = ['background/early-ports.ts', 'background/update-deferral.ts'];

  function sourceFiles(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) return sourceFiles(full);
      return entry.name.endsWith('.ts') ? [full] : [];
    });
  }

  it('all listen through early-ports, but the one that is there from the first instant', () => {
    const direct = [...sourceFiles(join(SRC, 'background')), ...sourceFiles(join(SRC, 'host'))]
      .filter((file) => /\bonConnect\??\.addListener\(/.test(readFileSync(file, 'utf8')))
      .map((file) => relative(SRC, file));
    expect(direct.sort()).toEqual(FROM_THE_FIRST_INSTANT);
  });

  it('the list host answers a subscribe that was sent before it started', async () => {
    keepEarlyPorts(until);
    const port = arrive(fakePort('oh-lifecycle:5'));
    port.say({ kind: 'subscribe' });

    startLifecyclePortHost({ hub: new RequestLifecycleHub({ store: new RequestLifecycleStore() }) });
    await turnEnds();

    expect(port.postMessage).toHaveBeenCalledWith(expect.objectContaining({ kind: 'ready', tabId: 5 }));
  });

  it('a DevTools session named before its host started is heard', async () => {
    keepEarlyPorts(until);
    const port = arrive(fakePort('devtools-har-source:5'));
    port.say({ type: 'session', token: 'first', openedAtWallMs: 1000 });

    const onSessions = vi.fn<(tabId: number, sessions: readonly string[]) => void>();
    startDevtoolsPortPresence({ onSessions });
    await turnEnds();

    expect(onSessions).toHaveBeenCalledWith(5, ['first']);
  });
});
