/**
 * The wall's host functions, around a fresh context: a script calls its
 * host by a name, with one text, and gets one text back, now or later.
 * What it hands over is read as any value coming out is; what the host
 * does wrong is one fixed sentence inside; and an answer enters the
 * engine only while a crossing waits for it.
 */

import { describe, expect, it } from 'vitest';
import { newEngine } from '../../src/engine/artifact';
import {
  HOST_CALL_FAILED,
  HOST_CALL_TAKES_A_TEXT,
  HOST_HOLDS_TOO_MUCH,
  type HostFunction,
  type HostFunctions,
  MOST_CALLS_OUT,
  raiseTextWall,
  type TextWall,
} from '../../src/engine/text-wall';
import { ENGINE_START_BYTES } from '../../src/limits';
import { answersLanded, handAnsweredHost, handEndedWait, NEVER_ENDS, NO_END } from '../hosts';

const START_PAGES = ENGINE_START_BYTES / 65536;

async function wallWith(hostFunctions: HostFunctions, maxChars = 1000): Promise<TextWall> {
  const memory = new WebAssembly.Memory({ initial: START_PAGES, maximum: START_PAGES * 2 });
  const engine = await newEngine(memory, NEVER_ENDS);
  return raiseTextWall(engine.newContext(), maxChars, hostFunctions);
}

/** What a script caught, as one text. */
const CAUGHT = '(error) => error.name + ": " + error.message';

describe('a call to the host', () => {
  it('hands one text over and gets one back at once', async () => {
    const asked: string[] = [];
    const wall = await wallWith({
      ask: (text) => {
        asked.push(text);
        return `got ${text}`;
      },
    });
    expect(await wall.cross('ask("a") + " and " + ask("b")', NO_END)).toEqual({
      came: 'text',
      text: 'got a and got b',
    });
    expect(asked).toEqual(['a', 'b']);
  });

  it('gets a promise of a text when the host answers later, and the crossing waits for it', async () => {
    const wall = await wallWith({ ask: async (text) => `later ${text}` });
    expect(await wall.cross('ask("a").then((answer) => answer + "!")', NO_END)).toEqual({
      came: 'text',
      text: 'later a!',
    });
    expect(await wall.cross('(async () => (await ask("b")) + (await ask("c")))()', NO_END)).toEqual({
      came: 'text',
      text: 'later blater c',
    });
  });

  it('is answered in whatever order the host answers, each call with its own', async () => {
    const host = handAnsweredHost();
    const wall = await wallWith({ ask: host.ask });
    const crossing = wall.cross('Promise.all([ask("1"), ask("2"), ask("3")]).then((all) => all.join())', NO_END);
    host.answer(2, 'third');
    host.answer(0, 'first');
    await answersLanded();
    host.answer(1, 'second');
    expect(await crossing).toEqual({ came: 'text', text: 'first,second,third' });
    expect(host.asked).toEqual(['1', '2', '3']);
  });

  it('reaches each function by its own name, and no other name of the host', async () => {
    const wall = await wallWith({ first: () => 'one', second: () => 'two' });
    expect(await wall.cross('first("") + second("") + typeof third + typeof ask', NO_END)).toEqual({
      came: 'text',
      text: 'onetwoundefinedundefined',
    });
  });

  it("holds a function that is the engine's own: nothing of the host shows through it", async () => {
    const wall = await wallWith({ ask: () => 'answered' });
    expect(
      await wall.cross(
        '[ask.constructor === Function, typeof ask.constructor("return this")().process, String(ask)].join(" | ")',
        NO_END,
      ),
    ).toEqual({
      came: 'text',
      text: expect.stringMatching(/^true \| undefined \| function ask\(\) \{\s+\[native code\]\s+\}$/),
    });
    expect(await wall.cross(`try { new ask("x") } catch (error) { (${CAUGHT})(error) }`, NO_END)).toMatchObject({
      came: 'text',
      text: expect.stringMatching(/^TypeError: /),
    });
  });
});

