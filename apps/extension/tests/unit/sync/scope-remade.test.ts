/**
 * The page's one subscription to the host's `scopeRemade` word (the
 * Permissions plan, section 5, the refusal): every mirror of a page
 * hears a re-made scope through a single bridge subscription, each for
 * its own scope alone.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type RemadeHandler = (event: { workspaceId: string }) => void;

const { mockSubscribe } = vi.hoisted(() => ({ mockSubscribe: vi.fn() }));

vi.mock('@openheaders/core/bridge', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/core/bridge')>()),
  hostBridge: {
    call: vi.fn(),
    subscribe: mockSubscribe,
    broadcast: vi.fn(),
    presence: vi.fn(),
  },
}));

import { onScopeRemade } from '@openheaders/ui/context';

let handlers: RemadeHandler[] = [];
let leaving: Array<() => void> = [];

const say = (workspaceId: string): void => {
  for (const handler of handlers) handler({ workspaceId });
};

/** Registers a listener the case's teardown lets go of. */
function listen(workspaceId: string, listener: () => void): () => void {
  const leave = onScopeRemade(workspaceId, listener);
  leaving.push(leave);
  return leave;
}

beforeEach(() => {
  handlers = [];
  leaving = [];
  mockSubscribe.mockReset();
  mockSubscribe.mockImplementation((_type: string, handler: RemadeHandler) => {
    handlers.push(handler);
    return () => {
      handlers = handlers.filter((held) => held !== handler);
    };
  });
});

afterEach(() => {
  for (const leave of leaving) leave();
});

describe("the page's one subscription to a re-made scope", () => {
  it('subscribes the bridge once, with the first listener, whatever the scopes', () => {
    listen('ws-1', () => {});
    listen('ws-1', () => {});
    listen('ws-2', () => {});

    expect(mockSubscribe.mock.calls.map(([type]) => type)).toEqual(['scopeRemade']);
  });

  it("hands the word to its scope's listeners alone", () => {
    const told: string[] = [];
    listen('ws-1', () => told.push('first of ws-1'));
    listen('ws-1', () => told.push('second of ws-1'));
    listen('ws-2', () => told.push('ws-2'));

    say('ws-1');

    expect(told).toEqual(['first of ws-1', 'second of ws-1']);
  });

  it('a listener that throws does not keep the word from the others', () => {
    const told: string[] = [];
    listen('ws-1', () => {
      throw new Error('boom');
    });
    listen('ws-1', () => told.push('survivor'));

    say('ws-1');

    expect(told).toEqual(['survivor']);
  });

  it('a listener that left is told no more, and leaving twice is harmless', () => {
    const told: string[] = [];
    const leave = listen('ws-1', () => told.push('gone'));
    listen('ws-1', () => told.push('stays'));

    leave();
    leave();
    say('ws-1');

    expect(told).toEqual(['stays']);
    expect(handlers).toHaveLength(1);
  });

  it('releases the bridge with the last listener and subscribes again for the next', () => {
    const leaveFirst = listen('ws-1', () => {});
    const leaveSecond = listen('ws-2', () => {});

    leaveFirst();
    expect(handlers).toHaveLength(1);
    leaveSecond();
    expect(handlers).toHaveLength(0);

    const told: string[] = [];
    listen('ws-1', () => told.push('again'));
    expect(mockSubscribe).toHaveBeenCalledTimes(2);
    say('ws-1');
    expect(told).toEqual(['again']);
  });
});
