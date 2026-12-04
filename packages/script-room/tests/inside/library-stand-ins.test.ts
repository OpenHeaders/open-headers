/**
 * The library's stand-ins in the built engine: the library's text is
 * asked for at the first touch of one of its names and at no other
 * moment, a name a script gave a value of its own keeps it, and nothing
 * a script replaces changes how the text arrives or what is made of it.
 */

import { describe, expect, it } from 'vitest';
import type { HostFunctions } from '../../src/engine/room';
import { HOST_CALL_FAILED } from '../../src/engine/text-wall';
import { LIBRARY_TEXT } from '../../src/library/built/library-text';
import { LIBRARY_NAMES, LIBRARY_TEXT_FUNCTION, LIBRARY_WAKE_FUNCTION, type LibraryName } from '../../src/library/names';
import { libraryFunctions } from '../../src/library/room-functions';
import { LIMITS, lines, notingHost, oneShot, ran, roomWithInside } from './inside-rooms';

/** The room's own functions, with every ask for the library's text counted. */
function countingLibrary(text: () => string = () => LIBRARY_TEXT) {
  const counted = { asks: 0 };
  const own: HostFunctions = {
    ...libraryFunctions(LIMITS).functions,
    [LIBRARY_TEXT_FUNCTION]: () => {
      counted.asks += 1;
      return text();
    },
  };
  return { counted, own };
}

/** What `typeof` says of the value under a library name: `crypto` is the one that is no function. */
function kindOf(name: LibraryName): 'function' | 'object' {
  return name === 'crypto' ? 'object' : 'function';
}

const USES_THE_ROAD_ALONE = `oh.setHeader('X-Token', await oh.variables.get('token')); console.log(JSON.stringify(oh.request.headers));`;

describe("the library's text", () => {
  it('is never asked for by a run that touches none of its names', async () => {
    const { counted, own } = countingLibrary();
    const room = await roomWithInside(notingHost('abc').hostCall, own);
    const result = await ran(room, oneShot(USES_THE_ROAD_ALONE));
    expect(result.succeeded).toBe(true);
    expect(counted.asks).toBe(0);
  });

  it('is asked for once, at the first touch of one of its names, and every name is there from then on', async () => {
    const { counted, own } = countingLibrary();
    const room = await roomWithInside(undefined, own);
    const result = await ran(
      room,
      oneShot(
        `console.log(${LIBRARY_NAMES.map((name) => `typeof ${name}`).join(', ')});
         console.log(new TextDecoder().decode(new TextEncoder().encode('a')), structuredClone({ a: 1 }).a);`,
      ),
    );
    expect(lines(result)).toEqual([LIBRARY_NAMES.map(kindOf).join(' '), 'a 1']);
    expect(counted.asks).toBe(1);
  });

  it('gives each function the name it is given under, and each value as an ordinary property of the global object', async () => {
    const room = await roomWithInside();
    const functions = LIBRARY_NAMES.filter((name) => kindOf(name) === 'function');
    const result = await ran(
      room,
      oneShot(
        `console.log(${JSON.stringify(functions)}.map((name) => globalThis[name].name).join(' '));
         console.log('name' in crypto);
         const held = Object.getOwnPropertyDescriptor(globalThis, 'TextEncoder');
         console.log(typeof held.value, held.writable, held.configurable, held.enumerable);`,
      ),
    );
    expect(lines(result)).toEqual([functions.join(' '), 'false', 'function true true false']);
  });

  it('is evaluated once: a stand-in a script kept and calls again finds the library that is there', async () => {
    const { counted, own } = countingLibrary();
    const room = await roomWithInside(undefined, own);
    const result = await ran(
      room,
      oneShot(
        `const kept = Object.getOwnPropertyDescriptor(globalThis, 'TextEncoder').get;
         const first = kept();
         console.log(first === kept(), first === TextEncoder);`,
      ),
    );
    expect(lines(result)).toEqual(['true true']);
    expect(counted.asks).toBe(1);
  });

  it('is not listed among the global object’s own names before or after', async () => {
    const room = await roomWithInside();
    const result = await ran(
      room,
      oneShot(
        `const listed = () => Object.keys(globalThis).filter((name) => ${JSON.stringify(LIBRARY_NAMES)}.includes(name)).length;
         const before = listed(); new TextEncoder(); console.log(before, listed());`,
      ),
    );
    expect(lines(result)).toEqual(['0 0']);
  });
});

