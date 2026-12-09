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
 *
 * A script reaches its host by the functions the wall was raised with
 * and by nothing else. Each takes one text and answers one text, now or
 * later; what it is handed is read as any value coming out is. What the
 * host's side does wrong never crosses in the host's words: a function
 * that threw, rejected or answered no text is one fixed sentence inside.
 * An answer that comes later enters the engine only while a crossing is
 * waiting for it — the engine is never touched between crossings.
 *
 * What a host holds for the calls it has not answered yet is bounded
 * here, since no answer can arrive while the engine runs and a script
 * can call without ever waiting: the texts of the calls that are out
 * may be, together, as long as one text that may cross and no longer,
 * and the calls themselves so many and no more. A call past either is
 * refused before its text is copied out.
 *
 * What a run hands back is bounded here too, since here is where it
 * leaves: the text a run settles to, and every text it handed back as
 * it ran by a function the wall was raised with for that, are together
 * as long as one text that may cross and no longer. A text past that is
 * not copied out, nothing after it is taken, and the crossing comes to
 * "too long" whatever else it came to. Handing back holds nothing of
 * the host's, so it is refused for no call that is out.
 */

import type { QuickJSContext, QuickJSDeferredPromise, QuickJSHandle, VmCallResult } from 'quickjs-emscripten-core';
import { MAX_MESSAGE_LENGTH, MAX_NAME_LENGTH } from '../most-kept';
import { plainText } from '../stranger-text';

/** What one crossing came to. */
export type Crossing =
  | { came: 'text'; text: string }
  /** It settled to a value that is no text. */
  | { came: 'no-text' }
  /** Its text is longer than may cross; none of it was copied out. */
  | { came: 'too-long' }
  | { came: 'threw'; name: string; message: string }
  /** It left a promise nothing in the engine will settle, with no call to its host out. */
  | { came: 'never-settles' }
  /** It was still waiting on its host when the wait was ended. */
  | { came: 'left-waiting' };

/** A function of the host a script may call: one text in; one text out, now or later. */
export type HostFunction = (text: string) => string | Promise<string>;

/** The host's functions, each by the name a script finds it under on the engine's global object. */
export type HostFunctions = Readonly<Record<string, HostFunction>>;

/** A function a run hands part of its result back by, as it runs: one text in, and nothing out. */
export type HandBack = (text: string) => void;

/** The functions a run hands back by, each by the name it is found under on the engine's global object. */
export type HandBacks = Readonly<Record<string, HandBack>>;

/** How long a crossing may wait on its host — its caller's to say. */
export interface WaitOnHost {
  /** Settles when the wait is over. */
  ends: Promise<void>;
  /**
   * Whether it is over already. Asked before every wait: a host that
   * answers without a pause would let nothing that `ends` hangs on fire.
   */
  over(): boolean;
}

export interface TextWall {
  /**
   * One text in, run as a script to where it settles; what it came to,
   * out. While it waits on an answer of its host the crossing waits
   * with it, for as long as `wait` lasts.
   */
  cross(text: string, wait: WaitOnHost): Promise<Crossing>;
}

/** The name a text carries in the engine's own traces. */
const TEXT_NAME = 'script';
const WALL_NAME = 'wall';

/** All a script learns of a call its host could not answer. */
export const HOST_CALL_FAILED = 'the host could not answer this call';
/** What a script is told when it hands a host function anything but one text that may cross. */
export const HOST_CALL_TAKES_A_TEXT = 'a call to the host takes one text, no longer than a run may hand back';
/** What a script is told when it hands back anything but one text. */
export const HAND_BACK_TAKES_A_TEXT = 'what a run hands back is one text';
/** What a script is told when the calls it has out are as many, or hold as much text, as may be out at once. */
export const HOST_HOLDS_TOO_MUCH = 'too much is out with the host at once: wait for an answer before the next call';

/**
 * The most calls that may be out at once. Measured, a call that is out
 * costs its host about 2.3 KB beside its text, so this many are held in
 * less than ten megabytes — where an engine left to fill its own memory
 * with them made its host hold seven times that memory.
 */
