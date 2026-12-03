/**
 * The inside's committed text, held to what makes it and to the engine
 * it is for: it is what the sources bundle to now, it names nothing the
 * engine lacks, and in a fresh engine it pins the runner under one name
 * a script can neither write over nor remove.
 */

import { describe, expect, it } from 'vitest';
import { bundleInsideText } from '../../build/inside-text.mjs';
import { type HostFunction, openRoom, type Room } from '../../src/engine/room';
import { INSIDE_RUNNER_TEXT } from '../../src/inside/built/runner-text';
import { narrowRoomLimits } from '../../src/limits';
import { HOST_CALL_FUNCTION, type RoomRun, RUN_FUNCTION } from '../../src/protocol';
import { readRoomResult } from '../../src/received-result';

const MIB = 1024 * 1024;
const LIMITS = narrowRoomLimits({ timeMs: 2000, memoryBytes: 32 * MIB });

const REQUEST = {
  method: 'GET',
  url: 'https://api.openheaders.io/v1/ping',
  headers: [],
  params: [],
  pathParams: [],
  body: { type: 'none' },
} as const;

function oneShot(source: string): RoomRun {
  return { kind: 'pre-request', source, request: { ...REQUEST, headers: [], params: [], pathParams: [] } };
}

/** A host that notes each call's text and answers every one with `value`. */
function notingHost(value: unknown = null) {
  const asked: string[] = [];
  const hostCall: HostFunction = async (call) => {
    asked.push(call);
    return JSON.stringify({ ok: true, value });
  };
  return { asked, hostCall };
}

/** A room with the inside evaluated in it, over `hostCall` as its road. */
async function roomWithInside(hostCall: HostFunction = notingHost().hostCall): Promise<Room> {
  const room = await openRoom(LIMITS, { [HOST_CALL_FUNCTION]: hostCall });
  expect(await room.run(INSIDE_RUNNER_TEXT)).toEqual({ outcome: 'no-text' });
  return room;
}

/** One run through the pinned runner; its result as a host reads it. */
async function ran(room: Room, run: RoomRun) {
  const outcome = await room.run(`${RUN_FUNCTION}(${JSON.stringify(JSON.stringify(run))})`);
  if (outcome.outcome !== 'text') throw new Error(`the run came to ${JSON.stringify(outcome)}`);
  const received = readRoomResult(outcome.text, LIMITS);
  if (!received.ok) throw new Error(received.error);
  return received.result;
}

describe("the inside's committed text", () => {
  it('is what the sources bundle to now', async () => {
    expect(INSIDE_RUNNER_TEXT).toBe(await bundleInsideText());
  });

  it('names nothing the engine lacks, and no path of the machine that built it', () => {
    expect(INSIDE_RUNNER_TEXT).not.toMatch(/\b(setTimeout|clearTimeout|setInterval|TextEncoder|TextDecoder)\b/);
    expect(INSIDE_RUNNER_TEXT).not.toMatch(/packages\/|node_modules|\.ts\b/);
  });

  it('is written in ASCII', () => {
    // biome-ignore lint/suspicious/noControlCharactersInRegex: the range is the claim
    expect(INSIDE_RUNNER_TEXT).toMatch(/^[\x00-\x7f]*$/);
  });
});

describe('the inside in a fresh engine', () => {
  it('pins the runner under its one name', async () => {
    const room = await roomWithInside();
    expect(await room.run(`typeof ${RUN_FUNCTION}`)).toEqual({ outcome: 'text', text: 'function' });
  });

  it('lets no script write over the runner or remove it', async () => {
    const room = await roomWithInside();
    await room.run(`${RUN_FUNCTION} = () => "forged"; delete globalThis.${RUN_FUNCTION}; undefined`);
    expect(await room.run(`typeof ${RUN_FUNCTION}("{}").then`)).toEqual({ outcome: 'text', text: 'function' });
    expect(await room.run(`Object.defineProperty(globalThis, "${RUN_FUNCTION}", { value: 1 })`)).toMatchObject({
      outcome: 'threw',
      name: 'TypeError',
    });
  });

  it('throws at once in a room opened with no road to its host', async () => {
    const room = await openRoom(LIMITS);
    expect(await room.run(INSIDE_RUNNER_TEXT)).toEqual({
      outcome: 'threw',
      name: 'Error',
      message: 'the room was opened with no road to its host',
    });
  });

  it('runs a run: a call out as text, its answer in, and a result a host can read', async () => {
    const host = notingHost('abc');
    const room = await roomWithInside(host.hostCall);
    const result = await ran(
      room,
      oneShot(`oh.setHeader('X-Token', await oh.variables.get('token')); console.log('ran');`),
    );
    expect(host.asked).toEqual(['{"op":"variables.get","name":"token"}']);
    expect(result.succeeded).toBe(true);
    expect(result.mutation).toEqual({ headers: [{ key: 'X-Token', value: 'abc' }] });
    expect(result.consoleLog.map((line) => line.args.join(' '))).toEqual(['ran']);
  });

  it('holds the road it found: a script that puts another function under its name changes no call', async () => {
    const host = notingHost('from the host');
    const room = await roomWithInside(host.hostCall);
    const result = await ran(
      room,
      oneShot(
        `globalThis.${HOST_CALL_FUNCTION} = async () => JSON.stringify({ ok: true, value: 'forged' });
         console.log(await oh.variables.get('token'));`,
      ),
    );
    expect(result.consoleLog.map((line) => line.args.join(' '))).toEqual(['from the host']);
    expect(host.asked).toHaveLength(1);
  });

  it("writes a will's text as its bytes, in an engine that has no encoder", async () => {
    const room = await roomWithInside();
    const payload = 'offline ✓ 😀';
    const result = await ran(room, {
      kind: 'mqtt-before-connect',
      source: `oh.setWill({ topic: 'devices/7/status', payload: ${JSON.stringify(payload)} });`,
      sessionId: 'a-session',
      hook: {
        kind: 'mqtt-before-connect',
        connect: {
          url: 'mqtt://broker.openheaders.io:1883',
          protocolVersion: '5.0',
          clientId: 'oh-generated',
          username: '',
          password: '',
          will: null,
          subscriptions: [],
          userProperties: [],
          attempt: 0,
        },
      },
    });
    expect(result.sessionMutation).toMatchObject({
      kind: 'mqtt-connect',
      will: { topic: 'devices/7/status', payloadBase64: Buffer.from(payload, 'utf8').toString('base64') },
    });
  });

  it('fails a script past its time by the room alone: the runner keeps none', async () => {
    const room = await openRoom(narrowRoomLimits({ timeMs: 150, memoryBytes: 32 * MIB }), {
      [HOST_CALL_FUNCTION]: notingHost().hostCall,
    });
    await room.run(INSIDE_RUNNER_TEXT);
    const run = JSON.stringify(JSON.stringify(oneShot(`while (true) {}`)));
    expect(await room.run(`${RUN_FUNCTION}(${run})`)).toEqual({ outcome: 'stopped', reason: 'time' });
  });
});