describe('what a script hands a host function', () => {
  it.each([
    ['nothing', 'ask()'],
    ['a number', 'ask(42)'],
    ['an object', 'ask({ a: 1 })'],
    ['a wrapped text', 'ask(new String("wrapped"))'],
    ['a text too long to cross', 'ask("x".repeat(101))'],
  ])('is refused when it is %s, in one sentence, and the host is not called', async (_name, call) => {
    const asked: string[] = [];
    const wall = await wallWith({ ask: (text) => String(asked.push(text)) }, 100);
    expect(await wall.cross(`try { ${call} } catch (error) { (${CAUGHT})(error) }`, NO_END)).toEqual({
      came: 'text',
      text: `TypeError: ${HOST_CALL_TAKES_A_TEXT}`,
    });
    expect(asked).toEqual([]);
  });

  it('is never made into a text: its own toString is not called', async () => {
    const wall = await wallWith({ ask: () => 'answered' });
    await wall.cross('try { ask({ toString() { globalThis.converted = true; return "x"; } }) } catch {}', NO_END);
    expect(await wall.cross('typeof converted', NO_END)).toEqual({ came: 'text', text: 'undefined' });
  });

  it('is its first value alone', async () => {
    const asked: string[] = [];
    const wall = await wallWith({ ask: (text) => String(asked.push(text)) });
    await wall.cross('ask("the first", "a second", { a: 3 })', NO_END);
    expect(asked).toEqual(['the first']);
  });
});

describe('what a host holds for the calls it has not answered', () => {
  const TOO_MUCH = `Error: ${HOST_HOLDS_TOO_MUCH}`;

  it('is no more text, together, than one text that may cross: the call past that is refused, and the host not called', async () => {
    const host = handAnsweredHost();
    const wall = await wallWith({ ask: host.ask }, 100);
    expect(
      await wall.cross(
        `ask("a".repeat(60)); ask("b".repeat(40)); try { ask("c") } catch (error) { (${CAUGHT})(error) }`,
        NO_END,
      ),
    ).toEqual({ came: 'text', text: TOO_MUCH });
    expect(host.asked.map((text) => text.length)).toEqual([60, 40]);
  });

  it('is let go of when a call is answered, or fails: the next call is taken', async () => {
    const host = handAnsweredHost();
    const wall = await wallWith({ ask: host.ask }, 100);
    await wall.cross('ask("a".repeat(60)); ask("b".repeat(40)); "two out"', NO_END);

    host.answer(0, 'answered');
    await answersLanded();
    expect(await wall.cross(`try { ask("c".repeat(61)) } catch (error) { (${CAUGHT})(error) }`, NO_END)).toEqual({
      came: 'text',
      text: TOO_MUCH,
    });
    await wall.cross('ask("c".repeat(60)); "taken"', NO_END);

    host.fail(1, 'the host gave up');
    await answersLanded();
    await wall.cross('ask("d".repeat(40)); "taken"', NO_END);
    expect(host.asked.map((text) => text.length)).toEqual([60, 40, 60, 40]);
  });

  it('is nothing for a call answered at once, however many are made', async () => {
    let calls = 0;
    const wall = await wallWith(
      {
        ask: () => {
          calls += 1;
          return 'answered';
        },
      },
      100,
    );
    expect(await wall.cross('for (let n = 0; n < 10000; n += 1) ask("x".repeat(100)); "all answered"', NO_END)).toEqual(
      { came: 'text', text: 'all answered' },
    );
    expect(calls).toBe(10_000);
  });

  it('is so many calls and no more, though each hands over nothing', async () => {
    const host = handAnsweredHost();
    const wall = await wallWith({ ask: host.ask });
    expect(
      await wall.cross(
        `let refused = 0; let sentence = "";
         for (let n = 0; n < ${MOST_CALLS_OUT} + 100; n += 1) {
           try { ask("") } catch (error) { refused += 1; sentence = (${CAUGHT})(error); }
         }
         refused + " " + sentence`,
        NO_END,
      ),
    ).toEqual({ came: 'text', text: `100 ${TOO_MUCH}` });
    expect(host.asked).toHaveLength(MOST_CALLS_OUT);
  });
});

