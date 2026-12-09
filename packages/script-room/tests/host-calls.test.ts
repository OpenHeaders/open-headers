/**
 * The host's side of a script's calls, behind a real room: whose call
 * it is, is the host's word; a call is read as a stranger's text; a run
 * makes so many and no more; and a host that fails says nothing of
 * itself.
 */

import type { ScriptHostRequest, ScriptHostResponse } from '@openheaders/core/scripts';
import { describe, expect, it } from 'vitest';
import { openRoom, type Room } from '../src/engine/room';
import { HOST_CALL_FAILED } from '../src/engine/text-wall';
import {
  type CallingRun,
  type HostCalls,
  hostCalls,
  NO_RUN_REFUSAL,
  NOT_A_SESSION_REFUSAL,
  tooManyCallsRefusal,
  UNREADABLE_CALL_REFUSAL,
} from '../src/host-calls';
import { narrowRoomLimits } from '../src/limits';
import type { RoomHostAnswer, RoomHostCall } from '../src/protocol';

const MIB = 1024 * 1024;
const LIMITS = narrowRoomLimits({ timeMs: 2000, memoryBytes: 32 * MIB });

const RUN: CallingRun = { executionId: 'exec-1' };
const SESSION_RUN: CallingRun = { executionId: 'exec-2', sessionId: 'session-of-the-host' };

type Answer = (request: ScriptHostRequest) => Promise<ScriptHostResponse> | ScriptHostResponse;

/** A host that notes every request it was asked and answers each with its op, unless told otherwise. */
function notingHost(answer: Answer = (request) => ({ ...idsOf(request), ok: true, value: `answered ${request.op}` })) {
  const asked: ScriptHostRequest[] = [];
  return {
    asked,
    async answerer(request: ScriptHostRequest): Promise<ScriptHostResponse> {
      asked.push(request);
      return answer(request);
    },
  };
}

function idsOf(request: ScriptHostRequest): { executionId: string; rpcId: string } {
  return { executionId: request.executionId, rpcId: request.rpcId };
}

interface CallingRoom {
  calls: HostCalls;
  room: Room;
}

async function roomOver(
  answerer: (request: ScriptHostRequest) => Promise<ScriptHostResponse>,
  most = LIMITS.hostCalls,
) {
  const calls = hostCalls(answerer, { hostCalls: most });
  const callingRoom: CallingRoom = { calls, room: await openRoom(LIMITS, calls.functions) };
  return callingRoom;
}

/** One call made with `text` by a script, and the answer it read. */
async function answerTo({ room }: CallingRoom, text: string): Promise<RoomHostAnswer> {
  const outcome = await room.run(`hostCall(${JSON.stringify(text)})`);
  if (outcome.outcome !== 'text') throw new Error(`the call came to ${JSON.stringify(outcome)}`);
  return JSON.parse(outcome.text);
}

function called(callingRoom: CallingRoom, call: RoomHostCall | Record<string, unknown>): Promise<RoomHostAnswer> {
  return answerTo(callingRoom, JSON.stringify(call));
}

const REQUEST = {
  method: 'POST',
  url: 'https://api.openheaders.io/users',
  headers: [{ key: 'Accept', value: 'application/json' }],
  params: [],
  pathParams: [],
  body: { type: 'none' },
} as const;

describe('a call to the host', () => {
  it('reaches the host as a request of the run whose turn it is, and its answer comes back', async () => {
    const host = notingHost();
    const callingRoom = await roomOver(host.answerer);
    callingRoom.calls.runBegins(RUN);

    expect(await called(callingRoom, { op: 'variables.get', name: 'token' })).toEqual({
      ok: true,
      value: 'answered variables.get',
    });
    expect(host.asked).toEqual([{ executionId: 'exec-1', rpcId: 'exec-1:1', op: 'variables.get', name: 'token' }]);
  });

  it.each<[RoomHostCall]>([
    [{ op: 'variables.get', name: 'token' }],
    [{ op: 'variables.set', name: 'token', value: 'abc' }],
    [{ op: 'vault.get', ref: 'api-key' }],
    [{ op: 'sendRequest', request: { ...REQUEST, headers: [...REQUEST.headers], params: [], pathParams: [] } }],
  ])('carries $op as written', async (call) => {
    const host = notingHost();
    const callingRoom = await roomOver(host.answerer);
    callingRoom.calls.runBegins(RUN);
    await called(callingRoom, call);
    expect(host.asked).toEqual([{ ...call, executionId: 'exec-1', rpcId: 'exec-1:1' }]);
  });

  it('gives each call of a run its own id, and a new run its own count', async () => {
    const host = notingHost();
    const callingRoom = await roomOver(host.answerer);
    callingRoom.calls.runBegins(RUN);
    await called(callingRoom, { op: 'vault.get', ref: 'a' });
    await called(callingRoom, { op: 'vault.get', ref: 'b' });
    callingRoom.calls.runBegins({ executionId: 'exec-9' });
    await called(callingRoom, { op: 'vault.get', ref: 'c' });
    expect(host.asked.map((request) => request.rpcId)).toEqual(['exec-1:1', 'exec-1:2', 'exec-9:1']);
  });

  it('is refused while no run has begun, and the host is not asked', async () => {
    const host = notingHost();
    const callingRoom = await roomOver(host.answerer);
    expect(await called(callingRoom, { op: 'vault.get', ref: 'a' })).toEqual({ ok: false, error: NO_RUN_REFUSAL });
    expect(host.asked).toEqual([]);
  });
});

