/**
 * A workflow's call this device holds back (trust at arrival): where its
 * send went without a script or a secret the step fails by what it went
 * without — before its criteria and its captures are read, sent once —
 * and a held call that went without nothing runs as any other.
 */

import { describe, expect, it, vi } from 'vitest';
import { type FetchAdapter, runChain, StepExecutionError } from '../../src/live/chain-runner';
import type { StepResponse } from '../../src/live/extractor';
import type { WorkflowRunEvent } from '../../src/live/run-events';
import type { ExecutedHeldBack, ExecutedRequestSnapshot, SentAsWrittenReference } from '../../src/types';
import type { CallWorkflowStep, RunnableWorkflow } from '../../src/types/live';

const context = { workflowUid: 'wflow001', workspaceId: 'ws-1', environmentId: null };

const ONE_SCRIPT: ExecutedHeldBack = {
  scripts: [{ kind: 'post-response', level: 'request', uid: 'reqlogin', name: 'Sign in' }],
};

const ONE_SECRET: SentAsWrittenReference[] = [
  { reference: 'vault.password', hint: 'Not read: this device has not trusted this request yet.', kind: 'held' },
];

const line = (went: string): string =>
  `This device has not trusted this request yet: ${went}. Trust it in the app, then run again.`;

function snapshot(overrides: Partial<ExecutedRequestSnapshot> = {}): ExecutedRequestSnapshot {
  const body = overrides.body ?? JSON.stringify({ token: 'tk-42' });
  return {
    status: 200,
    statusText: 'OK',
    url: 'https://api.openheaders.io/login',
    headers: [{ key: 'content-type', value: 'application/json' }],
    body,
    bodyTruncated: false,
    bodyBytes: new TextEncoder().encode(body).byteLength,
    durationMs: 12,
    error: null,
    ...overrides,
  };
}

/** The answer an adapter hands the run for an exchange. */
function answer(of: ExecutedRequestSnapshot): StepResponse {
  return {
    status: of.status,
    statusText: of.statusText,
    url: of.url,
    headers: of.headers,
    body: of.body,
    bodyBytes: of.bodyBytes,
    snapshot: of,
  };
}

function step(id: string, overrides: Partial<CallWorkflowStep> = {}): CallWorkflowStep {
  return {
    uid: `stp${id.padEnd(5, 'x').slice(0, 5)}`,
    id,
    requestUid: `req${id.padEnd(5, 'x').slice(0, 5)}`,
    captures: [{ uid: 'cap00tok', name: 'token', extractor: { kind: 'json-path', path: '$.token' } }],
    ...overrides,
  };
}

function workflow(steps: CallWorkflowStep[]): RunnableWorkflow {
  return {
    schemaVersion: 5,
    uid: 'wflow001',
    path: 'live-workflows/sign-in-wflow001',
    name: 'Sign in',
    enabled: true,
    refresh: { kind: 'manual' },
    steps,
  };
}

/** Every call answers `of`. */
function answering(of: ExecutedRequestSnapshot): { adapter: FetchAdapter; sends: () => number } {
  const executeStep = vi.fn(async () => answer(of));
  return { adapter: { executeStep }, sends: () => executeStep.mock.calls.length };
}

