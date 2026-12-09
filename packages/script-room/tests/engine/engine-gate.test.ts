/**
 * The engine's gate alone, over functions of the case's own: a call
 * passes while nothing must end; once the engine must end, a call out
 * is neither made nor returned from, and nothing goes in again.
 */

import { describe, expect, it } from 'vitest';
import { EngineEnded, engineGate } from '../../src/engine/engine-gate';

/** A gate the case ends by its own hand, and how often it was asked. */
function handEndedGate() {
  const asked = { times: 0 };
  let mustEnd = false;
  const gate = engineGate(() => {
    asked.times += 1;
    return mustEnd;
  });
  return {
    gate,
    asked,
    end() {
      mustEnd = true;
    },
    relent() {
      mustEnd = false;
    },
  };
}

type Called = (...args: unknown[]) => unknown;

function isCalled(value: unknown): value is Called {
  return typeof value === 'function';
}

/** The function `given` holds under `name`, as the gate handed it back. */
function behind(given: Record<string, unknown>, name: string): Called {
  const held = given[name];
  if (!isCalled(held)) throw new Error(`${name} is no function behind the gate`);
  return held;
}

describe('a call out of the engine', () => {
  it('is made with what it was handed and answers what the host answered, while nothing must end', () => {
    const { gate } = handEndedGate();
    const imports = gate.imports({ env: { add: (one: number, other: number) => one + other } });
    expect(behind(imports.env ?? {}, 'add')(2, 3)).toBe(5);
  });

  it('is not made once the engine must end', () => {
    const ending = handEndedGate();
    let made = 0;
    const imports = ending.gate.imports({ env: { call: () => (made += 1) } });
    ending.end();
    expect(() => behind(imports.env ?? {}, 'call')()).toThrow(EngineEnded);
    expect(made).toBe(0);
  });

  it('is not returned from when the engine must end by the time the host answered', () => {
    const ending = handEndedGate();
    const imports = ending.gate.imports({
      env: {
        call: () => {
          ending.end();
          return 'answered';
        },
      },
    });
    expect(() => behind(imports.env ?? {}, 'call')()).toThrow(EngineEnded);
  });

  it('asks whether the engine must end before and after it', () => {
    const ending = handEndedGate();
    const imports = ending.gate.imports({ env: { call: () => 0 } });
    behind(imports.env ?? {}, 'call')();
    expect(ending.asked.times).toBe(2);
  });

  it('lets what is no function through as it was', () => {
    const memory = new WebAssembly.Memory({ initial: 1 });
    const imports = handEndedGate().gate.imports({ env: { memory, start: 1024 } });
    expect(imports.env?.memory).toBe(memory);
    expect(imports.env?.start).toBe(1024);
  });
});

describe('a call into the engine', () => {
  it('is made while the engine has not ended, and asks nothing', () => {
    const ending = handEndedGate();
    const exports = ending.gate.exports({ double: (value: number) => value * 2 });
    expect(behind(exports, 'double')(21)).toBe(42);
    expect(ending.asked.times).toBe(0);
  });

  it('is made though the engine must end, until a call out has ended it', () => {
    const ending = handEndedGate();
    const exports = ending.gate.exports({ run: () => 'ran' });
    ending.end();
    expect(behind(exports, 'run')()).toBe('ran');
  });

  it('is never made again once a call out ended the engine, whatever is said afterwards', () => {
    const ending = handEndedGate();
    let entered = 0;
    const imports = ending.gate.imports({ env: { call: () => 0 } });
    const exports = ending.gate.exports({ run: () => (entered += 1) });

    ending.end();
    expect(() => behind(imports.env ?? {}, 'call')()).toThrow(EngineEnded);
    ending.relent();

    expect(() => behind(exports, 'run')()).toThrow(EngineEnded);
    expect(() => behind(imports.env ?? {}, 'call')()).toThrow(EngineEnded);
    expect(entered).toBe(0);
  });
});