describe("whose call it is, is the host's word", () => {
  it('never reads an id from the text: the run, the call and the session a script names are dropped', async () => {
    const host = notingHost();
    const callingRoom = await roomOver(host.answerer);
    callingRoom.calls.runBegins(SESSION_RUN);
    await called(callingRoom, {
      op: 'session.send',
      messageText: 'hello',
      executionId: 'another-run',
      rpcId: 'another-call',
      sessionId: 'another-session',
    });
    expect(host.asked).toEqual([
      {
        executionId: 'exec-2',
        rpcId: 'exec-2:1',
        op: 'session.send',
        sessionId: 'session-of-the-host',
        messageText: 'hello',
      },
    ]);
  });

  it("writes into the run's own session, for a send and for a publish", async () => {
    const host = notingHost();
    const callingRoom = await roomOver(host.answerer);
    callingRoom.calls.runBegins(SESSION_RUN);
    await called(callingRoom, {
      op: 'session.send',
      messageText: '["a"]',
      socketio: { eventName: 'chat', expectAck: true },
    });
    await called(callingRoom, { op: 'session.publish', message: { topic: 'a/b', payload: 'p', qos: 1 } });
    expect(host.asked.map((request) => ('sessionId' in request ? request.sessionId : undefined))).toEqual([
      'session-of-the-host',
      'session-of-the-host',
    ]);
    expect(host.asked[1]).toMatchObject({ op: 'session.publish', message: { topic: 'a/b', payload: 'p', qos: 1 } });
  });

  it.each<[RoomHostCall]>([
    [{ op: 'session.send', messageText: 'hello' }],
    [{ op: 'session.publish', message: { topic: 'a/b', payload: 'p' } }],
  ])('refuses $op from a run that is no hook of a session, whatever session it names', async (call) => {
    const host = notingHost();
    const callingRoom = await roomOver(host.answerer);
    callingRoom.calls.runBegins(RUN);
    expect(await called(callingRoom, { ...call, sessionId: 'a-live-session-of-someone' })).toEqual({
      ok: false,
      error: NOT_A_SESSION_REFUSAL,
    });
    expect(host.asked).toEqual([]);
  });
});

describe("a call is a stranger's text", () => {
  it.each([
    ['is no data at all', 'not json', UNREADABLE_CALL_REFUSAL],
    ['is a number', '42', 'this is not a call the host knows (at its top)'],
    ['is a list', '[]', 'this is not a call the host knows (at op)'],
    ['names no op', '{"name":"token"}', 'this is not a call the host knows (at op)'],
    ['names an op the host has not', '{"op":"process.exit"}', 'this is not a call the host knows (at op)'],
    ['lacks a field', '{"op":"variables.set","name":"a"}', 'this is not a call the host knows (at value)'],
    ['holds a field of another kind', '{"op":"vault.get","ref":{"a":1}}', 'this is not a call the host knows (at ref)'],
    [
      'holds a request of another shape',
      '{"op":"sendRequest","request":{"method":"GET","url":"https://api.openheaders.io","headers":[{"key":1}]}}',
      'this is not a call the host knows (at request.headers.0.key)',
    ],
  ])('one that %s is refused in one sentence, and the host is not asked', async (_name, text, error) => {
    const host = notingHost();
    const callingRoom = await roomOver(host.answerer);
    callingRoom.calls.runBegins(RUN);
    expect(await answerTo(callingRoom, text)).toEqual({ ok: false, error });
    expect(host.asked).toEqual([]);
  });

  it('never says a value of the text in its refusal', async () => {
    const callingRoom = await roomOver(notingHost().answerer);
    callingRoom.calls.runBegins(RUN);
    const answer = await answerTo(callingRoom, '{"op":"vault.get","ref":["a secret the script wrote"]}');
    expect(answer).toMatchObject({ ok: false });
    expect(JSON.stringify(answer)).not.toContain('secret');
  });

  it('never hands the host a key the schema does not name', async () => {
    const host = notingHost();
    const callingRoom = await roomOver(host.answerer);
    callingRoom.calls.runBegins(RUN);
    await answerTo(
      callingRoom,
      '{"op":"variables.get","name":"token","scope":"vault","__proto__":{"admin":true},"constructor":{"x":1}}',
    );
    expect(host.asked).toEqual([{ executionId: 'exec-1', rpcId: 'exec-1:1', op: 'variables.get', name: 'token' }]);
    expect(Object.keys(host.asked[0] ?? {}).sort()).toEqual(['executionId', 'name', 'op', 'rpcId']);
  });
});

