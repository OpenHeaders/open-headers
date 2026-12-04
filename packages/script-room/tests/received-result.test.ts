import { describe, expect, it } from 'vitest';
import { ROOM_LIMITS } from '../src/limits';
import type { RoomResult } from '../src/protocol';
import {
  MAX_ASSERTIONS,
  MAX_CONSOLE_ARG_LENGTH,
  MAX_CONSOLE_ARGS,
  MAX_CONSOLE_LINES,
  MAX_MESSAGE_LENGTH,
  MAX_NAME_LENGTH,
  type ReceivedRoomResult,
  readRoomResult,
} from '../src/received-result';

const PLAIN: RoomResult = { succeeded: true, assertions: [], consoleLog: [] };
const NOTHING_LEFT_OUT = { assertions: 0, failedAssertions: 0, consoleLines: 0 };

function read(value: unknown): ReceivedRoomResult {
  return readRoomResult(JSON.stringify(value), ROOM_LIMITS);
}

function resultOf(value: unknown): RoomResult {
  const received = read(value);
  if (!received.ok) throw new Error(`not read: ${received.error}`);
  return received.result;
}

function refusalOf(received: ReceivedRoomResult): string {
  if (received.ok) throw new Error('read as a result');
  return received.error;
}

describe('a result that is one', () => {
  it('reads whole: its assertions and its console lines in their order', () => {
    const result: RoomResult = {
      succeeded: true,
      assertions: [
        { name: 'status is 200', passed: true, durationMs: 1 },
        { name: 'has a token', passed: false, message: 'expected undefined to be truthy' },
      ],
      consoleLog: [
        { level: 'log', args: ['hello', '{"a":1}'], timeMs: 0 },
        { level: 'error', args: ['oh no'], timeMs: 3 },
      ],
    };
    expect(read(result)).toEqual({ ok: true, result, leftOut: NOTHING_LEFT_OUT });
  });

  it("reads a request's mutation", () => {
    const mutation: RoomResult['mutation'] = {
      method: 'POST',
      url: 'https://api.openheaders.io/v1/users',
      headers: [{ key: 'X-Trace', value: 'abc' }],
      params: [{ key: 'page', value: '2' }],
      body: { type: 'json', content: '{"name":"John Doe"}' },
    };
    expect(resultOf({ ...PLAIN, mutation }).mutation).toEqual(mutation);
  });

  it.each<NonNullable<RoomResult['sessionMutation']>>([
    {
      kind: 'ws-connect',
      url: 'wss://api.openheaders.io/socket',
      headers: [{ key: 'X-Trace', value: 'abc' }],
      params: [{ key: 'room', value: '1' }],
      subprotocols: ['v2'],
    },
    { kind: 'ws-send', text: '{"ping":1}', eventName: 'ping', drop: true },
    {
      kind: 'mqtt-connect',
      clientId: 'device-1',
      username: 'john',
      password: 'secret',
      will: { topic: 'devices/1/gone', payloadBase64: 'Z29uZQ==', qos: 1, retain: true },
      subscriptions: [{ topicFilter: 'devices/#', qos: 2, noLocal: true, retainHandling: 1, subscriptionId: 7 }],
      userProperties: [{ key: 'region', value: 'eu' }],
    },
    { kind: 'mqtt-connect', will: null },
    {
      kind: 'mqtt-publish',
      topic: 'devices/1/state',
      payload: '{"on":true}',
      format: 'json',
      qos: 0,
      retain: false,
      properties: { responseTopic: 'devices/1/reply', messageExpiryInterval: 60, payloadFormatIndicator: true },
    },
    { kind: 'grpc-invoke', metadata: [{ key: 'x-trace', value: 'abc' }], messageText: '{"id":1}' },
  ])("reads a session's mutation: $kind", (sessionMutation) => {
    expect(resultOf({ ...PLAIN, sessionMutation }).sessionMutation).toEqual(sessionMutation);
  });

  it('keeps no key the schema does not name', () => {
    const result = resultOf({
      ...PLAIN,
      executionId: 'exec-of-another-run',
      durationMs: 1,
      mutation: { url: 'https://api.openheaders.io/', handle: { ptr: 1 } },
      assertions: [{ name: 'a', passed: true, extra: 'x' }],
    });
    expect(result).toEqual({
      succeeded: true,
      mutation: { url: 'https://api.openheaders.io/' },
      assertions: [{ name: 'a', passed: true }],
      consoleLog: [],
    });
  });

  it('did not succeed when it carries an error, whatever it says', () => {
    const result = resultOf({
      ...PLAIN,
      succeeded: true,
      error: { name: 'TypeError', message: 'x is not a function' },
    });
    expect(result.succeeded).toBe(false);
    expect(result.error).toEqual({ name: 'TypeError', message: 'x is not a function' });
  });

  it('takes nothing from a key named for the prototype', () => {
    const received = readRoomResult(
      '{"succeeded":true,"assertions":[],"consoleLog":[],"__proto__":{"polluted":true}}',
      ROOM_LIMITS,
    );
    expect(received).toEqual({ ok: true, result: PLAIN, leftOut: NOTHING_LEFT_OUT });
    expect(Object.getPrototypeOf(received.ok ? received.result : null)).toBe(Object.prototype);
    expect(Reflect.get({}, 'polluted')).toBeUndefined();
  });
});

