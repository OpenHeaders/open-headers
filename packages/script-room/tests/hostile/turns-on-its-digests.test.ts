/**
 * Scripts that turn on the room's digests. A script can reach the
 * function the digests are asked of, ask it for what cannot be read or
 * for more than a room reads, ask again while an ask is out, ask
 * without end, and leave asks behind when its hook ends; what it cannot
 * do is have its host hold more than one ask's worth, keep its room
 * past the run's time, or have an ask it left behind made under the
 * hook after it. Each case ends as the room's own answer, and the run
 * after it starts clean.
 */

import { outlastedItsTime } from '@openheaders/core/scripts/run-deadline';
import { describe, expect, it } from 'vitest';
import { HOST_CALL_FAILED, HOST_CALL_TAKES_A_TEXT } from '../../src/engine/text-wall';
import { ASK_PARTS_BY, MOST_DIGEST_BYTES } from '../../src/library/digest-ask';
import { LIBRARY_DIGEST_FUNCTION } from '../../src/library/names';
import type { RoomLimits } from '../../src/limits';
import { runOneShot } from '../../src/one-shot-run';
import { memoryRanOut } from '../../src/run-result';
import { sessionRuns } from '../../src/session-runs';
import { logged, MIB, makeHook, makeOneShot, nextRunIsClean, notingRunHost, SESSION_ID } from '../runs';

const SHORT = { timeMs: 300 };
/** How soon after its time a run must have ended. */
const SOON_MS = 3000;

/** The SHA-256 digest of `abc`, as the room's function answers it and as a script writes it out. */
const ABC_ANSWER = 'ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0=';
const ABC_HEX = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
/** An ask of the room's function for that digest, as a script writes it. */
const ABC_ASK = `'SHA-256${ASK_PARTS_BY}' + btoa('abc')`;

/** What the cases' scripts share: bytes written out, and a digest by the library as a line. */
const SHARED = `
  const hex = (buffer) => Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, '0')).join('');
  const abc = async () => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('abc')));`;

async function run(source: string, narrowing: Partial<RoomLimits> = {}) {
  const noting = notingRunHost(narrowing);
  const started = performance.now();
  const result = await runOneShot(makeOneShot(`${SHARED}\n${source}`), noting.host);
  expect(noting.faults).toEqual([]);
  expect(noting.asked).toEqual([]);
  return { result, took: performance.now() - started };
}

/** An ask, as a script writes it, for the digest of as many zero bytes as `groups` whole groups of base64 hold, three each. */
function askOfGroups(groups: number): string {
  return `'SHA-256${ASK_PARTS_BY}' + 'A'.repeat(${groups * 4})`;
}

/** The longest such ask a room reads, two bytes short of the most, and the shortest it does not, one byte past it. */
const LONGEST_ASK = askOfGroups(Math.floor(MOST_DIGEST_BYTES / 3));
const ONE_BYTE_PAST = askOfGroups(Math.ceil((MOST_DIGEST_BYTES + 1) / 3));

