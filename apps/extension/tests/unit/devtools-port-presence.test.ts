/**
 * `devtools-port-presence` — "DevTools is open on this tab, as this
 * session". Reads the `session` frame of the `devtools-har-source:<tabId>`
 * port and fans a tab's live session tokens whenever the set changes.
 */

import type { HarSourceMessage } from '@openheaders/core/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { startDevtoolsPortPresence } from '@/background/correlator-host/devtools-port-presence';

interface FakePort {
  name: string;
  sender: { url: string };
  messageListeners: Array<(msg: HarSourceMessage) => void>;
  disconnectListeners: Array<() => void>;
  onMessage: { addListener: (fn: (msg: HarSourceMessage) => void) => void };
  onDisconnect: { addListener: (fn: () => void) => void };
  emit: (msg: HarSourceMessage) => void;
  disconnect: () => void;
}

function fakePort(name: string, senderUrl = 'chrome-extension://test-id/devtools.html'): FakePort {
  const port: FakePort = {
    name,
    sender: { url: senderUrl },
    messageListeners: [],
    disconnectListeners: [],
    onMessage: { addListener: (fn) => port.messageListeners.push(fn) },
    onDisconnect: { addListener: (fn) => port.disconnectListeners.push(fn) },
    emit: (msg) => {
      for (const fn of port.messageListeners) fn(msg);
    },
    disconnect: () => {
      for (const fn of port.disconnectListeners) fn();
    },
  };
  return port;
}

function session(token: string): HarSourceMessage {
  return { type: 'session', token, openedAtWallMs: 1000 };
}

let connectListener: ((port: chrome.runtime.Port) => void) | null;
let onSessions: ReturnType<typeof vi.fn<(tabId: number, sessions: readonly string[]) => void>>;

beforeEach(() => {
  connectListener = null;
  onSessions = vi.fn<(tabId: number, sessions: readonly string[]) => void>();
  const onConnect = chrome.runtime.onConnect as unknown as {
    addListener: ReturnType<typeof vi.fn>;
    removeListener: ReturnType<typeof vi.fn>;
  };
  onConnect.addListener = vi.fn((fn: (port: chrome.runtime.Port) => void) => {
    connectListener = fn;
  });
  onConnect.removeListener = vi.fn();
  (chrome.runtime as unknown as { getURL: (path: string) => string }).getURL = (path: string) =>
    `chrome-extension://test-id/${path}`;
});

function connect(port: FakePort): FakePort {
  connectListener?.(port as unknown as chrome.runtime.Port);
  return port;
}

describe('startDevtoolsPortPresence', () => {
  it('a port is nobody’s ask until its session frame lands', () => {
    startDevtoolsPortPresence({ onSessions });

    const port = connect(fakePort('devtools-har-source:5'));
    expect(onSessions).not.toHaveBeenCalled();

    port.emit(session('first'));
    expect(onSessions).toHaveBeenCalledTimes(1);
    expect(onSessions).toHaveBeenCalledWith(5, ['first']);
  });

  it('the port closing ends the session', () => {
    startDevtoolsPortPresence({ onSessions });
    const port = connect(fakePort('devtools-har-source:5'));
    port.emit(session('first'));

    port.disconnect();
    expect(onSessions).toHaveBeenLastCalledWith(5, []);
  });

  it('a port that never named its session closes without a word', () => {
    startDevtoolsPortPresence({ onSessions });
    connect(fakePort('devtools-har-source:5')).disconnect();
    expect(onSessions).not.toHaveBeenCalled();
  });

  it('two ports of one session are one session: the overlap never flaps', () => {
    startDevtoolsPortPresence({ onSessions });
    const old = connect(fakePort('devtools-har-source:5'));
    old.emit(session('first'));
    const fresh = connect(fakePort('devtools-har-source:5'));
    fresh.emit(session('first'));
    expect(onSessions).toHaveBeenCalledTimes(1);

    old.disconnect();
    expect(onSessions).toHaveBeenCalledTimes(1);

    fresh.disconnect();
    expect(onSessions).toHaveBeenCalledTimes(2);
    expect(onSessions).toHaveBeenLastCalledWith(5, []);
  });

  it('two DevTools windows on a tab are two sessions', () => {
    startDevtoolsPortPresence({ onSessions });
    const one = connect(fakePort('devtools-har-source:5'));
    one.emit(session('first'));
    const two = connect(fakePort('devtools-har-source:5'));
    two.emit(session('second'));
    expect(onSessions).toHaveBeenLastCalledWith(5, ['first', 'second']);

    one.disconnect();
    expect(onSessions).toHaveBeenLastCalledWith(5, ['second']);
  });

  it('a port’s session is the first one it names', () => {
    startDevtoolsPortPresence({ onSessions });
    const port = connect(fakePort('devtools-har-source:5'));
    port.emit(session('first'));
    port.emit(session('second'));
    expect(onSessions).toHaveBeenCalledTimes(1);
  });

  it('tabs are kept apart', () => {
    startDevtoolsPortPresence({ onSessions });
    connect(fakePort('devtools-har-source:5')).emit(session('first'));
    const other = connect(fakePort('devtools-har-source:6'));
    other.emit(session('other'));
    other.disconnect();

    expect(onSessions.mock.calls).toEqual([
      [5, ['first']],
      [6, ['other']],
      [6, []],
    ]);
  });

  it('frames that are not a session, or name none, are not one', () => {
    startDevtoolsPortPresence({ onSessions });
    const port = connect(fakePort('devtools-har-source:5'));
    port.emit({ type: 'har-feed-absent' });
    port.emit({ type: 'session', openedAtWallMs: 1 } as unknown as HarSourceMessage);
    expect(onSessions).not.toHaveBeenCalled();
  });

  it('a port of another name is ignored', () => {
    startDevtoolsPortPresence({ onSessions });
    connect(fakePort('oh-lifecycle:5')).emit(session('first'));
    expect(onSessions).not.toHaveBeenCalled();
  });

  it('a port from a page’s realm is dropped', () => {
    startDevtoolsPortPresence({ onSessions });
    connect(fakePort('devtools-har-source:5', 'https://openheaders.io/')).emit(session('first'));
    expect(onSessions).not.toHaveBeenCalled();
  });

  it('dispose detaches the connect listener', () => {
    const presence = startDevtoolsPortPresence({ onSessions });
    presence.dispose();
    const onConnect = chrome.runtime.onConnect as unknown as { removeListener: ReturnType<typeof vi.fn> };
    expect(onConnect.removeListener).toHaveBeenCalledTimes(1);
  });
});
