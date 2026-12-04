/**
 * A run's door: a response body longer than a script may be handed
 * fails its run in one sentence that names both lengths, before a room
 * is opened; one at the limit runs. The limit itself is held to what
 * was measured: the room's whole memory takes a body of that length
 * whatever its characters are.
 */

import type { ResponseSnapshot } from '@openheaders/core/scripts';
import { describe, expect, it } from 'vitest';
import { ROOM_LIMITS } from '../src/limits';
import { runOneShot } from '../src/one-shot-run';
import { readAtTheDoor, responseBodyTooLong } from '../src/run-door';
import { logged, MIB, makeOneShot, notingRunHost, RUN_ID } from './runs';

function response(body: string): ResponseSnapshot {
  return {
    status: 200,
    statusText: 'OK',
    url: 'https://api.openheaders.io/v1/report',
    headers: [],
    body,
    durationMs: 12,
  };
}

function afterResponse(source: string, body: string) {
  return makeOneShot(source, { kind: 'post-response', response: response(body) });
}

const READS_ITS_BODY = 'console.log(oh.response.body.length);';

/** A host whose rooms have the whole memory a room may have. */
function hostOfWholeRooms() {
  return notingRunHost({ memoryBytes: ROOM_LIMITS.memoryBytes });
}

describe("a run's door", () => {
  it('lets a run in whose response body is as long as a script may be handed', () => {
    expect(readAtTheDoor(afterResponse('1', 'x'.repeat(1000)), { responseBodyChars: 1000 })).toBeUndefined();
  });

  it('lets a run in that has no response at all', () => {
    expect(readAtTheDoor(makeOneShot('1'), { responseBodyChars: 0 })).toBeUndefined();
  });

  it('turns a run away whose response body is one character longer, naming both lengths', () => {
    const message = 'the response body is longer than a script may be handed (1001 characters, where the most is 1000)';
    expect(responseBodyTooLong(1001, 1000)).toBe(message);
    expect(readAtTheDoor(afterResponse('1', 'x'.repeat(1001)), { responseBodyChars: 1000 })).toEqual({
      result: {
        succeeded: false,
        error: { name: 'Error', message },
        assertions: [{ name: 'script error', passed: false, message }],
        consoleLog: [],
      },
    });
  });
});

describe('a one-shot run with a response body', () => {
  it('runs with one at the limit, and the script reads it whole', async () => {
    const { host } = notingRunHost({ responseBodyChars: 1000 });
    const result = await runOneShot(afterResponse(READS_ITS_BODY, 'x'.repeat(1000)), host);
    expect(result.succeeded).toBe(true);
    expect(logged(result)).toEqual(['1000']);
  });

  it('is not run with one past the limit: no call, no fault, no time, and the one sentence', async () => {
    const { host, asked, faults } = notingRunHost({ responseBodyChars: 1000 });
    const result = await runOneShot(
      afterResponse(`await oh.variables.set('ran', 'yes'); ${READS_ITS_BODY}`, 'x'.repeat(1001)),
      host,
    );
    const message = responseBodyTooLong(1001, 1000);
    expect(result).toEqual({
      executionId: RUN_ID,
      succeeded: false,
      error: { name: 'Error', message },
      assertions: [{ name: 'script error', passed: false, message }],
      consoleLog: [],
      durationMs: 0,
    });
    expect(asked).toEqual([]);
    expect(faults).toEqual([]);
  });

  it('is handed four mebibytes at the most, as long as a run may hand back', () => {
    expect(ROOM_LIMITS.responseBodyChars).toBe(4 * MIB);
    expect(ROOM_LIMITS.responseBodyChars).toBe(ROOM_LIMITS.resultChars);
  });

  it.each([
    ['plain characters', 'a'],
    ['characters of two bytes each', '中'],
  ])('enters a room of the whole memory at the limit, made of %s', async (_name, character) => {
    const { host, faults } = hostOfWholeRooms();
    const result = await runOneShot(
      afterResponse(READS_ITS_BODY, character.repeat(ROOM_LIMITS.responseBodyChars)),
      host,
    );
    expect(result.error).toBeUndefined();
    expect(logged(result)).toEqual([`${ROOM_LIMITS.responseBodyChars}`]);
    expect(faults).toEqual([]);
  });

  it('parses a body of JSON at the limit, in a room of the whole memory', async () => {
    const row = '{"id":12345,"name":"John Doe","tags":["a","b"],"ok":true},';
    const rows = row.repeat(Math.floor((ROOM_LIMITS.responseBodyChars - 2) / row.length));
    const body = `[${rows.slice(0, -1)}]`;
    const { host } = hostOfWholeRooms();
    const result = await runOneShot(afterResponse('console.log(JSON.parse(oh.response.body).length);', body), host);
    expect(result.error).toBeUndefined();
    expect(logged(result)).toEqual([`${Math.floor((ROOM_LIMITS.responseBodyChars - 2) / row.length)}`]);
  });
});
