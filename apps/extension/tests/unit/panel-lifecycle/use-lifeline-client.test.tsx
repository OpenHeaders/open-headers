/**
 * useLifelineClient — when a dropped port is dialed again: as soon as it
 * drops when the host had answered on it, after the backoff when the dial
 * reached nobody (a port that dropped unanswered, a connect that threw).
 */

import { type LifelinePort, setLifelineTransport } from '@openheaders/core/awareness';
import { useLifelineClient } from '@openheaders/ui/panel/data/use-lifeline-client';
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const BACKOFF_MS = 250;

interface DialedPort {
  readonly posted: unknown[];
  closedByThePage: boolean;
  /** The host says something on the port. */
  answer(): void;
  /** The host goes away. */
  drop(): void;
}

/** Every connect the hook made, the ones that threw included. */
let dials = 0;
let dialed: DialedPort[] = [];
let dialThrows = false;
/** A port that is already gone when its disconnect handler is registered. */
let dropsAsItIsDialed = false;

function dial(): LifelinePort {
  dials += 1;
  if (dialThrows) throw new Error('Extension context invalidated');
  let hear: ((message: unknown) => void) | undefined;
  let lose: ((info: { errorMessage?: string }) => void) | undefined;
  const port: DialedPort = {
    posted: [],
    closedByThePage: false,
    answer: () => hear?.({ kind: 'ready' }),
    drop: () => lose?.({}),
  };
  dialed.push(port);
  return {
    postMessage(message) {
      port.posted.push(message);
    },
    onMessage(handler) {
      hear = handler as (message: unknown) => void;
    },
    onDisconnect(handler) {
      lose = handler;
      if (dropsAsItIsDialed) handler({});
    },
    disconnect() {
      port.closedByThePage = true;
    },
  };
}

function Probe(): null {
  useLifelineClient<unknown>({
    tabId: 7,
    portName: (tabId) => `oh-probe:${tabId}`,
    handler: () => {},
    onConnect: (post) => post({ kind: 'subscribe' }),
  });
  return null;
}

function wait(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

describe('useLifelineClient: dialing again after a drop', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    dials = 0;
    dialed = [];
    dialThrows = false;
    dropsAsItIsDialed = false;
    setLifelineTransport({ connect: dial });
  });

  afterEach(() => {
    vi.useRealTimers();
    setLifelineTransport({
      connect: () => ({ postMessage() {}, onMessage() {}, onDisconnect() {}, disconnect() {} }),
    });
  });

  it('dials a port the host answered on again as soon as it drops, with its handshake', () => {
    render(<Probe />);
    act(() => {
      dialed[0]!.answer();
      dialed[0]!.drop();
    });

    expect(dials).toBe(2);
    expect(vi.getTimerCount()).toBe(0);
    expect(dialed[1]!.posted).toEqual([{ kind: 'subscribe' }]);
  });

  it('does so at every drop of a port the host answered on', () => {
    render(<Probe />);
    for (let stop = 0; stop < 3; stop++) {
      act(() => {
        dialed[stop]!.answer();
        dialed[stop]!.drop();
      });
    }

    expect(dials).toBe(4);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('waits the backoff after a port that dropped before the host answered', () => {
    render(<Probe />);
    act(() => dialed[0]!.drop());
    expect(dials).toBe(1);

    wait(BACKOFF_MS - 1);
    expect(dials).toBe(1);
    wait(1);
    expect(dials).toBe(2);
  });

  it('does not spin on a host that is gone: only the dial after an answered port is at once', () => {
    render(<Probe />);
    act(() => {
      dialed[0]!.answer();
      dialed[0]!.drop();
    });
    expect(dials).toBe(2);

    for (let attempt = 1; attempt <= 3; attempt++) {
      act(() => dialed[attempt]!.drop());
      expect(dials).toBe(attempt + 1);
      wait(BACKOFF_MS);
      expect(dials).toBe(attempt + 2);
    }
  });

  it('waits the backoff when the dial after an answered port throws', () => {
    render(<Probe />);
    dialThrows = true;
    act(() => {
      dialed[0]!.answer();
      dialed[0]!.drop();
    });
    expect(dials).toBe(2);

    wait(BACKOFF_MS);
    expect(dials).toBe(3);
    dialThrows = false;
    wait(BACKOFF_MS);
    expect(dials).toBe(4);
    expect(dialed).toHaveLength(2);
  });

  it('dials once, then waits, when the new port is gone as it is dialed', () => {
    render(<Probe />);
    dropsAsItIsDialed = true;
    act(() => {
      dialed[0]!.answer();
      dialed[0]!.drop();
    });
    expect(dials).toBe(2);

    wait(BACKOFF_MS);
    expect(dials).toBe(3);
  });

  it('an answer counts for its own port alone', () => {
    render(<Probe />);
    act(() => {
      dialed[0]!.answer();
      dialed[0]!.drop();
    });
    act(() => dialed[1]!.drop());

    expect(dials).toBe(2);
    expect(vi.getTimerCount()).toBe(1);
  });

  it('unmounted after a port was dialed again, closes that port and dials no more', () => {
    const { unmount } = render(<Probe />);
    act(() => {
      dialed[0]!.answer();
      dialed[0]!.drop();
    });
    unmount();

    expect(dialed[1]!.closedByThePage).toBe(true);
    act(() => {
      dialed[1]!.answer();
      dialed[1]!.drop();
    });
    wait(1_000);
    expect(dials).toBe(2);
  });
});
