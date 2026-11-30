/**
 * A server's own word on when to call again (the workflow runs plan,
 * Decisions log, S48): how `Retry-After` is read, how a step's retry
 * and a poll's next send obey it, and what a run tells of it.
 */

import { describe, expect, it, vi } from 'vitest';
import { type FetchAdapter, runChain } from '../../src/live/chain-runner';
import type { StepResponse } from '../../src/live/extractor';
import type { WorkflowRunEvent } from '../../src/live/run-events';
import {
  formatServerWait,
  keptServerWaitUntil,
  obeyedServerWait,
  serverWaitLeft,
  serverWaitMs,
  serverWaitUntil,
} from '../../src/live/server-wait';
import type { CallWorkflowStep, RunnableWorkflow } from '../../src/types/live';

const NOW = Date.parse('Mon, 30 Nov 2026 10:00:00 GMT');
const now = (): number => NOW;

function answer(status: number, retryAfter?: string): StepResponse {
  return {
    status,
    statusText: status === 200 ? 'OK' : 'Too Many Requests',
    url: 'https://api.openheaders.io/orders',
    headers: retryAfter === undefined ? [] : [{ key: 'Retry-After', value: retryAfter }],
    body: status === 200 ? '{"done":"yes"}' : '{"done":"no"}',
  };
}

describe('what a server asks a caller to wait', () => {
  it('is a 429’s or a 503’s count of seconds', () => {
    expect(serverWaitMs(answer(429, '20'), now)).toBe(20_000);
    expect(serverWaitMs(answer(503, ' 0 '), now)).toBe(0);
  });

  it('is the time left to a date, and none for a date that has passed', () => {
    expect(serverWaitMs(answer(429, 'Mon, 30 Nov 2026 10:00:45 GMT'), now)).toBe(45_000);
    expect(serverWaitMs(answer(429, 'Mon, 30 Nov 2026 09:00:00 GMT'), now)).toBe(0);
  });

  it('is read under any casing of the header’s name', () => {
    const lower = { ...answer(429), headers: [{ key: 'retry-after', value: '7' }] };
    expect(serverWaitMs(lower, now)).toBe(7_000);
  });

  it('is nothing on another status, with no header, or in a form HTTP does not write', () => {
    expect(serverWaitMs(answer(200, '20'), now)).toBeNull();
    expect(serverWaitMs(answer(301, '20'), now)).toBeNull();
    expect(serverWaitMs(answer(429), now)).toBeNull();
    expect(serverWaitMs(answer(429, '1.5'), now)).toBeNull();
    expect(serverWaitMs(answer(429, '-3'), now)).toBeNull();
    expect(serverWaitMs(answer(429, 'soon'), now)).toBeNull();
    expect(serverWaitMs(answer(429, '2026-11-30T10:00:45Z'), now)).toBeNull();
  });

  it('reads the clock only for a date', () => {
    const clock = vi.fn(now);
    serverWaitMs(answer(429, '20'), clock);
    serverWaitMs(answer(200), clock);
    expect(clock).not.toHaveBeenCalled();
  });

  it('is obeyed where it is longer than the caller’s own wait, up to the caller’s limit', () => {
    expect(obeyedServerWait(answer(429), 1_000, 60_000, now)).toEqual({ kind: 'own' });
    expect(obeyedServerWait(answer(429, '1'), 1_000, 60_000, now)).toEqual({ kind: 'own' });
    expect(obeyedServerWait(answer(429, '20'), 1_000, 60_000, now)).toEqual({ kind: 'server', ms: 20_000 });
    expect(obeyedServerWait(answer(429, '60'), 1_000, 60_000, now)).toEqual({ kind: 'server', ms: 60_000 });
    expect(obeyedServerWait(answer(429, '900'), 1_000, 60_000, now)).toEqual({ kind: 'too-long', ms: 900_000 });
  });

  it('is said in the unit a person would', () => {
    expect([20_000, 59_001, 900_000, 3_600_000, 86_400_000].map(formatServerWait)).toEqual([
      '20 s',
      '60 s',
      '15 min',
      '1 h',
      '24 h',
    ]);
  });

  it('refuses a caller nobody is watching by what it is and how long is left', () => {
    expect(serverWaitLeft('request', 14_200)).toBe('The server asked this request to wait. 15 s left.');
    expect(serverWaitLeft('workflow', 720_000)).toBe('The server asked this workflow to wait. 12 min left.');
  });

  it('is a time to stay away until: a count from now, a date as it is, and none where nothing is asked', () => {
    expect(serverWaitUntil(answer(429, '20'), now)).toBe(NOW + 20_000);
    expect(serverWaitUntil(answer(503, 'Mon, 30 Nov 2026 10:15:00 GMT'), now)).toBe(NOW + 900_000);
    expect(serverWaitUntil(answer(429), now)).toBeNull();
    expect(serverWaitUntil(answer(200, '20'), now)).toBeNull();
  });

  it('reads the clock for that time only on a count of seconds', () => {
    const clock = vi.fn(now);
    serverWaitUntil(answer(429, 'Mon, 30 Nov 2026 10:15:00 GMT'), clock);
    serverWaitUntil(answer(200), clock);
    expect(clock).not.toHaveBeenCalled();
    serverWaitUntil(answer(429, '20'), clock);
    expect(clock).toHaveBeenCalledTimes(1);
  });

  it('is kept by a schedule for an hour at most, and not at all once it has passed', () => {
    expect(keptServerWaitUntil(NOW + 900_000, NOW)).toBe(NOW + 900_000);
    expect(keptServerWaitUntil(NOW + 86_400_000, NOW)).toBe(NOW + 3_600_000);
    expect(keptServerWaitUntil(NOW, NOW)).toBeUndefined();
    expect(keptServerWaitUntil(NOW - 1, NOW)).toBeUndefined();
    expect(keptServerWaitUntil(undefined, NOW)).toBeUndefined();
  });
});

