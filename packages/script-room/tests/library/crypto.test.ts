/**
 * `crypto` as a script finds it, the whole road: one-shot runs in rooms
 * a host would open, in the built engine, the random bytes the
 * platform's own. A script is held to what a platform holds it to, and
 * to no more bytes an ask than the room gives, whoever asks.
 */

import { describe, expect, it } from 'vitest';
import { HOST_CALL_FAILED } from '../../src/engine/text-wall';
import { LIBRARY_RANDOM_FUNCTION } from '../../src/library/names';
import { MOST_RANDOM_BYTES } from '../../src/library/random-limit';
import type { RoomLimits } from '../../src/limits';
import { runOneShot } from '../../src/one-shot-run';
import { logged, makeOneShot, notingRunHost } from '../runs';

async function run(source: string, narrowing: Partial<RoomLimits> = {}) {
  const noting = notingRunHost(narrowing);
  const result = await runOneShot(makeOneShot(source), noting.host);
  expect(noting.faults).toEqual([]);
  expect(noting.asked).toEqual([]);
  return result;
}

const WHOLE_NUMBER_KINDS = `[Int8Array, Uint8Array, Uint8ClampedArray, Int16Array, Uint16Array, Int32Array, Uint32Array, BigInt64Array, BigUint64Array]`;

describe('a script that asks for random values', () => {
  it('has a view of every kind of whole number filled, and is handed the same view back', async () => {
    const result = await run(
      `console.log(${WHOLE_NUMBER_KINDS}.map((Kind) => {
         const view = new Kind(64);
         return crypto.getRandomValues(view) === view && view.some((value) => value != 0);
       }).join(' '));`,
    );
    expect(logged(result)).toEqual([Array.from({ length: 9 }, () => 'true').join(' ')]);
  });

  it("has the view's own bytes filled, and none beside them", async () => {
    const result = await run(
      `const whole = new Uint8Array(64);
       const view = whole.subarray(16, 48);
       crypto.getRandomValues(view);
       console.log(
         whole.slice(0, 16).every((byte) => byte === 0),
         whole.slice(48).every((byte) => byte === 0),
         view.some((byte) => byte !== 0),
       );`,
    );
    expect(logged(result)).toEqual(['true true true']);
  });

  it('is given other values each time, and every byte there is among enough of them', async () => {
    const result = await run(
      `const one = crypto.getRandomValues(new Uint8Array(32)).join();
       const other = crypto.getRandomValues(new Uint8Array(32)).join();
       const many = crypto.getRandomValues(new Uint8Array(${MOST_RANDOM_BYTES}));
       console.log(one !== other, new Set(many).size);`,
    );
    expect(logged(result)).toEqual(['true 256']);
  });

  it("is refused more bytes than a platform gives in one call, under the platform's name for it", async () => {
    const result = await run(
      `console.log(crypto.getRandomValues(new Uint8Array(0)).length);
       try { crypto.getRandomValues(new Uint8Array(${MOST_RANDOM_BYTES} + 1)); }
       catch (error) { console.log(error instanceof DOMException, error.name, error.message); }`,
    );
    expect(logged(result)).toEqual([
      '0',
      `true QuotaExceededError crypto.getRandomValues fills ${MOST_RANDOM_BYTES} bytes at the most in one call`,
    ]);
  });

  it("is refused a view that is not of whole numbers, under the platform's name for it", async () => {
    const result = await run(
      `for (const view of [new Float32Array(4), new Float64Array(4), new DataView(new ArrayBuffer(8)), [1, 2, 3]]) {
         try { crypto.getRandomValues(view); } catch (error) { console.log(error instanceof DOMException, error.name); }
       }`,
    );
    expect(logged(result)).toEqual(Array.from({ length: 4 }, () => 'true TypeMismatchError'));
  });

  it("is not counted among the run's calls to its host", async () => {
    const result = await run(
      `for (let round = 0; round < 50; round += 1) crypto.getRandomValues(new Uint8Array(8));
       console.log(crypto.randomUUID().length);`,
      { hostCalls: 1 },
    );
    expect(logged(result)).toEqual(['36']);
  });
});

describe('a script that asks for a random identifier', () => {
  it('is given one as the standard writes its fourth version, and another each time', async () => {
    const result = await run(
      `const made = Array.from({ length: 1000 }, () => crypto.randomUUID());
       console.log(made[0]);
       console.log(new Set(made).size);`,
    );
    const [first, different] = logged(result);
    expect(first).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(different).toBe('1000');
  });
});

describe("a script that asks the room's randomness itself", () => {
  it.each([`${MOST_RANDOM_BYTES + 1}`, '1000000000000', '-1', 'many'])(
    'reads the wall’s one sentence for an ask of %j, and its room stays open',
    async (ask) => {
      const result = await run(
        `try { ${LIBRARY_RANDOM_FUNCTION}(${JSON.stringify(ask)}); } catch (error) { console.log(error.message); }
         console.log(crypto.getRandomValues(new Uint8Array(4)).length);`,
      );
      expect(logged(result)).toEqual([HOST_CALL_FAILED, '4']);
    },
  );

  it('by putting a function of its own in its place first, has random values of its own making, in its own room alone', async () => {
    const result = await run(
      `globalThis.${LIBRARY_RANDOM_FUNCTION} = () => 'AAAAAAAAAAAAAAAAAAAAAA==';
       console.log(crypto.randomUUID());`,
    );
    expect(logged(result)).toEqual(['00000000-0000-4000-8000-000000000000']);

    const fresh = await run(`console.log(crypto.randomUUID());`);
    expect(logged(fresh)).not.toEqual(['00000000-0000-4000-8000-000000000000']);
  });
});