describe("a script that asks the room's digests itself", () => {
  it.each([
    ['an ask that names no hash', `'YWJj'`],
    ['an ask for a hash a room does not compute', `'MD5${ASK_PARTS_BY}YWJj'`],
    ['a text that is no base64', `'SHA-256${ASK_PARTS_BY}***'`],
    ['a key that is no base64', `'SHA-256${ASK_PARTS_BY}***${ASK_PARTS_BY}YWJj'`],
    ['an ask of too many parts', `'SHA-256' + '${ASK_PARTS_BY}YWJj'.repeat(3)`],
    ['a text of marks alone', `'${ASK_PARTS_BY}'.repeat(1024 * 1024)`],
    ['one byte more than a room reads in one', ONE_BYTE_PAST],
  ])('with %s, reads the wall’s one sentence, and its room stays open', async (_name, ask) => {
    const { result } = await run(
      `try { ${LIBRARY_DIGEST_FUNCTION}(${ask}); } catch (failure) { console.log(failure.message); }
       console.log(await abc());`,
    );
    expect(logged(result)).toEqual([HOST_CALL_FAILED, ABC_HEX]);
  });

  it('with a text longer than may cross, is refused at the wall before any of it is copied', async () => {
    const { result } = await run(
      `try { ${LIBRARY_DIGEST_FUNCTION}('SHA-256${ASK_PARTS_BY}' + 'A'.repeat(4 * 1024 * 1024)); } catch (failure) { console.log(failure.message); }
       console.log(await abc());`,
    );
    expect(logged(result)).toEqual([HOST_CALL_TAKES_A_TEXT, ABC_HEX]);
  });

  it('a second time while its first ask is out, is refused the second and answered the first', async () => {
    const { result } = await run(
      `const first = ${LIBRARY_DIGEST_FUNCTION}(${ABC_ASK});
       try { ${LIBRARY_DIGEST_FUNCTION}(${ABC_ASK}); } catch (failure) { console.log(failure.message); }
       console.log(await first);
       console.log(await ${LIBRARY_DIGEST_FUNCTION}(${ABC_ASK}));`,
    );
    expect(logged(result)).toEqual([HOST_CALL_FAILED, ABC_ANSWER, ABC_ANSWER]);
  });

  it('a thousand times at once, has one ask taken and every other refused', async () => {
    const { result } = await run(
      `const ask = ${LONGEST_ASK};
       const taken = [];
       let refused = 0;
       for (let round = 0; round < 1000; round += 1) {
         try { taken.push(${LIBRARY_DIGEST_FUNCTION}(ask)); } catch { refused += 1; }
       }
       console.log(taken.length, refused, (await Promise.all(taken)).length);
       console.log(await abc());`,
    );
    expect(logged(result)).toEqual(['1 999 1', ABC_HEX]);
  });

  it.each([
    ['the longest ask a room reads', LONGEST_ASK],
    ['an ask its host reads whole before it refuses it', ONE_BYTE_PAST],
  ])('with %s, without end and waiting for none, every failure caught, is stopped at its time', async (_name, ask) => {
    const { result, took } = await run(
      `const ask = ${ask}; for (;;) { try { ${LIBRARY_DIGEST_FUNCTION}(ask); } catch {} }`,
      SHORT,
    );
    expect(result).toMatchObject({ succeeded: false, error: { message: outlastedItsTime(SHORT.timeMs) } });
    expect(took).toBeLessThan(SOON_MS);
    expect(await nextRunIsClean()).toBe(true);
  });

  it('by putting a function of its own in its place first, has digests of its own making, in its own room alone', async () => {
    const forged = await run(
      `globalThis.${LIBRARY_DIGEST_FUNCTION} = async () => btoa('forged');
       console.log(new TextDecoder().decode(await crypto.subtle.digest('SHA-256', new Uint8Array(3))));`,
    );
    expect(logged(forged.result)).toEqual(['forged']);
    const fresh = await run(`console.log(await abc());`);
    expect(logged(fresh.result)).toEqual([ABC_HEX]);
  });
});

