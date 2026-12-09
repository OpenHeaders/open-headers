/**
 * The text a run hands back at its end, read as a stranger's: whether
 * it succeeded, what it failed on and what it changed. Its two lists
 * are not in it (`./run-keeper.test` holds how those are read).
 */

import { describe, expect, it } from 'vitest';
import { ROOM_LIMITS } from '../src/limits';
import { MAX_MESSAGE_LENGTH, MAX_NAME_LENGTH, MAX_STACK_LENGTH } from '../src/most-kept';
import type { RoomHandedBack } from '../src/protocol';
import { type ReceivedRoomResult, readRoomResult } from '../src/received-result';

const PLAIN: RoomHandedBack = { succeeded: true };

function read(value: unknown): ReceivedRoomResult {
  return readRoomResult(JSON.stringify(value), ROOM_LIMITS);
}

function resultOf(value: unknown): RoomHandedBack {
  const received = read(value);
  if (!received.ok) throw new Error(`not read: ${received.error}`);
  return received.result;
}

function refusalOf(received: ReceivedRoomResult): string {
  if (received.ok) throw new Error('read as a result');
  return received.error;
}

describe('a result that is one', () => {
  it('reads whole: that it failed, and on what', () => {
    const result: RoomHandedBack = {
      succeeded: false,
      error: { name: 'TypeError', message: 'x is not a function', stack: 'TypeError: x is not a function\n    at run' },
    };
    expect(read(result)).toEqual({ ok: true, result });
  });

  it("reads a request's mutation", () => {
    const mutation: RoomHandedBack['mutation'] = {
      method: 'POST',
      url: 'https://api.openheaders.io/v1/users',
      headers: [{ key: 'X-Trace', value: 'abc' }],
      params: [{ key: 'page', value: '2' }],
      body: { type: 'json', content: '{"name":"John Doe"}' },
    };
    expect(resultOf({ ...PLAIN, mutation }).mutation).toEqual(mutation);
  });

  it.each<NonNullable<RoomHandedBack['sessionMutation']>>([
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
    });
    expect(result).toEqual({ succeeded: true, mutation: { url: 'https://api.openheaders.io/' } });
  });

  it('keeps neither list a text carries all the same: what a run made was said as it made it', () => {
    const result = resultOf({
      ...PLAIN,
      assertions: [{ name: 'all is well', passed: true }],
      consoleLog: [{ level: 'log', args: ['a line of the text'], timeMs: 0 }],
    });
    expect(result).toEqual({ succeeded: true });
    // Whatever stands under the two names is not read, so it makes no text a result that is none.
    expect(read({ ...PLAIN, assertions: 'none', consoleLog: 7 })).toEqual({ ok: true, result: PLAIN });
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
    const received = readRoomResult('{"succeeded":true,"__proto__":{"polluted":true}}', ROOM_LIMITS);
    expect(received).toEqual({ ok: true, result: PLAIN });
    expect(Object.getPrototypeOf(received.ok ? received.result : null)).toBe(Object.prototype);
    expect(Reflect.get({}, 'polluted')).toBeUndefined();
  });
});

describe('what a result carries is bounded', () => {
  it("cuts a failure's name, sentence and trace to their lengths", () => {
    const long = 'n'.repeat(MAX_STACK_LENGTH + MAX_MESSAGE_LENGTH + MAX_NAME_LENGTH);
    const result = resultOf({ ...PLAIN, error: { name: long, message: long, stack: long } });
    expect(result.error?.name).toHaveLength(MAX_NAME_LENGTH);
    expect(result.error?.message).toHaveLength(MAX_MESSAGE_LENGTH);
    expect(result.error?.stack).toHaveLength(MAX_STACK_LENGTH);
  });

  it('drops the control characters a surface would act on and keeps the tab and the line feed', () => {
    const result = resultOf({
      ...PLAIN,
      error: { name: 'Err\u001b[2J', message: 'gone\u0007\u009b', stack: 'one\ttwo\nthree\r\u001b[31m' },
    });
    expect(result.error).toEqual({ name: 'Err[2J', message: 'gone', stack: 'one\ttwo\nthree[31m' });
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

  it('is refused when it does not say whether it succeeded, or says it in another shape', () => {
    expect(refusalOf(read({}))).toBe("the script's result is not a result (at succeeded)");
    expect(refusalOf(read({ succeeded: 'yes' }))).toBe("the script's result is not a result (at succeeded)");
    expect(refusalOf(read({ ...PLAIN, error: { name: 'E' } }))).toBe(
      "the script's result is not a result (at error.message)",
    );
  });

  it('is an answer and never a throw, however deep it nests', () => {
    const depth = 200_000;
    const nested = `${'['.repeat(depth)}${']'.repeat(depth)}`;
    expect(readRoomResult(nested, ROOM_LIMITS).ok).toBe(false);
    expect(readRoomResult(`{"succeeded":true,"error":${nested}}`, ROOM_LIMITS).ok).toBe(false);
  });
});
