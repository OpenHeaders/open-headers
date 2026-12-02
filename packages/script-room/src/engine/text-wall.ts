/**
 * The room's wall — the only crossing between a host and the engine a
 * script runs in. A text goes in; a text, or the wall's own word that
 * there is none, comes out. No handle to a value of the engine and no
 * object of the host leaves this module.
 *
 * Reading never runs the script. A value comes out as text only when
 * it already IS a text: the wall asks the engine for the value's type,
 * then for its length, then copies it, and none of the three calls a
 * function of the script's. Nothing is turned into a text on the way
 * out — that would call the value's own `toString`.
 *
 * A thrown value is read inside the engine, by a function the wall puts
 * there before any other text runs: it holds the engine's own string
 * cut from that moment, so a script that replaces a built-in afterwards
 * changes nothing it does. What that reading runs of the script's (a
 * getter, a proxy's trap) runs under the room's limits like any of its
 * code, and whatever it does, a text comes back.
 */

import type { QuickJSContext, QuickJSHandle } from 'quickjs-emscripten-core';
import { MAX_MESSAGE_LENGTH, MAX_NAME_LENGTH } from '../received-result';
import { plainText } from '../stranger-text';

/** What one crossing came to. */
export type Crossing =
  | { came: 'text'; text: string }
  /** It settled to a value that is no text. */
  | { came: 'no-text' }
  /** Its text is longer than may cross; none of it was copied out. */
  | { came: 'too-long' }
  | { came: 'threw'; name: string; message: string }
  /** It left a promise nothing in the engine will settle. */
  | { came: 'never-settles' };

export interface TextWall {
  /** One text in, run as a script to where it settles; what it came to, out. */
  cross(text: string): Crossing;
}

/** The name a text carries in the engine's own traces. */
const TEXT_NAME = 'script';
const WALL_NAME = 'wall';

type ThrownPart = 'name' | 'message';

/**
 * The reader of a thrown value, as the text the wall evaluates first.
 * It answers one part of what was thrown — its name or its message —
 * as a text no longer than asked, and an empty one whenever there is
 * none to give. A thrown text is its own message.
 */
const THROWN_READER = `(() => {
  const cut = Function.prototype.call.bind(String.prototype.slice);
  return (thrown, part, most) => {
    try {
      if (typeof thrown === 'string') return part === 'message' ? cut(thrown, 0, most) : '';
      if (thrown === null || (typeof thrown !== 'object' && typeof thrown !== 'function')) {
        return part === 'message' ? cut(\`\${thrown}\`, 0, most) : '';
      }
      const held = thrown[part];
      return typeof held === 'string' ? cut(held, 0, most) : '';
    } catch {
      return '';
    }
  };
})()`;

/**
 * The wall around one context. `maxChars` is the longest text that may
 * come out. The context must be fresh: the wall's reader is only as
 * good as the built-ins it found.
 */
export function raiseTextWall(context: QuickJSContext, maxChars: number): TextWall {
  const raised = context.evalCode(THROWN_READER, WALL_NAME, { type: 'global' });
  if (raised.error) {
    raised.error.dispose();
    throw new Error("the room's wall could not be raised");
  }
  const reader = raised.value;

  /** A value of the engine as text, if it is one. */
  function textOf(value: QuickJSHandle): Crossing {
    if (context.typeof(value) !== 'string') return { came: 'no-text' };
    const length = context.getProp(value, 'length').consume((held) => context.getNumber(held));
    if (!(length <= maxChars)) return { came: 'too-long' };
    return { came: 'text', text: context.getString(value) };
  }

  function partOf(thrown: QuickJSHandle, part: ThrownPart, most: number): string {
    const answer = context
      .newString(part)
      .consume((wanted) =>
        context
          .newNumber(most)
          .consume((limit) => context.callFunction(reader, context.undefined, thrown, wanted, limit)),
      );
    if (answer.error) {
      answer.error.dispose();
      return '';
    }
    return answer.value.consume((held) => (context.typeof(held) === 'string' ? context.getString(held) : ''));
  }

  /** What was thrown, as a name and a message a host may hold. Takes the handle. */
  function thrownOf(thrown: QuickJSHandle): Crossing {
    return thrown.consume((held) => ({
      came: 'threw',
      name: plainText(partOf(held, 'name', MAX_NAME_LENGTH), MAX_NAME_LENGTH) || 'Error',
      message: plainText(partOf(held, 'message', MAX_MESSAGE_LENGTH), MAX_MESSAGE_LENGTH),
    }));
  }

  /** Where a run's value settled, once every job it queued has run. */
  function settledOf(value: QuickJSHandle): Crossing {
    const jobs = context.runtime.executePendingJobs();
    if (jobs.error) return thrownOf(jobs.error);

    const state = context.getPromiseState(value);
    if (state.type === 'pending') return { came: 'never-settles' };
    if (state.type === 'rejected') return thrownOf(state.error);
    // A value that is no promise is handed back as itself, and is the caller's to free.
    if (state.notAPromise) return textOf(value);
    return state.value.consume(textOf);
  }

  return {
    cross(text) {
      const run = context.evalCode(text, TEXT_NAME, { type: 'global' });
      if (run.error) return thrownOf(run.error);
      return run.value.consume(settledOf);
    },
  };
}