describe('a host that fails a call', () => {
  const HOST_WORDS = 'ENOENT: no such file, open /Users/someone/.secrets';

  /** An answer that is no text, whatever the function's type says. */
  function notAText(): string {
    return JSON.parse('42');
  }

  const ONE_SENTENCE = { came: 'text', text: `Error: ${HOST_CALL_FAILED}` };

  it('by throwing is one fixed sentence thrown inside, none of its own words', async () => {
    const wall = await wallWith({
      ask: () => {
        throw new TypeError(HOST_WORDS);
      },
    });
    expect(await wall.cross(`try { ask("x") } catch (error) { (${CAUGHT})(error) }`, NO_END)).toEqual(ONE_SENTENCE);
  });

  it.each<[string, HostFunction]>([
    ['rejecting', () => Promise.reject(new TypeError(HOST_WORDS))],
    ['answering no text', () => notAText()],
    ['promising no text', async () => notAText()],
  ])('by %s is the same sentence, as a promise that rejects inside', async (_name, ask) => {
    const wall = await wallWith({ ask });
    expect(await wall.cross(`ask("x").then(String, ${CAUGHT})`, NO_END)).toEqual(ONE_SENTENCE);
  });

  it('leaves the engine whole: the next call is answered', async () => {
    let calls = 0;
    const wall = await wallWith({
      ask: async () => {
        calls += 1;
        if (calls === 1) throw new Error(HOST_WORDS);
        return 'the second';
      },
    });
    expect(await wall.cross(`ask("x").then(String, ${CAUGHT})`, NO_END)).toEqual(ONE_SENTENCE);
    expect(await wall.cross('ask("x")', NO_END)).toEqual({ came: 'text', text: 'the second' });
  });
});

describe('a crossing that waits on its host', () => {
  it('is left waiting when the wait ends before the answer', async () => {
    const host = handAnsweredHost();
    const wall = await wallWith({ ask: host.ask });
    const wait = handEndedWait();
    const crossing = wall.cross('ask("x")', wait);
    await answersLanded();
    wait.end();
    expect(await crossing).toEqual({ came: 'left-waiting' });
    expect(host.asked).toEqual(['x']);
  });

  it('is left waiting without a wait when the wait is over already, though its host answers at once', async () => {
    const wall = await wallWith({ ask: async () => 'answered at once' });
    const wait = handEndedWait();
    wait.end();
    expect(await wall.cross('ask("x")', wait)).toEqual({ came: 'left-waiting' });
  });

  it('does not wait for a call its value does not hang on', async () => {
    const host = handAnsweredHost();
    const wall = await wallWith({ ask: host.ask });
    expect(await wall.cross('ask("x"); "done"', NO_END)).toEqual({ came: 'text', text: 'done' });
  });

  it('still says at once that a promise never settles when no call is out', async () => {
    const wall = await wallWith({ ask: () => 'answered' });
    expect(await wall.cross('ask("x"); new Promise(() => {})', NO_END)).toEqual({ came: 'never-settles' });
  });

  it('says so once the last call out is answered and the promise still hangs', async () => {
    const host = handAnsweredHost();
    const wall = await wallWith({ ask: host.ask });
    const crossing = wall.cross('ask("x").then(() => new Promise(() => {}))', NO_END);
    host.answer(0, 'answered');
    expect(await crossing).toEqual({ came: 'never-settles' });
  });

  it('takes an answer in only while a crossing waits: one that came between two is there for the next', async () => {
    const host = handAnsweredHost();
    const wall = await wallWith({ ask: host.ask });
    expect(await wall.cross('ask("x").then((answer) => { globalThis.late = answer; }); "first"', NO_END)).toEqual({
      came: 'text',
      text: 'first',
    });
    host.answer(0, 'came between');
    await answersLanded();
    expect(await wall.cross('typeof late', NO_END)).toEqual({ came: 'text', text: 'undefined' });
    expect(await wall.cross('late', NO_END)).toEqual({ came: 'text', text: 'came between' });
  });
});
