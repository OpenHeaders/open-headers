/**
 * The sandbox iframe realm — the inside of the frame: it announces
 * itself to its parent once it listens, runs a `script.execute` its
 * parent posts, and takes a message from no other window — a frame
 * mounted beside it cannot make it run a script. The DOM is a minimal
 * fake — the package runs no jsdom.
 */

import type { ScriptExecutionRequest, ScriptWireMessage } from '@openheaders/core/scripts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountIframeSandboxRealm } from '../../src/live/iframe-sandbox-realm';

type MessageListener = (event: { source: unknown; data: unknown }) => void;

interface FakeWindow {
  parent: { postMessage: (message: ScriptWireMessage, target: string) => void };
  addEventListener(type: string, listener: MessageListener): void;
}

let toParent: ScriptWireMessage[];
let listeners: MessageListener[];
let parentWindow: FakeWindow['parent'];

function execute(executionId: string): ScriptWireMessage {
  const request: ScriptExecutionRequest = {
    executionId,
    kind: 'pre-request',
    source: 'oh.variables.get("probe");',
    request: {
      method: 'GET',
      url: 'https://api.openheaders.io/x',
      headers: [],
      params: [],
      pathParams: [],
      body: { type: 'none' },
    },
  };
  return { type: 'script.execute', request };
}

function deliver(source: unknown, data: unknown): void {
  for (const listener of listeners) listener({ source, data });
}

function executionIdOf(message: ScriptWireMessage): string | null {
  if (message.type === 'script.result') return message.result.executionId;
  if (message.type === 'script.host-request') return message.request.executionId;
  return null;
}

beforeEach(() => {
  toParent = [];
  listeners = [];
  parentWindow = { postMessage: (message) => toParent.push(message) };
  const fakeWindow: FakeWindow = {
    parent: parentWindow,
    addEventListener: (type, listener) => {
      if (type === 'message') listeners.push(listener);
    },
  };
  vi.stubGlobal('window', fakeWindow);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('mountIframeSandboxRealm', () => {
  it('announces itself to its parent once it listens', () => {
    mountIframeSandboxRealm();
    expect(listeners).toHaveLength(1);
    expect(toParent).toEqual([{ type: 'sandbox.ready' }]);
  });

  it("runs its parent's script and takes a script from no other window", async () => {
    mountIframeSandboxRealm();
    const frameBeside = { postMessage: () => {} };
    deliver(frameBeside, execute('forged-by-sibling'));
    deliver(null, execute('forged-by-nobody'));
    deliver(parentWindow, execute('exec-1'));
    await vi.waitFor(() => {
      expect(toParent.some((message) => message.type === 'script.result')).toBe(true);
    });
    const ran = new Set(toParent.map(executionIdOf).filter((id) => id !== null));
    expect([...ran]).toEqual(['exec-1']);
  });
});