describe('a script that gives a library name a value of its own', () => {
  it('keeps it when it wrote before any touch, and still finds the other names', async () => {
    const { counted, own } = countingLibrary();
    const room = await roomWithInside(undefined, own);
    const result = await ran(
      room,
      oneShot(
        `globalThis.structuredClone = () => 'mine';
         const asksBefore = typeof TextEncoder;
         console.log(structuredClone({}), asksBefore, new TextEncoder().encode('ab').length);`,
      ),
    );
    expect(lines(result)).toEqual(['mine function 2']);
    expect(counted.asks).toBe(1);
  });

  it('keeps it when it defined or removed the name itself', async () => {
    const room = await roomWithInside();
    const result = await ran(
      room,
      oneShot(
        `Object.defineProperty(globalThis, 'TextDecoder', { get: () => 'a getter of mine', configurable: true });
         delete globalThis.structuredClone;
         new TextEncoder();
         console.log(TextDecoder, typeof structuredClone);`,
      ),
    );
    expect(lines(result)).toEqual(['a getter of mine undefined']);
  });

  it('keeps it when it wrote after the library was there', async () => {
    const room = await roomWithInside();
    const result = await ran(
      room,
      oneShot(`new TextEncoder(); TextEncoder = class Mine {}; console.log(TextEncoder.name, typeof TextDecoder);`),
    );
    expect(lines(result)).toEqual(['Mine function']);
  });
});

describe('a script that turns on how the library arrives', () => {
  it('changes nothing by replacing the function constructor, the property calls or the room’s function before its first touch', async () => {
    const { counted, own } = countingLibrary();
    const room = await roomWithInside(undefined, own);
    const result = await ran(
      room,
      oneShot(
        `globalThis.${LIBRARY_TEXT_FUNCTION} = () => "handOver({ TextEncoder: 'forged', TextDecoder: 'forged', structuredClone: 'forged' })";
         globalThis.Function = function () { return () => {}; };
         Object.defineProperty = () => {};
         Object.getOwnPropertyDescriptor = () => undefined;
         console.log(typeof TextEncoder, new TextEncoder().encode('abc').length);`,
      ),
    );
    expect(lines(result)).toEqual(['function 3']);
    expect(counted.asks).toBe(1);
  });

  it('breaks its own library, and no other room’s, by breaking a built-in the library’s text reads', async () => {
    const room = await roomWithInside();
    const broken = await ran(room, oneShot(`globalThis.Set = undefined; new TextDecoder();`));
    expect(broken).toMatchObject({ succeeded: false, error: { name: 'TypeError' } });

    const fresh = await ran(
      await roomWithInside(),
      oneShot(`console.log(new TextDecoder().decode(undefined).length);`),
    );
    expect(lines(fresh)).toEqual(['0']);
  });

  it('finds no receiver of the library’s values on the global object', async () => {
    const room = await roomWithInside();
    const result = await ran(
      room,
      oneShot(`new TextEncoder(); console.log(typeof handOver, typeof globalThis.handOver);`),
    );
    expect(lines(result)).toEqual(['undefined undefined']);
  });
});

describe('a room whose library does not arrive', () => {
  it('fails the touch with the wall’s one sentence, leaves the run running, and asks again at the next touch', async () => {
    let arrives = false;
    const { counted, own } = countingLibrary(() => {
      if (!arrives) throw new Error('a word of the host that must not cross');
      return LIBRARY_TEXT;
    });
    const room = await roomWithInside(undefined, own);
    const first = await ran(
      room,
      oneShot(
        `try { new TextEncoder(); } catch (error) { console.log(error.name, error.message); } console.log('on');`,
      ),
    );
    expect(lines(first)).toEqual([`Error ${HOST_CALL_FAILED}`, 'on']);

    arrives = true;
    const second = await ran(room, oneShot(`console.log(new TextEncoder().encode('abc').length);`));
    expect(lines(second)).toEqual(['3']);
    expect(counted.asks).toBe(2);
  });

  it('fails every touch in one sentence when the room was opened without a function its library needs', async () => {
    const allButTheWake = Object.entries(libraryFunctions(LIMITS).functions).filter(
      ([name]) => name !== LIBRARY_WAKE_FUNCTION,
    );
    const room = await roomWithInside(undefined, Object.fromEntries(allButTheWake));
    const result = await ran(
      room,
      oneShot(
        `for (const touch of [() => new TextEncoder(), () => setTimeout(() => {}, 0)]) {
           try { touch(); } catch (error) { console.log(error.name, error.message); }
         }`,
      ),
    );
    const sentence = `Error the room was opened without its ${LIBRARY_WAKE_FUNCTION}`;
    expect(lines(result)).toEqual([sentence, sentence]);
  });

  it('fails the touch as the script’s own error when the text is no script, with no stand-in lost', async () => {
    let text = 'this is no script (';
    const { own } = countingLibrary(() => text);
    const room = await roomWithInside(undefined, own);
    const first = await ran(room, oneShot(`new TextEncoder();`));
    expect(first).toMatchObject({ succeeded: false, error: { name: 'SyntaxError' } });

    text = LIBRARY_TEXT;
    const second = await ran(room, oneShot(`console.log(typeof TextEncoder, typeof structuredClone);`));
    expect(lines(second)).toEqual(['function function']);
  });
});