const CONTEXT = { workflowUid: 'wforders', workspaceId: 'ws-orders', environmentId: null };

function workflowOf(step: CallWorkflowStep): RunnableWorkflow {
  return {
    schemaVersion: 5,
    uid: 'wforders',
    path: 'live-workflows/orders-wforders',
    name: 'Orders',
    enabled: true,
    refresh: { kind: 'manual' },
    steps: [step],
  };
}

const LIST: CallWorkflowStep = {
  uid: 'stplist0',
  id: 'list',
  requestUid: 'reqlist0',
  captures: [],
  retry: { maxAttempts: 3, delayMs: 1_000, retryOn: ['eq', 429] },
};

/** Answers each send the next response in turn; the last one from then on. */
function adapterOf(...answers: StepResponse[]): { adapter: FetchAdapter; sends: () => number } {
  let sent = 0;
  return {
    adapter: {
      executeStep: async () => {
        const next = answers[Math.min(sent, answers.length - 1)];
        sent += 1;
        return next;
      },
    },
    sends: () => sent,
  };
}

/** A run under a clock that moves only as the run waits. */
async function run(step: CallWorkflowStep, adapter: FetchAdapter) {
  const events: WorkflowRunEvent[] = [];
  const waits: number[] = [];
  let clock = 1_000;
  const outcome = await runChain({
    workflow: workflowOf(step),
    adapter,
    context: CONTEXT,
    now: () => clock,
    sleep: async (ms) => {
      waits.push(ms);
      clock += ms;
    },
    onEvent: (event) => events.push(event),
  });
  return { outcome, events, waits };
}

describe('a step’s retry, where the server asks for a wait', () => {
  it('leaves no sooner than the server asked', async () => {
    const { adapter, sends } = adapterOf(answer(429, '20'), answer(200));
    const { outcome, waits } = await run(LIST, adapter);

    expect(outcome.ok).toBe(true);
    expect(sends()).toBe(2);
    expect(waits).toEqual([20_000]);
  });

  it('keeps its own delay where that is the longer one, or the server asks for none', async () => {
    const { adapter } = adapterOf(answer(429, '1'), answer(429), answer(200));
    const { waits } = await run({ ...LIST, retry: { ...LIST.retry, maxAttempts: 3, delayMs: 5_000 } }, adapter);

    expect(waits).toEqual([5_000, 5_000]);
  });

  it('says the wait on the run: the attempt’s end with it, then the call held and let go', async () => {
    const { adapter } = adapterOf(answer(429, '20'), answer(200));
    const { events } = await run(LIST, adapter);

    expect(events.filter((event) => event.type === 'attempt-end' || event.type === 'step-hold')).toEqual([
      {
        type: 'attempt-end',
        at: 1_000,
        stepId: 'list',
        attempt: 1,
        maxAttempts: 3,
        cause: { kind: 'status', status: 429 },
        retryInMs: 20_000,
      },
      { type: 'step-hold', at: 1_000, stepId: 'list', held: true, cause: { kind: 'server', waitMs: 20_000 } },
      { type: 'step-hold', at: 21_000, stepId: 'list', held: false },
    ]);
  });

  it('says nothing of a hold where the wait is its own', async () => {
    const { adapter } = adapterOf(answer(429), answer(200));
    const { events } = await run(LIST, adapter);

    expect(events.some((event) => event.type === 'step-hold')).toBe(false);
  });

  it('ends at an ask longer than a retry waits: no further send, and the step fails by that ask', async () => {
    const { adapter, sends } = adapterOf(answer(429, '900'));
    const { outcome, waits, events } = await run(LIST, adapter);

    expect(sends()).toBe(1);
    expect(waits).toEqual([]);
    expect(outcome).toMatchObject({
      ok: false,
      failedStepId: 'list',
      failedPhase: 'fetch',
      failedReason: 'The server asked to wait 15 min before another call.',
      attemptsMade: 1,
    });
    expect(events.filter((event) => event.type === 'attempt-end')).toEqual([]);
  });

  it('accepts the last attempt’s response as it is, whatever it asks', async () => {
    const { adapter, sends } = adapterOf(answer(429, '20'), answer(429, '20'), answer(429, '900'));
    const { outcome, waits } = await run(LIST, adapter);

    expect(sends()).toBe(3);
    expect(waits).toEqual([20_000, 20_000]);
    expect(outcome.ok).toBe(true);
  });

  it('is not retried at all without a policy that names the status', async () => {
    const { adapter, sends } = adapterOf(answer(429, '20'));
    const { outcome, waits } = await run({ ...LIST, retry: undefined }, adapter);

    expect(sends()).toBe(1);
    expect(waits).toEqual([]);
    expect(outcome.ok).toBe(true);
  });

  it('is cut by a stop while it waits on the server: the step is stopped, and nothing more is sent', async () => {
    const stop = new AbortController();
    const { adapter, sends } = adapterOf(answer(429, '20'), answer(200));
    const events: WorkflowRunEvent[] = [];
    const outcome = await runChain({
      workflow: workflowOf(LIST),
      adapter,
      context: CONTEXT,
      now: () => 1_000,
      sleep: () => {
        stop.abort();
        return new Promise<void>(() => {});
      },
      onEvent: (event) => events.push(event),
      stop: stop.signal,
    });

    expect(outcome).toEqual({ ok: false, stopped: true, stoppedStepId: 'list' });
    expect(sends()).toBe(1);
    expect(events.filter((event) => event.type === 'step-hold')).toEqual([
      { type: 'step-hold', at: 1_000, stepId: 'list', held: true, cause: { kind: 'server', waitMs: 20_000 } },
    ]);
  });
});

