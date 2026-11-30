/**
 * A workflow's wait between calls (the workflow runs plan, Decisions
 * log, S48 — fork 4): each call leaves no sooner than the wait after the
 * call before it ended. A workflow that sets none waits for nothing and
 * reads no clock for it.
 *
 * Pinned on a clock that moves only as a call or a wait takes time.
 */

import { describe, expect, it, vi } from 'vitest';
import { type FetchAdapter, runChain } from '../../src/live/chain-runner';
import type { StepResponse } from '../../src/live/extractor';
import type { WorkflowRunEvent } from '../../src/live/run-events';
import type { CallWorkflowStep, RunnableWorkflow } from '../../src/types/live';

const STARTED_AT = 10_000;
const CALL_MS = 30;
const CONTEXT = { workflowUid: 'wforders', workspaceId: 'ws-orders', environmentId: null };

const LIST: CallWorkflowStep = { uid: 'stplist0', id: 'list', requestUid: 'reqlist0', captures: [] };
const DETAIL: CallWorkflowStep = { uid: 'stpdetl0', id: 'detail', requestUid: 'reqdetl0', captures: [] };
const AUDIT: CallWorkflowStep = { uid: 'stpaudit', id: 'audit', requestUid: 'reqaudit', captures: [] };

function orders(steps: CallWorkflowStep[], waitBetweenCallsMs?: number): RunnableWorkflow {
  return {
    schemaVersion: 5,
    uid: 'wforders',
    path: 'live-workflows/orders-wforders',
    name: 'Orders',
    steps,
    refresh: { kind: 'manual' },
    enabled: true,
    published: true,
    ...(waitBetweenCallsMs !== undefined ? { waitBetweenCallsMs } : {}),
  };
}

function response(status = 200): StepResponse {
  return { status, statusText: '', url: 'https://api.openheaders.io/orders', headers: [], body: '{}' };
}

function never<T>(): Promise<T> {
  return new Promise<T>(() => {});
}

