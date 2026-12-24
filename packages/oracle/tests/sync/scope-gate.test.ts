/**
 * A scope's gate: shared holders run beside each other, a holder alone
 * runs with nobody inside, and arrivals enter in the order they came.
 */

import { describe, expect, it } from 'vitest';
import { createScopeGate } from '../../src/sync/scope-gate';

function held(): { opened: Promise<void>; open: () => void } {
  let open = (): void => {};
  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { opened, open: () => open() };
}

const turn = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe("a scope's gate", () => {
  it('hands a holder that finds it free the very promise its function returned', () => {
    const shared = Promise.resolve('shared');
    const alone = Promise.resolve('alone');

    expect(createScopeGate().shared(() => shared)).toBe(shared);
    expect(createScopeGate().alone(() => alone)).toBe(alone);
  });

  it('runs shared holders beside each other', async () => {
    const gate = createScopeGate();
    const first = held();
    const second = held();
    const order: string[] = [];

    const a = gate.shared(async () => {
      order.push('a in');
      await first.opened;
      order.push('a out');
    });
    const b = gate.shared(async () => {
      order.push('b in');
      await second.opened;
      order.push('b out');
    });

    expect(order).toEqual(['a in', 'b in']);
    second.open();
    await b;
    first.open();
    await a;
    expect(order).toEqual(['a in', 'b in', 'b out', 'a out']);
  });

  it('keeps a holder alone waiting for every shared holder already running', async () => {
    const gate = createScopeGate();
    const first = held();
    const second = held();
    const order: string[] = [];

    const a = gate.shared(async () => {
      await first.opened;
      order.push('a out');
    });
    const b = gate.shared(async () => {
      await second.opened;
      order.push('b out');
    });
    const alone = gate.alone(async () => {
      order.push('alone');
    });

    first.open();
    await a;
    await turn();
    expect(order).toEqual(['a out']);

    second.open();
    await b;
    await alone;
    expect(order).toEqual(['a out', 'b out', 'alone']);
  });

  it('keeps a shared holder that arrives behind a waiting holder alone waiting for it', async () => {
    const gate = createScopeGate();
    const running = held();
    const remaking = held();
    const order: string[] = [];

    const a = gate.shared(async () => {
      await running.opened;
      order.push('a out');
    });
    const alone = gate.alone(async () => {
      order.push('alone in');
      await remaking.opened;
      order.push('alone out');
    });
    const late = gate.shared(async () => {
      order.push('late in');
    });

    await turn();
    expect(order).toEqual([]);

    running.open();
    await a;
    await turn();
    expect(order).toEqual(['a out', 'alone in']);

    remaking.open();
    await alone;
    await late;
    expect(order).toEqual(['a out', 'alone in', 'alone out', 'late in']);
  });

  it('runs holders alone one at a time, in the order they came', async () => {
    const gate = createScopeGate();
    const first = held();
    const order: string[] = [];

    const a = gate.alone(async () => {
      order.push('first in');
      await first.opened;
      order.push('first out');
    });
    const b = gate.alone(async () => {
      order.push('second in');
    });

    await turn();
    expect(order).toEqual(['first in']);

    first.open();
    await a;
    await b;
    expect(order).toEqual(['first in', 'first out', 'second in']);
  });

  it('lets a holder alone that must wait in behind every holder already waiting, shared or alone', async () => {
    const gate = createScopeGate();
    const first = held();
    const order: string[] = [];

    const a = gate.alone(async () => {
      await first.opened;
      order.push('first alone');
    });
    const b = gate.shared(async () => {
      order.push('shared');
    });
    const c = gate.alone(async () => {
      order.push('second alone');
    });
    const d = gate.alone(async () => {
      order.push('third alone');
    });

    first.open();
    await Promise.all([a, b, c, d]);
    expect(order).toEqual(['first alone', 'shared', 'second alone', 'third alone']);
  });

  it('lets the shared holders waiting behind a holder alone in together', async () => {
    const gate = createScopeGate();
    const remaking = held();
    const first = held();
    const second = held();
    const order: string[] = [];

    const alone = gate.alone(() => remaking.opened);
    const a = gate.shared(async () => {
      order.push('a in');
      await first.opened;
    });
    const b = gate.shared(async () => {
      order.push('b in');
      await second.opened;
    });

    remaking.open();
    await alone;
    await turn();
    expect(order).toEqual(['a in', 'b in']);

    second.open();
    await b;
    first.open();
    await a;
  });

  it('is left by a holder that rejects, shared or alone', async () => {
    const gate = createScopeGate();

    await expect(
      gate.alone(async () => {
        throw new Error('alone failed');
      }),
    ).rejects.toThrow('alone failed');
    await expect(
      gate.shared(async () => {
        throw new Error('shared failed');
      }),
    ).rejects.toThrow('shared failed');

    await expect(gate.alone(async () => 'in')).resolves.toBe('in');
  });
});
