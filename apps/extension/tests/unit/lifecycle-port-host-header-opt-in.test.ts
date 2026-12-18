/**
 * A lifecycle port and the headers the browser gives a listener only on
 * request: held from the connect, before any `subscribe`, to the
 * disconnect, one hold a port.
 */

import { lifecyclePortName } from '@openheaders/core/request-lifecycle';
import { RequestLifecycleHub } from '@openheaders/oracle/request-lifecycle-hub';
import { RequestLifecycleStore } from '@openheaders/oracle/request-lifecycle-store';
import { describe, expect, it } from 'vitest';
import { HeaderOptInDemand } from '@/background/correlator-host/header-opt-in-demand';
import { acceptLifecyclePort } from '@/background/lifecycle-port-host/accept-port';

interface FakePort {
  readonly port: chrome.runtime.Port;
  say(message: unknown): void;
  disconnect(): void;
}

function fakePort(name: string): FakePort {
  const messageListeners: Array<(message: unknown) => void> = [];
  const disconnectListeners: Array<() => void> = [];
  const port = {
    name,
    sender: { url: 'chrome-extension://test-id/panel.html' },
    postMessage: () => {},
    disconnect: () => {},
    onMessage: { addListener: (listener: (message: unknown) => void) => messageListeners.push(listener) },
    onDisconnect: { addListener: (listener: () => void) => disconnectListeners.push(listener) },
  };
  return {
    port: port as unknown as chrome.runtime.Port,
    say: (message) => {
      for (const listener of messageListeners) listener(message);
    },
    disconnect: () => {
      for (const listener of disconnectListeners) listener();
    },
  };
}

function accept(name: string, demand: HeaderOptInDemand): { accepted: boolean; port: FakePort } {
  const hub = new RequestLifecycleHub({ store: new RequestLifecycleStore() });
  const port = fakePort(name);
  const accepted = acceptLifecyclePort(hub, port.port, {
    trackerDeps: { start: () => {}, stop: () => {} },
    holdHeaderOptIn: () => demand.hold('a Network list'),
  });
  return { accepted, port };
}

describe('acceptLifecyclePort and the header opt-in', () => {
  it('holds the headers from the connect, before the port has subscribed', () => {
    const demand = new HeaderOptInDemand();
    const { accepted } = accept(lifecyclePortName(11), demand);
    expect(accepted).toBe(true);
    expect(demand.holders).toEqual(['a Network list']);
  });

  it('keeps its one hold through a subscribe and a second one', () => {
    const demand = new HeaderOptInDemand();
    const { port } = accept(lifecyclePortName(11), demand);
    port.say({ kind: 'subscribe' });
    port.say({ kind: 'subscribe' });
    expect(demand.holders).toEqual(['a Network list']);
  });

  it('gives them back when the port disconnects', () => {
    const demand = new HeaderOptInDemand();
    const { port } = accept(lifecyclePortName(11), demand);
    port.disconnect();
    expect(demand.isHeld).toBe(false);
  });

  it('holds once a port, and gives back only its own', () => {
    const demand = new HeaderOptInDemand();
    const docked = accept(lifecyclePortName(11), demand);
    const inspectWindow = accept(lifecyclePortName(12), demand);
    expect(demand.holders).toHaveLength(2);
    docked.port.disconnect();
    expect(demand.isHeld).toBe(true);
    inspectWindow.port.disconnect();
    expect(demand.isHeld).toBe(false);
  });

  it('holds nothing for a port it does not serve', () => {
    const demand = new HeaderOptInDemand();
    expect(accept('devtools-inspector:1', demand).accepted).toBe(false);
    expect(accept(lifecyclePortName(-59210), demand).accepted).toBe(false);
    expect(demand.isHeld).toBe(false);
  });
});