/** Let the run go as far as it can without the test's next move. */
function settle(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

interface RigOptions {
  /** Time that goes by after a step settles, before the next one starts. */
  betweenStepsMs?: number;
  /** What a call answers, by how many were sent before it. */
  answer?: (sent: number) => StepResponse;
}

/** A run on a clock a call moves by its own time and a wait by its length. */
function rig(workflow: RunnableWorkflow, { betweenStepsMs = 0, answer = () => response() }: RigOptions = {}) {
  let clock = STARTED_AT;
  const waits: number[] = [];
  const sentAt: number[] = [];
  const events: WorkflowRunEvent[] = [];
  const adapter: FetchAdapter = {
    async executeStep() {
      sentAt.push(clock);
      clock += CALL_MS;
      return answer(sentAt.length - 1);
    },
  };
  const running = runChain({
    workflow,
    adapter,
    context: CONTEXT,
    now: () => clock,
    sleep: async (ms) => {
      waits.push(ms);
      clock += ms;
    },
    onEvent: (event) => {
      events.push(event);
      if (event.type === 'step-settle') clock += betweenStepsMs;
    },
  });
  const holds = () => events.filter((event) => event.type === 'step-hold');
  return { running, waits, sentAt, events, holds };
}

describe('a workflow that waits between calls', () => {
  it('sends each call the wait after the call before it ended, and says so on the waiting call', async () => {
    const { running, waits, sentAt, holds } = rig(orders([LIST, DETAIL, AUDIT], 2_000));

    expect((await running).ok).toBe(true);
    expect(waits).toEqual([2_000, 2_000]);
    expect(sentAt).toEqual([10_000, 12_030, 14_060]);
    expect(holds()).toEqual([
      { type: 'step-hold', at: 10_030, stepId: 'detail', held: true, cause: { kind: 'pace', waitMs: 2_000 } },
      { type: 'step-hold', at: 12_030, stepId: 'detail', held: false },
      { type: 'step-hold', at: 12_060, stepId: 'audit', held: true, cause: { kind: 'pace', waitMs: 2_000 } },
      { type: 'step-hold', at: 14_060, stepId: 'audit', held: false },
    ]);
  });

  it('holds the waiting call after its start and before its send', async () => {
    const { running, events } = rig(orders([LIST, DETAIL], 2_000));
    await running;

    expect(events.map((event) => ('stepId' in event ? `${event.type} ${event.stepId}` : event.type))).toEqual([
      'begin',
      'step-start list',
      'step-settle list',
      'step-start detail',
      'step-hold detail',
      'step-hold detail',
      'step-settle detail',
      'end',
    ]);
  });

  it('counts the time already gone since the call before ended', async () => {
    const { running, waits, holds } = rig(orders([LIST, DETAIL], 2_000), { betweenStepsMs: 500 });
    await running;

    expect(waits).toEqual([1_500]);
    expect(holds()[0]).toMatchObject({ stepId: 'detail', held: true, cause: { kind: 'pace', waitMs: 1_500 } });
  });

  it('sends at once, and says nothing, where the wait has already gone by', async () => {
    const { running, waits, holds } = rig(orders([LIST, DETAIL], 2_000), { betweenStepsMs: 2_500 });
    await running;

    expect(waits).toEqual([]);
    expect(holds()).toEqual([]);
  });

  it('leaves a retry’s own sends to the retry’s delay', async () => {
    const retried: CallWorkflowStep = { ...DETAIL, retry: { maxAttempts: 2, delayMs: 100, retryOn: '5xx' } };
    const { running, waits, sentAt } = rig(orders([LIST, retried], 2_000), {
      answer: (sent) => response(sent === 1 ? 503 : 200),
    });

    expect((await running).ok).toBe(true);
    expect(waits).toEqual([2_000, 100]);
    expect(sentAt).toHaveLength(3);
  });

  it('waits for nothing before the first call', async () => {
    const { running, waits, sentAt } = rig(orders([LIST], 2_000));
    await running;

    expect(waits).toEqual([]);
    expect(sentAt).toEqual([STARTED_AT]);
  });
});

describe('a workflow that sets no wait', () => {
  const NO_WAIT: Array<[string, number | undefined]> = [
    ['none', undefined],
    ['zero', 0],
  ];

  it.each(NO_WAIT)('%s: waits for nothing and says nothing', async (_name, waitBetweenCallsMs) => {
    const { running, waits, holds } = rig(orders([LIST, DETAIL, AUDIT], waitBetweenCallsMs));

    expect((await running).ok).toBe(true);
    expect(waits).toEqual([]);
    expect(holds()).toEqual([]);
  });

  it.each(NO_WAIT)('%s: reads the clock once, for its completion alone', async (_name, waitBetweenCallsMs) => {
    const now = vi.fn(() => STARTED_AT);

    await runChain({
      workflow: orders([LIST, DETAIL], waitBetweenCallsMs),
      adapter: { executeStep: async () => response() },
      context: CONTEXT,
      now,
    });

    expect(now).toHaveBeenCalledTimes(1);
  });
});

describe('a stop in the wait between two calls', () => {
  it('cuts the wait: the waiting call is never sent and settles stopped', async () => {
    const stopping = new AbortController();
    const events: WorkflowRunEvent[] = [];
    const waits: number[] = [];
    let sent = 0;
    const running = runChain({
      workflow: orders([LIST, DETAIL, AUDIT], 2_000),
      adapter: {
        executeStep: async () => {
          sent += 1;
          return response();
        },
      },
      context: CONTEXT,
      now: () => STARTED_AT,
      sleep: (ms) => {
        waits.push(ms);
        return never<void>();
      },
      onEvent: (event) => events.push(event),
      stop: stopping.signal,
    });
    await settle();
    stopping.abort();

    expect(await running).toEqual({ ok: false, stopped: true, stoppedStepId: 'detail' });
    expect(waits).toEqual([2_000]);
    expect(sent).toBe(1);
    expect(
      events.map((event) =>
        event.type === 'step-settle' ? `settle ${event.stepId} ${event.settlement.state}` : event.type,
      ),
    ).toEqual([
      'begin',
      'step-start',
      'settle list passed',
      'step-start',
      'step-hold',
      'settle detail stopped',
      'settle audit not-run',
      'end',
    ]);
  });
});
