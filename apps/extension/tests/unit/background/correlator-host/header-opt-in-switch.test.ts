import { describe, expect, it } from 'vitest';
import {
  type HeaderEvent,
  type HeaderListener,
  HeaderOptInSwitch,
} from '@/background/correlator-host/header-opt-in-switch';

type Delivery = readonly [listener: HeaderListener, requestId: string, timeStamp?: number, event?: HeaderEvent];

function admit(speaker: HeaderOptInSwitch, [listener, requestId, timeStamp = 10, event = 'sendHeaders']: Delivery) {
  return speaker.admit(event, listener, requestId, timeStamp);
}

function passed(speaker: HeaderOptInSwitch, deliveries: readonly Delivery[]): string[] {
  return deliveries.filter((delivery) => admit(speaker, delivery)).map(([listener, id]) => `${listener} ${id}`);
}

/** A pair registered and answered for, wanted. */
function inForce(): HeaderOptInSwitch {
  const speaker = new HeaderOptInSwitch();
  speaker.pairAdded();
  speaker.pairInForce();
  return speaker;
}

describe('HeaderOptInSwitch', () => {
  it('passes the plain listener alone while no opt-in pair stands', () => {
    const speaker = new HeaderOptInSwitch();
    speaker.requestStarted('a', 1);
    expect(
      passed(speaker, [
        ['plain', 'a'],
        ['opt-in', 'a'],
        ['plain', 'b'],
      ]),
    ).toEqual(['plain a', 'plain b']);
    expect(speaker.isRetired).toBe(false);
  });

  it('leaves a request that starts before the browser answered to the plain listener', () => {
    const speaker = new HeaderOptInSwitch();
    speaker.pairAdded();
    speaker.requestStarted('a', 1);
    speaker.pairInForce();
    expect(
      passed(speaker, [
        ['plain', 'a'],
        ['opt-in', 'a'],
        ['plain', 'a', 20, 'headersReceived'],
        ['opt-in', 'a', 20, 'headersReceived'],
      ]),
    ).toEqual(['plain a', 'plain a']);
  });

  it('gives a request that starts once the pair is in force to the opt-in listener, on both events', () => {
    const speaker = inForce();
    speaker.requestStarted('a', 1);
    expect(
      passed(speaker, [
        ['plain', 'a'],
        ['opt-in', 'a'],
        ['plain', 'a', 20, 'headersReceived'],
        ['opt-in', 'a', 20, 'headersReceived'],
      ]),
    ).toEqual(['opt-in a', 'opt-in a']);
  });

  it('gives it the very first request after the answer', () => {
    const speaker = new HeaderOptInSwitch();
    speaker.pairAdded();
    speaker.pairInForce();
    speaker.requestStarted('the lone send', 1);
    expect(
      passed(speaker, [
        ['plain', 'the lone send'],
        ['opt-in', 'the lone send'],
      ]),
    ).toEqual(['opt-in the lone send']);
  });

  it('passes a pair once whichever listener it reaches first', () => {
    const speaker = inForce();
    speaker.requestStarted('a', 1);
    expect(
      passed(speaker, [
        ['opt-in', 'a'],
        ['plain', 'a'],
      ]),
    ).toEqual(['opt-in a']);
  });

  it('leaves a request already in flight when the pair came to the plain listener', () => {
    const speaker = inForce();
    expect(
      passed(speaker, [
        ['plain', 'in flight'],
        ['opt-in', 'in flight'],
      ]),
    ).toEqual(['plain in flight']);
  });

  it('keeps the verdict of a request over its hops and its retries', () => {
    const speaker = inForce();
    speaker.requestStarted('a', 1);
    admit(speaker, ['plain', 'a', 10]);
    admit(speaker, ['opt-in', 'a', 10]);
    speaker.requestStarted('a', 20);
    expect(
      passed(speaker, [
        ['plain', 'a', 30],
        ['opt-in', 'a', 30],
        ['plain', 'a', 40],
        ['opt-in', 'a', 40],
      ]),
    ).toEqual(['opt-in a', 'opt-in a']);
  });

  it('takes a request in flight at its redirect, and leaves what happened to it before to the plain listener', () => {
    const speaker = inForce();
    expect(admit(speaker, ['plain', 'a', 10, 'headersReceived'])).toBe(true);
    speaker.requestStarted('a', 20);
    expect(admit(speaker, ['opt-in', 'a', 10, 'headersReceived'])).toBe(false);
    expect(
      passed(speaker, [
        ['plain', 'a', 30],
        ['opt-in', 'a', 30],
      ]),
    ).toEqual(['opt-in a']);
  });

  it('takes no request that starts after the headers are no longer wanted', () => {
    const speaker = inForce();
    speaker.fall();
    speaker.requestStarted('a', 1);
    expect(
      passed(speaker, [
        ['plain', 'a'],
        ['opt-in', 'a'],
      ]),
    ).toEqual(['plain a']);
  });

  it('takes requests again at once when the headers are wanted again while the pair stands', () => {
    const speaker = inForce();
    speaker.fall();
    speaker.rise();
    speaker.requestStarted('a', 1);
    expect(
      passed(speaker, [
        ['plain', 'a'],
        ['opt-in', 'a'],
      ]),
    ).toEqual(['opt-in a']);
  });

  it('is retired at once when nobody wants a pair no event is half-way through', () => {
    const speaker = inForce();
    speaker.requestStarted('a', 1);
    admit(speaker, ['plain', 'a']);
    admit(speaker, ['opt-in', 'a']);
    expect(speaker.isRetired).toBe(false);
    speaker.fall();
    expect(speaker.isRetired).toBe(true);
  });

  it('is retired at once when the pair is given back before the browser answered', () => {
    const speaker = new HeaderOptInSwitch();
    speaker.pairAdded();
    speaker.fall();
    expect(speaker.isRetired).toBe(true);
  });

  it('is not retired between the two deliveries of an event, the plain one first', () => {
    const speaker = inForce();
    speaker.requestStarted('a', 1);
    expect(admit(speaker, ['plain', 'a'])).toBe(false);
    speaker.fall();
    expect(speaker.isRetired).toBe(false);
    expect(admit(speaker, ['opt-in', 'a'])).toBe(true);
    expect(speaker.isRetired).toBe(true);
  });

  it('is not retired between the two deliveries of an event, the opt-in one first', () => {
    const speaker = inForce();
    speaker.requestStarted('a', 1);
    expect(admit(speaker, ['opt-in', 'a'])).toBe(true);
    speaker.fall();
    expect(speaker.isRetired).toBe(false);
    expect(admit(speaker, ['plain', 'a'])).toBe(false);
    expect(speaker.isRetired).toBe(true);
  });

  it('stops waiting for a twin once any other delivery has come', () => {
    for (const next of ['a start', 'an end', 'another request'] as const) {
      const speaker = inForce();
      speaker.requestStarted('a', 1);
      speaker.requestStarted('b', 2);
      expect(admit(speaker, ['plain', 'a'])).toBe(false);
      speaker.fall();
      expect(speaker.isRetired, next).toBe(false);
      if (next === 'a start') speaker.requestStarted('c', 3);
      if (next === 'an end') speaker.requestEnded('b');
      if (next === 'another request') admit(speaker, ['plain', 'in flight']);
      expect(speaker.isRetired, next).toBe(true);
    }
  });

  it('gives every request back to the plain listener when the pair is removed', () => {
    const speaker = inForce();
    speaker.requestStarted('a', 1);
    admit(speaker, ['plain', 'a']);
    admit(speaker, ['opt-in', 'a']);
    speaker.fall();
    speaker.pairRemoved();
    expect(speaker.isRetired).toBe(false);
    expect(passed(speaker, [['plain', 'a', 20, 'headersReceived']])).toEqual(['plain a']);
  });

  it('forgets what it took under a pair when the next one is registered', () => {
    const speaker = inForce();
    speaker.requestStarted('a', 1);
    speaker.fall();
    speaker.pairRemoved();
    speaker.pairAdded();
    speaker.pairInForce();
    expect(
      passed(speaker, [
        ['plain', 'a'],
        ['opt-in', 'a'],
      ]),
    ).toEqual(['plain a']);
  });

  it('is not put in force by an answer that comes after the pair is gone', () => {
    const speaker = new HeaderOptInSwitch();
    speaker.pairAdded();
    speaker.fall();
    speaker.pairRemoved();
    speaker.pairInForce();
    speaker.requestStarted('a', 1);
    expect(passed(speaker, [['plain', 'a']])).toEqual(['plain a']);
  });

  it('forgets a request at its end', () => {
    const speaker = inForce();
    speaker.requestStarted('a', 1);
    speaker.requestEnded('a');
    expect(
      passed(speaker, [
        ['plain', 'a'],
        ['opt-in', 'a'],
      ]),
    ).toEqual(['plain a']);
  });

  it('keeps the verdict of a bounded number of requests, and gives the oldest back to the plain listener', () => {
    const speaker = inForce();
    for (let request = 0; request <= 4096; request++) speaker.requestStarted(`r${request}`, 1);
    expect(
      passed(speaker, [
        ['plain', 'r0'],
        ['opt-in', 'r0'],
        ['plain', 'r1'],
        ['opt-in', 'r1'],
        ['plain', 'r4096'],
        ['opt-in', 'r4096'],
      ]),
    ).toEqual(['plain r0', 'opt-in r1', 'opt-in r4096']);
  });

  /**
   * The browser, the worker and the two pipes between them, each taking
   * its next step at random. The browser hands an event to the plain
   * listener and to every opt-in pair it holds at that moment, one right
   * after the other, in either order; it takes the worker's calls in the
   * order they were made and answers the one that follows a registration.
   * The worker is handed everything in the order it was dispatched, and a
   * listener it has removed is handed nothing. A worker's first pair may
   * be one the worker before it left standing in the browser.
   */
  it('passes every header event exactly once, wherever the pair is taken, answered for, given back and removed', () => {
    type Moment = 'started' | 'ended' | HeaderEvent;
    type Handed =
      | { readonly to: 'plain'; readonly moment: Moment; readonly id: string; readonly time: number }
      | {
          readonly to: 'opt-in';
          readonly pair: number;
          readonly moment: HeaderEvent;
          readonly id: string;
          readonly time: number;
        }
      | { readonly to: 'answer'; readonly pair: number };
    type Call = { readonly call: 'register' | 'ask' | 'unregister'; readonly pair: number };

    let seed = 20261218;
    const random = (below: number): number => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return Math.floor(seed / 65536) % below;
    };
    let passedByOptIn = 0;

    for (let run = 0; run < 3000; run++) {
      const speaker = new HeaderOptInSwitch();
      const toWorker: Handed[] = [];
      const toBrowser: Call[] = [];
      const heldByBrowser = new Set<number>(random(3) === 0 ? [1] : []);
      let pairOfWorker: number | undefined;
      let pairs = 0;
      let wanted = false;
      let clock = 0;
      const dispatched: string[] = [];
      const counts = new Map<string, number>();

      const scripts = Array.from({ length: 8 + random(12) }, (_, request) => {
        const moments: Moment[] = [];
        for (let hop = random(3); hop >= 0; hop--) {
          moments.push('started');
          for (let attempt = random(2); attempt >= 0; attempt--) moments.push('sendHeaders', 'headersReceived');
        }
        moments.push('ended');
        return { id: `r${request}`, moments };
      });

      const dispatch = (): boolean => {
        const open = scripts.filter((script) => script.moments.length > 0);
        const script = open[random(Math.min(open.length, 3) || 1)];
        const moment = script?.moments.shift();
        if (script === undefined || moment === undefined) return false;
        const time = ++clock;
        const plain: Handed = { to: 'plain', moment, id: script.id, time };
        if (moment === 'started' || moment === 'ended') {
          toWorker.push(plain);
          return true;
        }
        dispatched.push(`${moment}:${script.id}:${time}`);
        const twins: Handed[] = [...heldByBrowser].map((pair) => ({ to: 'opt-in', pair, moment, id: script.id, time }));
        twins.splice(random(twins.length + 1), 0, plain);
        toWorker.push(...twins);
        return true;
      };

      const takeCall = (): boolean => {
        const call = toBrowser.shift();
        if (call === undefined) return false;
        if (call.call === 'register') heldByBrowser.add(call.pair);
        if (call.call === 'unregister') heldByBrowser.delete(call.pair);
        if (call.call === 'ask') toWorker.push({ to: 'answer', pair: call.pair });
        return true;
      };

      const removePairIfRetired = (): void => {
        if (pairOfWorker === undefined || wanted || !speaker.isRetired) return;
        toBrowser.push({ call: 'unregister', pair: pairOfWorker });
        pairOfWorker = undefined;
        speaker.pairRemoved();
      };

      const count = (handed: { moment: Moment; id: string; time: number }, listener: HeaderListener): void => {
        if (handed.moment === 'started' || handed.moment === 'ended') return;
        if (!speaker.admit(handed.moment, listener, handed.id, handed.time)) return;
        const event = `${handed.moment}:${handed.id}:${handed.time}`;
        counts.set(event, (counts.get(event) ?? 0) + 1);
        if (listener === 'opt-in') passedByOptIn++;
      };

      const hand = (): boolean => {
        const handed = toWorker.shift();
        if (handed === undefined) return false;
        if (handed.to === 'answer') {
          if (handed.pair === pairOfWorker) speaker.pairInForce();
        } else if (handed.to === 'opt-in') {
          if (handed.pair === pairOfWorker) count(handed, 'opt-in');
        } else if (handed.moment === 'started') {
          speaker.requestStarted(handed.id, handed.time);
        } else if (handed.moment === 'ended') {
          speaker.requestEnded(handed.id);
        } else {
          count(handed, 'plain');
        }
        removePairIfRetired();
        return true;
      };

      const want = (): void => {
        wanted = !wanted;
        if (!wanted) {
          speaker.fall();
          removePairIfRetired();
        } else if (pairOfWorker !== undefined) {
          speaker.rise();
        } else {
          pairOfWorker = ++pairs;
          toBrowser.push({ call: 'register', pair: pairOfWorker }, { call: 'ask', pair: pairOfWorker });
          speaker.pairAdded();
        }
      };

      for (let step = 0; step < 800; step++) {
        const turn = random(100);
        if (turn < 20) dispatch();
        else if (turn < 58) hand();
        else if (turn < 97) takeCall();
        else want();
      }
      while (dispatch() || takeCall() || hand()) {
        // Everything still on its way arrives.
      }

      const once = dispatched.map((event) => counts.get(event) ?? 0);
      expect(once, `run ${run}`).toEqual(new Array(dispatched.length).fill(1));
    }
    expect(passedByOptIn).toBeGreaterThan(20_000);
  });
});