export const MOST_CALLS_OUT = 4096;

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

/** One call's answer, arrived on the host's side and not yet in the engine. `text` is absent when the host failed. */
interface Arrived {
  promised: QuickJSDeferredPromise;
  text?: string;
}

/**
 * The wall around one context. `maxChars` is the longest text that may
 * come out; `hostFunctions` are all of its host a script can call, and
 * `handBacks` all it hands back by as it runs. The context must be
 * fresh: the wall's reader is only as good as the built-ins it found.
 */
export function raiseTextWall(
  context: QuickJSContext,
  maxChars: number,
  hostFunctions: HostFunctions = {},
  handBacks: HandBacks = {},
): TextWall {
  const raised = context.evalCode(THROWN_READER, WALL_NAME, { type: 'global' });
  if (raised.error) {
    raised.error.dispose();
    throw new Error("the room's wall could not be raised");
  }
  const reader = raised.value;

  /** Answers that arrived while no crossing could take them in. */
  const arrived: Arrived[] = [];
  /** How many calls the engine made that no answer has arrived for. */
  let callsOut = 0;
  /** How long the texts are, together, that the host was handed and has not answered. */
  let charsOut = 0;
  /** How long the texts are, together, that the crossing under way handed back as it ran. */
  let handedBack = 0;
  /** Whether the crossing under way handed back more than may cross. Nothing past it was taken. */
  let handedBackTooMuch = false;
  let onArrival: (() => void) | undefined;
  /** What the wall's own side of a host call failed on; it ends the crossing it happened in. */
  let fault: { failure: unknown } | undefined;

  /** How long a value of the engine is, if it is a text. Nothing of it is copied. */
  function textLengthOf(value: QuickJSHandle): number | undefined {
    if (context.typeof(value) !== 'string') return undefined;
    return context.getProp(value, 'length').consume((held) => context.getNumber(held));
  }

  /** A value of the engine as the text a crossing settles to, if it is one that may still cross. */
  function textOf(value: QuickJSHandle): Crossing {
    const length = textLengthOf(value);
    if (length === undefined) return { came: 'no-text' };
    if (!(handedBack + length <= maxChars)) return { came: 'too-long' };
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

  function hostCallFailed(): QuickJSHandle {
    return context.newError({ name: 'Error', message: HOST_CALL_FAILED });
  }

  /** Notes that one answer arrived. Touches nothing of the engine: a crossing takes it in. */
  function arrive(answer: Arrived): void {
    arrived.push(answer);
    onArrival?.();
  }

  /** One call of a script's, answered at once or promised. Throws when the wall's own side fails. */
  function answerOf(call: HostFunction, given: QuickJSHandle | undefined): QuickJSHandle | VmCallResult<QuickJSHandle> {
    const length = given === undefined ? undefined : textLengthOf(given);
    if (given === undefined || length === undefined || !(length <= maxChars)) {
      return { error: context.newError({ name: 'TypeError', message: HOST_CALL_TAKES_A_TEXT }) };
    }
    if (callsOut >= MOST_CALLS_OUT || charsOut + length > maxChars) {
      return { error: context.newError({ name: 'Error', message: HOST_HOLDS_TOO_MUCH }) };
    }

    let answer: string | Promise<string>;
    try {
      answer = call(context.getString(given));
    } catch {
      return { error: hostCallFailed() };
    }
    if (typeof answer === 'string') return context.newString(answer);

    const promised = context.newPromise();
    callsOut += 1;
    charsOut += length;
    /** The host let go of the call's text: its answer, or its failure, is in. */
    const answered = (arrival: Arrived): void => {
      charsOut -= length;
      arrive(arrival);
    };
    Promise.resolve(answer).then(
      (text: unknown) => answered(typeof text === 'string' ? { promised, text } : { promised }),
      () => answered({ promised }),
    );
    return promised.handle;
  }

  /** One text a script hands back as it runs: taken while all it handed back may still cross. Throws when `take` does. */
  function takenBy(take: HandBack, given: QuickJSHandle | undefined): VmCallResult<QuickJSHandle> | undefined {
    const length = given === undefined ? undefined : textLengthOf(given);
    if (given === undefined || length === undefined) {
      return { error: context.newError({ name: 'TypeError', message: HAND_BACK_TAKES_A_TEXT }) };
    }
    if (handedBackTooMuch || !(handedBack + length <= maxChars)) {
      handedBackTooMuch = true;
      return undefined;
    }
    handedBack += length;
    take(context.getString(given));
    return undefined;
  }

  /** Puts one function on the engine's global object, under its name: `answer` is what a call to it comes to. */
  function handIn(
    name: string,
    answer: (given: QuickJSHandle | undefined) => QuickJSHandle | VmCallResult<QuickJSHandle> | undefined,
  ): void {
    context
      .newFunction(name, (given) => {
        try {
          return answer(given);
        } catch (failure) {
          // Thrown from here it would cross into the script in the host's own words.
          fault ??= { failure };
          return undefined;
        }
      })
      .consume((held) => context.setProp(context.global, name, held));
  }

  /** Settles, inside the engine, every promise whose answer arrived. */
  function takeIn(): void {
    for (let answer = arrived.shift(); answer !== undefined; answer = arrived.shift()) {
      callsOut -= 1;
      const { promised, text } = answer;
      if (text === undefined) hostCallFailed().consume(promised.reject);
      else context.newString(text).consume(promised.resolve);
    }
  }

  /** Whether an answer arrived before the wait was over. */
  async function awaited(wait: WaitOnHost): Promise<boolean> {
    if (wait.over()) return false;
    const arrival = new Promise<void>((resolve) => {
      onArrival = resolve;
    });
    try {
      return await Promise.race([arrival.then(() => true), wait.ends.then(() => false)]);
    } finally {
      onArrival = undefined;
    }
  }

  /** Where a run's value stands once every job queued so far has run; nothing while it is pending. */
  function standingOf(value: QuickJSHandle): Crossing | undefined {
    const jobs = context.runtime.executePendingJobs();
    if (jobs.error) return thrownOf(jobs.error);

    const state = context.getPromiseState(value);
    if (state.type === 'pending') return undefined;
    if (state.type === 'rejected') return thrownOf(state.error);
    // A value that is no promise is handed back as itself, and is the caller's to free.
    if (state.notAPromise) return textOf(value);
    return state.value.consume(textOf);
  }

  /** Where a run's value settles, waiting on its host for as long as a call is out and the wait lasts. */
  async function settledOf(value: QuickJSHandle, wait: WaitOnHost): Promise<Crossing> {
    for (;;) {
      takeIn();
      const standing = standingOf(value);
      if (fault !== undefined) throw fault.failure;
      if (standing !== undefined) return standing;
      // An answer arrives on the host's own turn, never while the engine ran: none is waiting here.
      if (callsOut === 0) return { came: 'never-settles' };
      if (!(await awaited(wait))) return { came: 'left-waiting' };
    }
  }

  /** What one text came to, once it was run to where it settles. */
  async function crossed(text: string, wait: WaitOnHost): Promise<Crossing> {
    const run = context.evalCode(text, TEXT_NAME, { type: 'global' });
    if (fault !== undefined) throw fault.failure;
    if (run.error) return thrownOf(run.error);
    const value = run.value;
    try {
      return await settledOf(value, wait);
    } finally {
      value.dispose();
    }
  }

  for (const [name, call] of Object.entries(hostFunctions)) handIn(name, (given) => answerOf(call, given));
  for (const [name, take] of Object.entries(handBacks)) handIn(name, (given) => takenBy(take, given));

  return {
    async cross(text, wait) {
      handedBack = 0;
      handedBackTooMuch = false;
      const crossing = await crossed(text, wait);
      // A wait that was ended is its caller's to read; anything else that handed back too much came to that.
      return handedBackTooMuch && crossing.came !== 'left-waiting' ? { came: 'too-long' } : crossing;
    },
  };
}