describe('a poll’s next send, where the server asks for a wait', () => {
  const polled = (value: string): CallWorkflowStep => ({
    uid: 'stplist0',
    id: 'list',
    requestUid: 'reqlist0',
    captures: [],
    successCriteria: [{ kind: 'equals', uid: 'crtdone0', extractor: { kind: 'json-path', path: '$.done' }, value }],
    poll: { maxAttempts: 3, delayMs: 200 },
  });
  const POLLED = polled('yes');

  it('leaves no sooner than the server asked, and says so on the run', async () => {
    const { adapter, sends } = adapterOf(answer(429, '20'), answer(200));
    const { outcome, waits, events } = await run(POLLED, adapter);

    expect(outcome.ok).toBe(true);
    expect(sends()).toBe(2);
    expect(waits).toEqual([20_000]);
    expect(events.filter((event) => event.type === 'step-hold')).toEqual([
      { type: 'step-hold', at: 1_000, stepId: 'list', held: true, cause: { kind: 'server', waitMs: 20_000 } },
      { type: 'step-hold', at: 21_000, stepId: 'list', held: false },
    ]);
  });

  it('keeps its own wait for a response that asks for none', async () => {
    const { adapter } = adapterOf(answer(200), answer(200));
    const { waits } = await run(polled('never'), adapter);

    expect(waits).toEqual([200, 200]);
  });

  it('ends at an ask longer than a poll waits, and the step fails by that ask', async () => {
    const { adapter, sends } = adapterOf(answer(503, '3600'));
    const { outcome, waits } = await run(POLLED, adapter);

    expect(sends()).toBe(1);
    expect(waits).toEqual([]);
    expect(outcome).toMatchObject({
      ok: false,
      failedPhase: 'fetch',
      failedReason: 'The server asked to wait 1 h before another call.',
      attemptsMade: 1,
    });
  });
});

describe('what a run tells of the wait its server asked for', () => {
  it('a run that fails by the ask carries the time asked', async () => {
    const { adapter } = adapterOf(answer(429, '900'));
    const { outcome } = await run(LIST, adapter);

    expect(outcome).toMatchObject({ ok: false, serverWaitUntil: 901_000 });
  });

  it('a run that passes carries it too, and of several asks the latest time', async () => {
    const { adapter } = adapterOf(answer(429, '20'), answer(429, '20'), answer(429, '900'));
    const { outcome } = await run(LIST, adapter);

    // Asked at 1 s, at 21 s and, on the answer the run accepted, at 41 s.
    expect(outcome).toMatchObject({ ok: true, serverWaitUntil: 941_000 });
  });

  it('a response that is not retried is read as well, a date as the time it names', async () => {
    const { adapter } = adapterOf(answer(503, 'Mon, 30 Nov 2026 10:15:00 GMT'));
    const { outcome } = await run({ ...LIST, retry: undefined }, adapter);

    expect(outcome).toMatchObject({ ok: true, serverWaitUntil: NOW + 900_000 });
  });

  it('a run no server turned away carries none, and reads the clock no more than before', async () => {
    const clock = vi.fn(() => 1_000);
    const outcome = await runChain({
      workflow: workflowOf(LIST),
      adapter: adapterOf(answer(200)).adapter,
      context: CONTEXT,
      now: clock,
    });

    expect(outcome.ok).toBe(true);
    expect('serverWaitUntil' in outcome).toBe(false);
    expect(clock).toHaveBeenCalledTimes(1);
  });
});