describe('what a result carries is bounded', () => {
  it('keeps the most assertions a host holds and counts the rest', () => {
    const assertions = Array.from({ length: MAX_ASSERTIONS + 3 }, (_, i) => ({ name: `a${i}`, passed: true }));
    const received = read({ ...PLAIN, assertions });
    expect(received.ok && received.result.assertions).toHaveLength(MAX_ASSERTIONS);
    expect(received.ok && received.leftOut).toEqual({ assertions: 3, failedAssertions: 0, consoleLines: 0 });
  });

  it('counts how many of the assertions it did not keep had not passed, a value of no shape among them', () => {
    const kept = Array.from({ length: MAX_ASSERTIONS }, (_, i) => ({ name: `a${i}`, passed: i !== 4 }));
    const notKept = [
      { name: 'passed', passed: true },
      { name: 'failed', passed: false, message: 'expected 1 to be 2' },
      { name: 'says yes', passed: 'yes' },
      'no assertion at all',
      null,
      { name: 'passed too', passed: true },
    ];
    const received = read({ ...PLAIN, assertions: [...kept, ...notKept] });
    expect(received.ok && received.result.assertions).toHaveLength(MAX_ASSERTIONS);
    expect(received.ok && received.leftOut).toEqual({ assertions: 6, failedAssertions: 4, consoleLines: 0 });
  });

  it('keeps the most console lines a host holds and counts the rest', () => {
    const consoleLog = Array.from({ length: MAX_CONSOLE_LINES + 2 }, (_, i) => ({
      level: 'log',
      args: [`${i}`],
      timeMs: 0,
    }));
    const received = read({ ...PLAIN, consoleLog });
    expect(received.ok && received.result.consoleLog).toHaveLength(MAX_CONSOLE_LINES);
    expect(received.ok && received.leftOut).toEqual({ assertions: 0, failedAssertions: 0, consoleLines: 2 });
  });

  it('cuts a console line to its most arguments and each to its length', () => {
    const args = Array.from({ length: MAX_CONSOLE_ARGS + 4 }, () => 'x'.repeat(MAX_CONSOLE_ARG_LENGTH + 10));
    const [line] = resultOf({ ...PLAIN, consoleLog: [{ level: 'info', args, timeMs: 0 }] }).consoleLog;
    expect(line?.args).toHaveLength(MAX_CONSOLE_ARGS);
    expect(line?.args.every((arg) => arg.length === MAX_CONSOLE_ARG_LENGTH)).toBe(true);
  });

  it('cuts a name and a sentence to their lengths', () => {
    const long = 'n'.repeat(MAX_MESSAGE_LENGTH + MAX_NAME_LENGTH);
    const result = resultOf({
      ...PLAIN,
      error: { name: long, message: long, stack: long },
      assertions: [{ name: long, passed: false, message: long }],
    });
    expect(result.error?.name).toHaveLength(MAX_NAME_LENGTH);
    expect(result.error?.message).toHaveLength(MAX_MESSAGE_LENGTH);
    expect(result.assertions[0]?.name).toHaveLength(MAX_NAME_LENGTH);
    expect(result.assertions[0]?.message).toHaveLength(MAX_MESSAGE_LENGTH);
  });

  it('drops the control characters a surface would act on and keeps the tab and the line feed', () => {
    const result = resultOf({
      ...PLAIN,
      error: { name: 'Err\u001b[2J', message: 'gone\u0007\u009b' },
      assertions: [{ name: 'a\u0000b', passed: true }],
      consoleLog: [{ level: 'log', args: ['one\ttwo\nthree\r\u001b[31m'], timeMs: 0 }],
    });
    expect(result.error).toEqual({ name: 'Err[2J', message: 'gone' });
    expect(result.assertions[0]?.name).toBe('ab');
    expect(result.consoleLog[0]?.args).toEqual(['one\ttwo\nthree[31m']);
  });
});