describe('a held call of a workflow', () => {
  it('fails the step by what it went without, though its answer holds every capture', async () => {
    const { adapter, sends } = answering(snapshot({ heldBack: ONE_SCRIPT }));
    const outcome = await runChain({ workflow: workflow([step('login'), step('profile')]), adapter, context });

    expect(outcome).toMatchObject({
      ok: false,
      failedStepId: 'login',
      failedPhase: 'held',
      failedReason: line('1 script not run'),
      attemptsMade: 1,
    });
    expect(sends()).toBe(1);
    if (!outcome.ok) {
      expect(outcome.partialStepCaptures.size).toBe(0);
      expect(outcome.partialStepStatuses.size).toBe(0);
    }
  });

  it('holds a secret not read as it holds a script not run', async () => {
    const { adapter } = answering(snapshot({ status: 401, statusText: 'Unauthorized', sentAsWritten: ONE_SECRET }));
    const outcome = await runChain({ workflow: workflow([step('login')]), adapter, context });
    expect(outcome).toMatchObject({
      ok: false,
      failedPhase: 'held',
      failedReason: line("1 of this device's secrets not read"),
    });
  });

  it('says so on the run, with the exchange for whoever opens the step', async () => {
    const held = snapshot({ heldBack: ONE_SCRIPT });
    const events: WorkflowRunEvent[] = [];
    await runChain({
      workflow: workflow([step('login'), step('profile')]),
      adapter: answering(held).adapter,
      context,
      now: () => 1_000,
      onEvent: (event) => events.push(event),
    });

    expect(events.filter((event) => event.type === 'step-settle' || event.type === 'end')).toEqual([
      {
        type: 'step-settle',
        at: 1_000,
        stepId: 'login',
        settlement: {
          state: 'failed',
          phase: 'held',
          reason: line('1 script not run'),
          attempts: 1,
          maxAttempts: 1,
          status: 200,
          durationMs: 12,
        },
        product: { kind: 'response', snapshot: held },
      },
      { type: 'step-settle', at: 1_000, stepId: 'profile', settlement: { state: 'not-run' } },
      { type: 'end', at: 1_000, ok: false, durationMs: 0 },
    ]);
  });

  it('outranks a criterion that does not hold and a capture that is not there', async () => {
    const { adapter } = answering(snapshot({ body: '{}', heldBack: ONE_SCRIPT }));
    const judged = step('login', { successCriteria: [{ kind: 'status', uid: 'crt00201', match: ['eq', 201] }] });
    expect(await runChain({ workflow: workflow([judged]), adapter, context })).toMatchObject({ failedPhase: 'held' });
    expect(await runChain({ workflow: workflow([step('login')]), adapter, context })).toMatchObject({
      failedPhase: 'held',
    });
  });

  it('is not sent again by a retry on its status', async () => {
    const { adapter, sends } = answering(
      snapshot({ status: 503, statusText: 'Service Unavailable', heldBack: ONE_SCRIPT }),
    );
    const sleep = vi.fn(async () => {});
    const events: WorkflowRunEvent[] = [];
    const outcome = await runChain({
      workflow: workflow([step('login', { retry: { maxAttempts: 3, retryOn: '5xx' } })]),
      adapter,
      context,
      sleep,
      onEvent: (event) => events.push(event),
    });

    expect(outcome).toMatchObject({ ok: false, failedPhase: 'held', attemptsMade: 1 });
    expect(sends()).toBe(1);
    expect(sleep).not.toHaveBeenCalled();
    expect(events.some((event) => event.type === 'attempt-end')).toBe(false);
  });

  it('is not sent again by a poll whose criterion does not hold', async () => {
    const { adapter, sends } = answering(snapshot({ heldBack: ONE_SCRIPT }));
    const sleep = vi.fn(async () => {});
    const polled = step('login', {
      poll: { maxAttempts: 3, delayMs: 100 },
      successCriteria: [{ kind: 'status', uid: 'crt00201', match: ['eq', 201] }],
    });
    const outcome = await runChain({ workflow: workflow([polled]), adapter, context, sleep });

    expect(outcome).toMatchObject({ ok: false, failedPhase: 'held', attemptsMade: 1 });
    expect(sends()).toBe(1);
    expect(sleep).not.toHaveBeenCalled();
  });

  it('outranks a send that failed too, and that send is not tried again', async () => {
    const refused = snapshot({
      status: 0,
      statusText: '',
      body: '',
      error: 'connect ECONNREFUSED 127.0.0.1:9',
      sentAsWritten: ONE_SECRET,
    });
    const executeStep = vi.fn(async (): Promise<StepResponse> => {
      throw new StepExecutionError('connect ECONNREFUSED 127.0.0.1:9', refused);
    });
    const sleep = vi.fn(async () => {});
    const events: WorkflowRunEvent[] = [];
    const outcome = await runChain({
      workflow: workflow([step('login', { retry: { maxAttempts: 3 } })]),
      adapter: { executeStep },
      context,
      sleep,
      onEvent: (event) => events.push(event),
    });

    expect(outcome).toMatchObject({
      ok: false,
      failedPhase: 'held',
      failedReason: line("1 of this device's secrets not read"),
      attemptsMade: 1,
    });
    expect(executeStep).toHaveBeenCalledTimes(1);
    expect(sleep).not.toHaveBeenCalled();
    expect(events.find((event) => event.type === 'step-settle')).toMatchObject({
      settlement: { state: 'failed', phase: 'held', attempts: 1, maxAttempts: 3 },
      product: { kind: 'response', snapshot: refused },
    });
  });

  it('keeps the wait a server asked of it', async () => {
    const asked = snapshot({
      status: 429,
      statusText: 'Too Many Requests',
      headers: [{ key: 'Retry-After', value: '30' }],
      heldBack: ONE_SCRIPT,
    });
    const outcome = await runChain({
      workflow: workflow([step('login')]),
      adapter: answering(asked).adapter,
      context,
      now: () => 1_000,
    });
    expect(outcome).toMatchObject({ ok: false, failedPhase: 'held', serverWaitUntil: 31_000 });
  });

  it('runs as any other where it went without nothing', async () => {
    const plain: SentAsWrittenReference[] = [
      { reference: 'vault.no_such_entry', hint: 'Set this secret in the Vault.' },
    ];
    const { adapter, sends } = answering(snapshot({ heldBack: { scripts: [] }, sentAsWritten: plain }));
    const outcome = await runChain({ workflow: workflow([step('login'), step('profile')]), adapter, context });

    expect(outcome.ok).toBe(true);
    expect(sends()).toBe(2);
    if (outcome.ok) expect(outcome.stepCaptures.get('login')?.get('token')).toBe('tk-42');
  });

  it('leaves a failure that carries no hold a fetch failure, retried as ever', async () => {
    const refused = snapshot({ status: 0, statusText: '', body: '', error: 'connect ECONNREFUSED 127.0.0.1:9' });
    const executeStep = vi.fn(async (): Promise<StepResponse> => {
      throw new StepExecutionError('connect ECONNREFUSED 127.0.0.1:9', refused);
    });
    const outcome = await runChain({
      workflow: workflow([step('login', { retry: { maxAttempts: 2, delayMs: 0 } })]),
      adapter: { executeStep },
      context,
    });
    expect(outcome).toMatchObject({ ok: false, failedPhase: 'fetch', attemptsMade: 2 });
    expect(executeStep).toHaveBeenCalledTimes(2);
  });
});
