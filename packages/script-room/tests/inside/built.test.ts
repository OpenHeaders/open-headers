/**
 * The inside's committed text, held to what makes it and to the engine
 * it is for: it is what the sources bundle to now, it names nothing the
 * engine lacks, and in a fresh engine it pins the runner under one name
 * a script can neither write over nor remove.
 */

import { describe, expect, it } from 'vitest';
import { bundleInsideText, bundleLibraryTexts } from '../../build/inside-text.mjs';
import { openRoom } from '../../src/engine/room';
import { INSIDE_RUNNER_TEXT } from '../../src/inside/built/runner-text';
import { LIBRARY_TEXTS } from '../../src/library/built/library-text';
import {
  LIBRARY_ADDRESS_FUNCTION,
  LIBRARY_DIGEST_FUNCTION,
  LIBRARY_GROUPS,
  LIBRARY_RANDOM_FUNCTION,
  LIBRARY_WAKE_FUNCTION,
  type LibraryGroup,
} from '../../src/library/names';
import { libraryFunctions } from '../../src/library/room-functions';
import { narrowRoomLimits } from '../../src/limits';
import { HOST_CALL_FUNCTION, RUN_FUNCTION, RUN_SAYS_FUNCTION } from '../../src/protocol';
import { runKeeper } from '../../src/run-keeper';
import { LIMITS, MIB, notingHost, oneShot, ran, roomWithInside } from './inside-rooms';

describe("the inside's committed text", () => {
  it('is what the sources bundle to now', async () => {
    expect(INSIDE_RUNNER_TEXT).toBe(await bundleInsideText());
  });

  it('calls no timer, and names no path of the machine that built it', () => {
    expect(INSIDE_RUNNER_TEXT).not.toMatch(/\b(setTimeout|clearTimeout|setInterval|clearInterval)\s*\(/);
    expect(INSIDE_RUNNER_TEXT).not.toMatch(/packages\/|node_modules|\.ts\b/);
  });

  it('is written in ASCII', () => {
    // biome-ignore lint/suspicious/noControlCharactersInRegex: the range is the claim
    expect(INSIDE_RUNNER_TEXT).toMatch(/^[\x00-\x7f]*$/);
  });
});

describe("the library's committed texts", () => {
  /** The room's own functions each group's text reaches for, and no other. */
  const REACHES_FOR: Record<LibraryGroup, string[]> = {
    codecs: [],
    clone: [],
    timers: [LIBRARY_WAKE_FUNCTION],
    crypto: [LIBRARY_RANDOM_FUNCTION, LIBRARY_DIGEST_FUNCTION],
    addresses: [LIBRARY_ADDRESS_FUNCTION],
  };
  const ROOM_FUNCTIONS = Object.values(REACHES_FOR).flat();

  it('are one for each group the library lists, and none beside them', () => {
    expect(Object.keys(LIBRARY_TEXTS).sort()).toEqual(LIBRARY_GROUPS.map(({ group }) => group).sort());
  });

  it('are what the sources bundle to now', async () => {
    expect(LIBRARY_TEXTS).toEqual(await bundleLibraryTexts());
  });

  it.each(LIBRARY_GROUPS.map(({ group }) => group))(
    'hold the %s alone: its text reaches for its own functions of the room and for no other group’s',
    (group) => {
      const named = ROOM_FUNCTIONS.filter((name) => LIBRARY_TEXTS[group].includes(`"${name}"`));
      expect(named).toEqual(REACHES_FOR[group]);
    },
  );

  it('read no bytes out of base64 by hand: none names `atob`, the engine’s own built-in reads them', () => {
    for (const text of Object.values(LIBRARY_TEXTS)) expect(text).not.toMatch(/\batob\b/);
  });

  it('name no path of the machine that built them, and are written in ASCII', () => {
    for (const text of Object.values(LIBRARY_TEXTS)) {
      expect(text).not.toMatch(/packages\/|node_modules|\.ts\b/);
      // biome-ignore lint/suspicious/noControlCharactersInRegex: the range is the claim
      expect(text).toMatch(/^[\x00-\x7f]*$/);
    }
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

  it('throws at once in a room opened with no library', async () => {
    const room = await openRoom(LIMITS, { [HOST_CALL_FUNCTION]: notingHost().hostCall });
    expect(await room.run(INSIDE_RUNNER_TEXT)).toEqual({
      outcome: 'threw',
      name: 'Error',
      message: 'the room was opened with no library',
    });
  });

  it('throws at once in a room opened with no keeper of what a run makes', async () => {
    const room = await openRoom(LIMITS, {
      ...libraryFunctions(LIMITS).functions,
      [HOST_CALL_FUNCTION]: notingHost().hostCall,
    });
    expect(await room.run(INSIDE_RUNNER_TEXT)).toEqual({
      outcome: 'threw',
      name: 'Error',
      message: 'the room was opened with no keeper of what a run makes',
    });
  });

  it('holds the keeper it found: a script that puts another function under its name is still heard by the room', async () => {
    const room = await roomWithInside();
    const result = await ran(
      room,
      oneShot(`globalThis.${RUN_SAYS_FUNCTION} = () => ''; console.log('said to the room');`),
    );
    expect(result.consoleLog.map((line) => line.args.join(' '))).toEqual(['said to the room']);
  });

  it('hands back neither list in its text: a line and a test result are said as they are made', async () => {
    const said: string[] = [];
    const room = await openRoom(
      LIMITS,
      { ...libraryFunctions(LIMITS).functions, [HOST_CALL_FUNCTION]: notingHost().hostCall },
      { [RUN_SAYS_FUNCTION]: (text) => void said.push(text) },
    );
    await room.run(INSIDE_RUNNER_TEXT);
    const run = JSON.stringify(JSON.stringify(oneShot(`console.warn('a line', 2); await oh.test('holds', () => {});`)));
    const outcome = await room.run(`${RUN_FUNCTION}(${run})`);
    expect(outcome).toEqual({ outcome: 'text', text: '{"succeeded":true}' });
    expect(said.map((text) => JSON.parse(text))).toEqual([
      { line: { level: 'warn', args: ['a line', '2'], timeMs: expect.any(Number) } },
      { test: { name: 'holds', passed: true, durationMs: expect.any(Number) } },
    ]);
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
    const limits = narrowRoomLimits({ timeMs: 150, memoryBytes: 32 * MIB });
    const room = await openRoom(
      limits,
      { ...libraryFunctions(limits).functions, [HOST_CALL_FUNCTION]: notingHost().hostCall },
      runKeeper().handBacks,
    );
    await room.run(INSIDE_RUNNER_TEXT);
    const run = JSON.stringify(JSON.stringify(oneShot(`while (true) {}`)));
    expect(await room.run(`${RUN_FUNCTION}(${run})`)).toEqual({ outcome: 'stopped', reason: 'time' });
  });
});