describe('a text that is no result', () => {
  it('is refused past the length a run may hand back, before it is read', () => {
    const tooLong = `{"not json at all ${'x'.repeat(40)}`;
    expect(refusalOf(readRoomResult(tooLong, { resultChars: 20 }))).toBe(
      "the script's result is longer than a run may hand back (20 characters)",
    );
  });

  it('is refused when it cannot be read', () => {
    expect(refusalOf(readRoomResult('{"succeeded":', ROOM_LIMITS))).toBe("the script's result cannot be read");
    expect(refusalOf(readRoomResult('', ROOM_LIMITS))).toBe("the script's result cannot be read");
  });

  it.each([['null'], ['"a text"'], ['42'], ['true']])('is refused when it is no object: %s', (text) => {
    expect(refusalOf(readRoomResult(text, ROOM_LIMITS))).toBe("the script's result is not a result (at its top)");
  });

  it('is refused with where the reading stopped, and with no value of the text', () => {
    const refusal = refusalOf(
      read({ ...PLAIN, mutation: { body: { type: 'json', content: { secret: 'SECRET-MARKER' } } } }),
    );
    expect(refusal).toBe("the script's result is not a result (at mutation.body.content)");
    expect(refusal).not.toContain('SECRET-MARKER');
  });

  it("is refused for a session's mutation of a kind there is none of", () => {
    expect(refusalOf(read({ ...PLAIN, sessionMutation: { kind: 'ws-anything', url: 'wss://x' } }))).toBe(
      "the script's result is not a result (at sessionMutation.kind)",
    );
  });

  it('is refused for a list that is none, an assertion that says nothing, a level there is none of', () => {
    expect(refusalOf(read({ ...PLAIN, assertions: 'none' }))).toContain('(at assertions)');
    expect(refusalOf(read({ ...PLAIN, assertions: [{ name: 'a' }] }))).toContain('(at assertions.0.passed)');
    expect(refusalOf(read({ ...PLAIN, consoleLog: [{ level: 'shout', args: [], timeMs: 0 }] }))).toContain(
      '(at consoleLog.0.level)',
    );
  });

  it('is refused for a time that is no time', () => {
    const line = (timeMs: string): string =>
      `{"succeeded":true,"assertions":[],"consoleLog":[{"level":"log","args":[],"timeMs":${timeMs}}]}`;
    expect(refusalOf(readRoomResult(line('-1'), ROOM_LIMITS))).toContain('(at consoleLog.0.timeMs)');
    expect(refusalOf(readRoomResult(line('1e999'), ROOM_LIMITS))).toContain('(at consoleLog.0.timeMs)');
  });

  it('is an answer and never a throw, however deep it nests', () => {
    const depth = 200_000;
    const nested = `${'['.repeat(depth)}${']'.repeat(depth)}`;
    expect(readRoomResult(nested, ROOM_LIMITS).ok).toBe(false);
    expect(readRoomResult(`{"succeeded":true,"assertions":${nested},"consoleLog":[]}`, ROOM_LIMITS).ok).toBe(false);
  });
});
