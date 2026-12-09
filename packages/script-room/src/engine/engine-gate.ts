/**
 * The engine's gate — how a room ends its engine for certain.
 *
 * An engine runs on its host's own thread, and a stop that is thrown
 * INTO it is only as sure as the engine's power to throw it: an engine
 * with no memory left cannot make the error it would stop with, throws
 * `null` in its place, and any `catch` of a script takes that — the
 * stop its own interrupt raises among them. So a room ends its engine
 * from outside. Every function of the host the compiled file calls,
 * and every function of the file its host calls, passes this gate.
 * When the room says the engine must end (`mustEnd`, asked before and
 * after each call out of the engine), the gate throws in the host's own
 * language: no frame of the compiled file can catch that, so all of
 * them are left where they stood and the engine's run ends there.
 *
 * An engine ended this way is not whole — it was left in the middle of
 * a step — so from then on the gate lets nothing into it, and nothing
 * back from a call it still had out.
 *
 * What the gate cannot end is a stretch of the engine's own code that
 * calls nothing of its host: one long built-in. The host's own kill
 * stays behind for that.
 */

/** What the gate throws once the engine has ended. No script reads it: no frame of the engine catches it. */
export class EngineEnded extends Error {
  constructor() {
    super('the engine was ended');
    this.name = 'EngineEnded';
  }
}

export interface EngineGate {
  /** What the compiled file calls of its host, each function behind the gate. */
  imports(given: WebAssembly.Imports): WebAssembly.Imports;
  /** What the host calls of the compiled file, each function behind the gate. */
  exports(given: WebAssembly.Exports): WebAssembly.Exports;
}

type Call = (args: unknown[]) => unknown;
type Gated = (...args: unknown[]) => unknown;

/** `value` as something to call, when it is a function. */
function callOf(value: unknown): Call | undefined {
  return typeof value === 'function' ? (args) => Reflect.apply(value, undefined, args) : undefined;
}

/** `given` with every function in it behind `gated`, and whatever is no function as it was. */
function eachBehind<Value>(given: Record<string, Value>, gated: (call: Call) => Value): Record<string, Value> {
  return Object.fromEntries(
    Object.entries(given).map(([name, value]) => {
      const call = callOf(value);
      return [name, call === undefined ? value : gated(call)];
    }),
  );
}

/** The gate of one engine, which ends when `mustEnd` first says so. */
export function engineGate(mustEnd: () => boolean): EngineGate {
  let ended = false;

  function holdIfEnded(): void {
    ended ||= mustEnd();
    if (ended) throw new EngineEnded();
  }

  /** A call out of the engine: not made once it must end, and not returned from either. */
  function outward(call: Call): Gated {
    return (...args) => {
      holdIfEnded();
      const answer = call(args);
      holdIfEnded();
      return answer;
    };
  }

  /** A call into the engine: none once it has ended. */
  function inward(call: Call): Gated {
    return (...args) => {
      if (ended) throw new EngineEnded();
      return call(args);
    };
  }

  return {
    imports: (given) =>
      Object.fromEntries(
        Object.entries(given).map(([module, values]) => [module, eachBehind<WebAssembly.ImportValue>(values, outward)]),
      ),
    exports: (given) => eachBehind<WebAssembly.ExportValue>(given, inward),
  };
}