describe('a run makes so many calls and no more', () => {
  it('refuses the calls past the most, before the host does any work for them', async () => {
    const host = notingHost();
    const callingRoom = await roomOver(host.answerer, 3);
    callingRoom.calls.runBegins(RUN);
    const outcome = await callingRoom.room.run(`
      Promise.all(Array.from({ length: 50 }, () => hostCall('{"op":"vault.get","ref":"a"}')))
        .then((answers) => answers.filter((answer) => JSON.parse(answer).ok).length + " of " + answers.length)
    `);
    expect(outcome).toEqual({ outcome: 'text', text: '3 of 50' });
    expect(host.asked).toHaveLength(3);
    expect(await called(callingRoom, { op: 'vault.get', ref: 'a' })).toEqual({
      ok: false,
      error: tooManyCallsRefusal(3),
    });
  });

  it('counts a call that could not be read', async () => {
    const host = notingHost();
    const callingRoom = await roomOver(host.answerer, 2);
    callingRoom.calls.runBegins(RUN);
    await answerTo(callingRoom, 'not json');
    await answerTo(callingRoom, 'not json');
    expect(await called(callingRoom, { op: 'vault.get', ref: 'a' })).toEqual({
      ok: false,
      error: tooManyCallsRefusal(2),
    });
    expect(host.asked).toEqual([]);
  });

  it('gives the next run its whole count', async () => {
    const host = notingHost();
    const callingRoom = await roomOver(host.answerer, 1);
    callingRoom.calls.runBegins(RUN);
    await called(callingRoom, { op: 'vault.get', ref: 'a' });
    expect(await called(callingRoom, { op: 'vault.get', ref: 'a' })).toMatchObject({ ok: false });
    callingRoom.calls.runBegins({ executionId: 'exec-9' });
    expect(await called(callingRoom, { op: 'vault.get', ref: 'a' })).toMatchObject({ ok: true });
  });
});

describe('what the host answers', () => {
  it("crosses as the answerer's own refusal, cut and made plain", async () => {
    const host = notingHost((request) => ({
      ...idsOf(request),
      ok: false,
      error: `oh.vault.get: no entry\u001b[2J named so\r${'!'.repeat(5000)}`,
    }));
    const callingRoom = await roomOver(host.answerer);
    callingRoom.calls.runBegins(RUN);
    const answer = await called(callingRoom, { op: 'vault.get', ref: 'a' });
    expect(answer).toMatchObject({
      ok: false,
      error: expect.stringMatching(/^oh\.vault\.get: no entry\[2J named so!+$/),
    });
    if (!answer.ok) expect(answer.error.length).toBeLessThanOrEqual(2000);
  });

  it('crosses as data: a response, a null, a result of a session', async () => {
    const response = { status: 200, statusText: 'OK', url: REQUEST.url, headers: [], body: '{"id":1}', durationMs: 12 };
    const values: unknown[] = [response, null, { success: false, error: 'the session is closed' }];
    const host = notingHost((request) => ({ ...idsOf(request), ok: true, value: values.shift() }));
    const callingRoom = await roomOver(host.answerer);
    callingRoom.calls.runBegins(RUN);
    expect(await called(callingRoom, { op: 'vault.get', ref: 'a' })).toEqual({ ok: true, value: response });
    expect(await called(callingRoom, { op: 'vault.get', ref: 'a' })).toEqual({ ok: true, value: null });
    expect(await called(callingRoom, { op: 'vault.get', ref: 'a' })).toEqual({
      ok: true,
      value: { success: false, error: 'the session is closed' },
    });
  });
});

describe('a host that fails', () => {
  const HOST_WORDS = 'SQLITE_BUSY: database is locked (/Users/someone/Library/app/vault.db)';
  const CAUGHT = `hostCall('{"op":"vault.get","ref":"a"}').then(String, (error) => error.name + ": " + error.message)`;
  const ONE_SENTENCE = { outcome: 'text', text: `Error: ${HOST_CALL_FAILED}` };

  it.each<[string, Answer]>([
    [
      'whose answerer throws',
      () => {
        throw new Error(HOST_WORDS);
      },
    ],
    ['whose answerer rejects', () => Promise.reject(new Error(HOST_WORDS))],
    [
      'whose answer cannot be written as text',
      (request) => {
        const circular: { self?: unknown } = {};
        circular.self = circular;
        return { ...idsOf(request), ok: true, value: circular };
      },
    ],
  ])("%s tells the script the wall's one sentence, none of its own words", async (_name, answer) => {
    const callingRoom = await roomOver(notingHost(answer).answerer);
    callingRoom.calls.runBegins(RUN);
    expect(await callingRoom.room.run(CAUGHT)).toEqual(ONE_SENTENCE);
    expect(await callingRoom.room.run('"still open"')).toEqual({ outcome: 'text', text: 'still open' });
  });
});
