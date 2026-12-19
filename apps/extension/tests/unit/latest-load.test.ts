/**
 * `createLatestLoad` — a load asked for again and again, answered in
 * the order asked: one out at a time, one more behind it however many
 * asks arrived, a failed load no bar to the next, nothing taken once it
 * is disposed.
 */

import { createLatestLoad } from '@openheaders/ui/shared/latest-load';
import { describe, expect, it } from 'vitest';

/** A host whose answers a case hands over when it chooses; each carries the state held when it was asked. */
function stagedHost(): {
  state: string;
  load: () => Promise<string>;
  asked: number;
  answer(): Promise<void>;
  fail(): Promise<void>;
} {
  const waiting: Array<{ resolve: (answer: string) => void; reject: (error: Error) => void; found: string }> = [];
  const turn = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
  const host = {
    state: 'first',
    asked: 0,
    load: (): Promise<string> => {
      host.asked += 1;
      const found = host.state;
      return new Promise<string>((resolve, reject) => waiting.push({ resolve, reject, found }));
    },
    async answer(): Promise<void> {
      const next = waiting.shift();
      next?.resolve(next.found);
      await turn();
    },
    async fail(): Promise<void> {
      waiting.shift()?.reject(new Error('the host is gone'));
      await turn();
    },
  };
  return host;
}

describe('createLatestLoad', () => {
  it('sets out at once when none is out, and takes the answer', async () => {
    const host = stagedHost();
    const taken: string[] = [];
    const load = createLatestLoad(host.load, (answer) => taken.push(answer));
    load.request();
    expect(host.asked).toBe(1);
    await host.answer();
    expect(taken).toEqual(['first']);
  });

  it('keeps any number of asks made while one is out as one more load behind it', async () => {
    const host = stagedHost();
    const taken: string[] = [];
    const load = createLatestLoad(host.load, (answer) => taken.push(answer));
    load.request();
    for (const state of ['second', 'third', 'fourth']) {
      host.state = state;
      load.request();
    }
    expect(host.asked).toBe(1);

    await host.answer();
    expect(host.asked).toBe(2);
    await host.answer();
    expect(host.asked).toBe(2);
    expect(taken).toEqual(['first', 'fourth']);
  });

  it('asks again after a quiet stretch', async () => {
    const host = stagedHost();
    const taken: string[] = [];
    const load = createLatestLoad(host.load, (answer) => taken.push(answer));
    load.request();
    await host.answer();
    host.state = 'later';
    load.request();
    await host.answer();
    expect(taken).toEqual(['first', 'later']);
  });

  it('takes nothing from a load that fails, and the one behind it still sets out', async () => {
    const host = stagedHost();
    const taken: string[] = [];
    const load = createLatestLoad(host.load, (answer) => taken.push(answer));
    load.request();
    host.state = 'second';
    load.request();
    await host.fail();
    expect(taken).toEqual([]);
    expect(host.asked).toBe(2);
    await host.answer();
    expect(taken).toEqual(['second']);

    load.request();
    expect(host.asked).toBe(3);
  });

  it('takes nothing and sets nothing out once disposed', async () => {
    const host = stagedHost();
    const taken: string[] = [];
    const load = createLatestLoad(host.load, (answer) => taken.push(answer));
    load.request();
    load.request();
    load.dispose();
    await host.answer();
    expect(taken).toEqual([]);
    expect(host.asked).toBe(1);
    load.request();
    expect(host.asked).toBe(1);
  });
});
