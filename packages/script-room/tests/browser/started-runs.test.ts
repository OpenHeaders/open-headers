/**
 * A room's worker from the moment it is started, in the built engine:
 * silent until it is said its limits, then a thread like any other but
 * for its digests, which it asks of its starter. The starter is the
 * case's own hand (`./hand-links`); no worker is started here.
 */

import type { ScriptExecutionResult } from '@openheaders/core/scripts';
import { outlastedItsTime } from '@openheaders/core/scripts/run-deadline';
import { describe, expect, it, vi } from 'vitest';
import { serveRunsOnceStarted, type ToRoomWorker } from '../../src/browser/started-runs';
import type { DigestAsked, FromRoomWorker } from '../../src/browser/worker-digests';
import { HOST_CALL_FAILED } from '../../src/engine/text-wall';
import { narrowRoomLimits } from '../../src/limits';
import { logged, MIB, makeOneShot } from '../runs';
import { type HandEnd, handEnd } from './hand-links';

const LIMITS = narrowRoomLimits({ memoryBytes: 32 * MIB });

const ABC_SHA_256 = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
const DIGEST_ABC = `
const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('abc'));
console.log(Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join(''));`;

type Starter = HandEnd<FromRoomWorker, ToRoomWorker>;

function worker(): Starter {
  const starter = handEnd<FromRoomWorker, ToRoomWorker>();
  serveRunsOnceStarted(starter.link);
  return starter;
}

/** The result the worker says of the run it was given. */
function answered(starter: Starter): Promise<ScriptExecutionResult> {
  return vi.waitFor(
    () => {
      const said = starter.said.find((message) => message.kind === 'result');
      if (said?.kind !== 'result') throw new Error('the worker has said no result yet');
      return said.result;
    },
    { timeout: 5000 },
  );
}

/** The digest the worker asks its starter for. */
function asked(starter: Starter): Promise<DigestAsked> {
  return vi.waitFor(
    () => {
      const said = starter.said.find((message) => message.kind === 'digest');
      if (said?.kind !== 'digest') throw new Error('the worker has asked for no digest yet');
      return said;
    },
    { timeout: 5000 },
  );
}

describe("a room's worker", () => {
  it('says nothing before it is started, and runs nothing it was said before', async () => {
    const starter = worker();
    starter.says({ kind: 'one-shot', request: makeOneShot(`console.log('ran');`) });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(starter.said).toEqual([]);
  });

  it('says it is ready once it is started, and then runs what it is given', async () => {
    const starter = worker();
    starter.says({ kind: 'start', limits: LIMITS });
    expect(starter.said).toEqual([{ kind: 'ready' }]);

    starter.says({ kind: 'one-shot', request: makeOneShot(`console.log('ran');`) });
    const result = await answered(starter);
    expect(result.succeeded).toBe(true);
    expect(logged(result)).toEqual(['ran']);
  });

  it('holds every run to the limits it was started with', async () => {
    const starter = worker();
    starter.says({ kind: 'start', limits: { ...LIMITS, timeMs: 200 } });
    starter.says({ kind: 'one-shot', request: makeOneShot('while (true) {}') });
    expect((await answered(starter)).error?.message).toBe(outlastedItsTime(200));
  });

  it('is started once: a second start changes nothing', async () => {
    const starter = worker();
    starter.says({ kind: 'start', limits: { ...LIMITS, timeMs: 200 } });
    starter.says({ kind: 'start', limits: LIMITS });
    expect(starter.said).toEqual([{ kind: 'ready' }]);

    starter.says({ kind: 'one-shot', request: makeOneShot('while (true) {}') });
    expect((await answered(starter)).error?.message).toBe(outlastedItsTime(200));
  });
});

describe("a digest a script asks for on a room's worker", () => {
  it('is asked of the starter, the hash named and the bytes as they are, and the script reads what is answered', async () => {
    const starter = worker();
    starter.says({ kind: 'start', limits: LIMITS });
    starter.says({ kind: 'one-shot', request: makeOneShot(DIGEST_ABC) });

    const ask = await asked(starter);
    expect(ask.of.hash).toBe('SHA-256');
    expect(ask.of.key).toBeUndefined();
    expect(Buffer.from(ask.of.data).toString()).toBe('abc');

    starter.says({ kind: 'digested', ask: ask.ask, digest: await crypto.subtle.digest('SHA-256', ask.of.data) });
    const result = await answered(starter);
    expect(result.succeeded).toBe(true);
    expect(logged(result)).toEqual([ABC_SHA_256]);
  });

  it('carries the key a signature is made with', async () => {
    const starter = worker();
    starter.says({ kind: 'start', limits: LIMITS });
    starter.says({
      kind: 'one-shot',
      request: makeOneShot(`
const key = await crypto.subtle.importKey('raw', new TextEncoder().encode('Jefe'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
await crypto.subtle.sign('HMAC', key, new TextEncoder().encode('what do ya want for nothing?'));`),
    });

    const ask = await asked(starter);
    expect(ask.of.hash).toBe('SHA-256');
    expect(Buffer.from(ask.of.key ?? []).toString()).toBe('Jefe');
    expect(Buffer.from(ask.of.data).toString()).toBe('what do ya want for nothing?');
  });

  it("is the wall's one sentence when the starter could not compute it, and the run goes on", async () => {
    const starter = worker();
    starter.says({ kind: 'start', limits: LIMITS });
    starter.says({
      kind: 'one-shot',
      request: makeOneShot(`
try { await crypto.subtle.digest('SHA-256', new Uint8Array(1)); } catch (error) { console.log(error.message); }
console.log('on');`),
    });

    const ask = await asked(starter);
    starter.says({ kind: 'not-digested', ask: ask.ask });
    const result = await answered(starter);
    expect(result.succeeded).toBe(true);
    expect(logged(result)).toEqual([HOST_CALL_FAILED, 'on']);
  });

  it('takes an answer to the ask it numbered and to no other', async () => {
    const starter = worker();
    starter.says({ kind: 'start', limits: LIMITS });
    starter.says({ kind: 'one-shot', request: makeOneShot(DIGEST_ABC) });

    const ask = await asked(starter);
    starter.says({ kind: 'digested', ask: ask.ask + 1, digest: new ArrayBuffer(32) });
    starter.says({ kind: 'not-digested', ask: ask.ask + 2 });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(starter.said.some((message) => message.kind === 'result')).toBe(false);

    starter.says({ kind: 'digested', ask: ask.ask, digest: await crypto.subtle.digest('SHA-256', ask.of.data) });
    expect(logged(await answered(starter))).toEqual([ABC_SHA_256]);
  });
});