describe('a script that asks crypto.subtle for more than its room holds', () => {
  it('signing with a key of 4 MB, is told in one sentence what is read in one call, and its room stays open', async () => {
    const { result } = await run(
      `const key = await crypto.subtle.importKey('raw', new Uint8Array(4 * 1024 * 1024).fill(1), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
       for (const use of [
         () => crypto.subtle.sign('HMAC', key, new Uint8Array(1)),
         () => crypto.subtle.verify('HMAC', key, new Uint8Array(32), new Uint8Array(1)),
       ]) {
         try { await use(); } catch (failure) { console.log(failure.name, failure.message); }
       }
       console.log(await abc());`,
    );
    const tooMuch = `OperationError crypto.subtle reads ${MOST_DIGEST_BYTES} bytes at the most in one call here, a key and its data together`;
    expect(logged(result)).toEqual([tooMuch, tooMuch, ABC_HEX]);
  });

  it('a thousand digests at once, is answered each its own, one out with its host at a time', async () => {
    const { result } = await run(
      `const digests = await Promise.all(
         Array.from({ length: 1000 }, (_, n) => crypto.subtle.digest('SHA-256', new TextEncoder().encode('ask ' + n))),
       );
       console.log(digests.length, new Set(digests.map(hex)).size);
       console.log(await abc());`,
    );
    expect(logged(result)).toEqual(['1000 1000', ABC_HEX]);
  });

  it('a thousand digests of a megabyte at once, waiting for none, is stopped on its memory or at its time', async () => {
    const limits = { timeMs: 2000, memoryBytes: 32 * MIB };
    const { result, took } = await run(
      `const data = new Uint8Array(1024 * 1024);
       for (let round = 0; round < 1000; round += 1) crypto.subtle.digest('SHA-256', data);
       await new Promise(() => {});`,
      limits,
    );
    expect(result.succeeded).toBe(false);
    expect([outlastedItsTime(limits.timeMs), memoryRanOut(limits.memoryBytes)]).toContain(result.error?.message);
    expect(took).toBeLessThan(limits.timeMs + SOON_MS);
    expect(await nextRunIsClean()).toBe(true);
  }, 15_000);

  it('digests without end, waiting for none, is stopped on its memory or at its time', async () => {
    const { result, took } = await run(
      `const data = new Uint8Array(16); for (;;) crypto.subtle.digest('SHA-256', data);`,
      SHORT,
    );
    expect(result.succeeded).toBe(false);
    expect([outlastedItsTime(SHORT.timeMs), memoryRanOut(32 * MIB)]).toContain(result.error?.message);
    expect(took).toBeLessThan(SOON_MS);
    expect(await nextRunIsClean()).toBe(true);
  });
});

describe("a script that leaves digests behind at its hook's end", () => {
  it('has the one that was out answered and none of the others made, and the next hook’s digest is its own', async () => {
    const runs = sessionRuns(notingRunHost().host);
    const hook = (source: string) => runs.run(makeHook(`${SHARED}\n${source}`));

    const left = await hook(
      `globalThis.answered = 0;
       const data = new Uint8Array(16 * 1024).fill(7);
       for (let round = 0; round < 100; round += 1) {
         crypto.subtle.digest('SHA-512', data).then(() => { globalThis.answered += 1; });
       }
       console.log('ended');`,
    );
    const next = await hook(`console.log(await abc()); console.log(globalThis.answered <= 1);`);
    const after = await hook(`console.log(await abc()); console.log(globalThis.answered <= 1);`);
    runs.end(SESSION_ID);

    expect(logged(left)).toEqual(['ended']);
    expect(logged(next)).toEqual([ABC_HEX, 'true']);
    expect(logged(after)).toEqual([ABC_HEX, 'true']);
  });

  it('by the room’s function itself, has it answered with no run there to take the answer, and the room’s function takes asks again', async () => {
    const runs = sessionRuns(notingRunHost().host);
    const hook = (source: string) => runs.run(makeHook(`${SHARED}\n${source}`));

    const left = await hook(`${LIBRARY_DIGEST_FUNCTION}(${ABC_ASK}); console.log('ended');`);
    // The platform answers a digest of three bytes long before this.
    await new Promise((resolve) => setTimeout(resolve, 100));
    const next = await hook(`console.log(await ${LIBRARY_DIGEST_FUNCTION}(${ABC_ASK})); console.log(await abc());`);
    runs.end(SESSION_ID);

    expect(logged(left)).toEqual(['ended']);
    expect(logged(next)).toEqual([ABC_ANSWER, ABC_HEX]);
  });
});
