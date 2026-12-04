/**
 * One run inside, driven outside an engine: a run in as text and its
 * result out as text, its console lines and test results handed over as
 * they are made and in no text, every `oh.*` call one text on the road
 * with none of the host's ids in it, and a host that could not answer
 * read in the voice of the verb that was called.
 */

import type { ScriptConsoleEntry, TestAssertion } from '@openheaders/core/scripts';
import { endScriptSession } from '@openheaders/core/scripts/runner';
import { describe, expect, it } from 'vitest';
import { type HostRoad, INSIDE_SESSION_ID, runInside } from '../../src/inside/run';
import type { RoomHostAnswer, RoomResult, RoomRun } from '../../src/protocol';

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

function hook(source: string): RoomRun {
  return {
    kind: 'ws-on-message',
    source,
    hook: {
      kind: 'ws-on-message',
      message: { direction: 'down', text: 'hi', dataBase64: 'aGk=', binary: false, index: 0 },
    },
  };
}

/** A road that notes each call's text and answers with what the case gives. */
function notingRoad(answer: RoomHostAnswer = { ok: true, value: null }) {
  const asked: string[] = [];
  const road: HostRoad = async (call) => {
    asked.push(call);
    return JSON.stringify(answer);
  };
  return { asked, road };
}

/** One run inside: the text it handed back, read with the two lists it handed over as it ran. */
async function ran(run: RoomRun, road: HostRoad): Promise<RoomResult & Record<string, unknown>> {
  const consoleLog: ScriptConsoleEntry[] = [];
  const assertions: TestAssertion[] = [];
  const text = await runInside(JSON.stringify(run), road, {
    consoleLine: (entry) => consoleLog.push(entry),
    assertion: (assertion) => assertions.push(assertion),
  });
  return { ...JSON.parse(text), assertions, consoleLog };
}

const logged = (result: RoomResult): string[] => result.consoleLog.map((line) => line.args.join(' '));

describe('a run inside', () => {
  it('comes back as its result: what the script changed, said and asserted', async () => {
    const result = await ran(
      oneShot(`oh.setHeader('X-Run', '1'); console.log('ran'); await oh.test('holds', () => oh.expect(1).toBe(1));`),
      notingRoad().road,
    );
    expect(result.succeeded).toBe(true);
    expect(result.mutation).toMatchObject({ headers: [{ key: 'X-Run', value: '1' }] });
    expect(logged(result)).toEqual(['ran']);
    expect(result.assertions).toMatchObject([{ name: 'holds', passed: true }]);
  });

  it("hands back neither the run's id nor how long it took, which are the host's to state, and neither of its lists", async () => {
    const text = await runInside(JSON.stringify(oneShot(`console.log('ran');`)), notingRoad().road, {
      consoleLine: () => {},
      assertion: () => {},
    });
    expect(text).toBe('{"succeeded":true}');
  });

  it('folds what a script threw into a failed result', async () => {
    const result = await ran(oneShot(`console.log('before'); throw new TypeError('not that');`), notingRoad().road);
    expect(result.succeeded).toBe(false);
    expect(result.error).toMatchObject({ name: 'TypeError', message: 'not that' });
    expect(logged(result)).toEqual(['before']);
  });
});

describe("a live session's hook inside", () => {
  it('shares its session with the hooks before it under one name of the room, whatever id a text carries', async () => {
    const { road } = notingRoad();
    const first = { ...hook(`oh.session.kept = 'by the first';`), sessionId: 'a-session' };
    const second = { ...hook(`console.log(oh.session.kept);`), sessionId: 'another-session' };
    await ran(first, road);
    const result = await ran(second, road);
    endScriptSession(INSIDE_SESSION_ID);
    expect(logged(result)).toEqual(['by the first']);
  });
});

describe('a call on the road to the host', () => {
  it('leaves as one text: the op and what it asks, and no id', async () => {
    const { asked, road } = notingRoad({ ok: true, value: 'abc' });
    const result = await ran(oneShot(`console.log(await oh.variables.get('token'));`), road);
    expect(asked).toEqual(['{"op":"variables.get","name":"token"}']);
    expect(logged(result)).toEqual(['abc']);
  });

  it("leaves without the session's id from a hook that writes into its session", async () => {
    const { asked, road } = notingRoad({ ok: true, value: { success: true } });
    const result = await ran(hook(`await oh.send('pong');`), road);
    expect(result.succeeded).toBe(true);
    expect(asked).toEqual(['{"op":"session.send","messageText":"pong"}']);
  });

  it.each([
    [`await oh.variables.set('a', 'b');`, '{"op":"variables.set","name":"a","value":"b"}'],
    [`await oh.vault.get('api-key');`, '{"op":"vault.get","ref":"api-key"}'],
  ])('writes %s as %s', async (source, call) => {
    const { asked, road } = notingRoad();
    await ran(oneShot(source), road);
    expect(asked).toEqual([call]);
  });

  it("is read by the script in the verb's voice when the host refuses it", async () => {
    const result = await ran(
      oneShot(`await oh.vault.get('a');`),
      notingRoad({ ok: false, error: 'no entry is named so' }).road,
    );
    expect(result.error).toMatchObject({ message: 'oh.vault.get failed: no entry is named so' });
  });

  it.each<[string, HostRoad]>([
    ['rejects', () => Promise.reject(new Error('the host could not answer this call'))],
    [
      'throws',
      () => {
        throw new Error('the host could not answer this call');
      },
    ],
  ])("is a refusal in the verb's voice when the road %s, and the run goes on", async (_name, road) => {
    const result = await ran(
      oneShot(`try { await oh.vault.get('a'); } catch (error) { console.log(error.message); } console.log('went on');`),
      road,
    );
    expect(result.succeeded).toBe(true);
    expect(logged(result)).toEqual(['oh.vault.get failed: the host could not answer this call', 'went on']);
  });
});
