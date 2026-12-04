/**
 * The library as a script finds it, the whole road: a one-shot run in a
 * room a host would open, in the built engine, with the library's text
 * handed in by the room's own function. Each name does inside the
 * engine what its own suite holds it to outside.
 */

import { describe, expect, it } from 'vitest';
import { runOneShot } from '../../src/one-shot-run';
import { logged, makeOneShot, notingRunHost } from '../runs';

async function run(source: string) {
  const noting = notingRunHost();
  const result = await runOneShot(makeOneShot(source), noting.host);
  expect(noting.faults).toEqual([]);
  expect(noting.asked).toEqual([]);
  return result;
}

describe('a script that names the library', () => {
  it('writes a text as its bytes and reads them back', async () => {
    const text = 'offline ✓ \u{1f600}';
    const result = await run(
      `const bytes = new TextEncoder().encode(${JSON.stringify(text)});
       console.log(bytes instanceof Uint8Array, Array.from(bytes).join(','));
       console.log(new TextDecoder().decode(bytes));`,
    );
    expect(logged(result)).toEqual([`true ${[...new TextEncoder().encode(text)].join(',')}`, text]);
  });

  it('reads broken bytes with the replacement, or refuses them when it was made to', async () => {
    const result = await run(
      `const broken = Uint8Array.from([0x61, 0xe2, 0x9c, 0x62]);
       console.log(new TextDecoder().decode(broken));
       try { new TextDecoder('utf-8', { fatal: true }).decode(broken); } catch (error) { console.log(error.name); }`,
    );
    expect(logged(result)).toEqual(['a�b', 'TypeError']);
  });

  it('is told in one sentence that another encoding is not here', async () => {
    const result = await run(`new TextDecoder('latin1');`);
    expect(result).toMatchObject({
      succeeded: false,
      error: { name: 'RangeError', message: 'TextDecoder: "latin1" is not an encoding a script has here, only utf-8' },
    });
  });

  it('copies a value that holds a date, a map and itself', async () => {
    const result = await run(
      `const value = { at: new Date(7), map: new Map([['k', { n: 1 }]]) };
       value.self = value;
       const copy = structuredClone(value);
       value.map.get('k').n = 2;
       console.log(copy !== value, copy.self === copy, copy.at instanceof Date, copy.at.getTime(), copy.map.get('k').n);`,
    );
    expect(logged(result)).toEqual(['true true true 7 1']);
  });

  it("fails to copy a function under the platform's name for it", async () => {
    const result = await run(
      `try { structuredClone({ on: () => 1 }); } catch (error) { console.log(error instanceof DOMException, error.name); }`,
    );
    expect(logged(result)).toEqual(['true DataCloneError']);
  });
});
