import type { RunTrigger, WorkflowRunRecord, WorkflowRunStepRow } from '@openheaders/core/live';
import {
  describeRowRun,
  describeRunRow,
  describeRunSentence,
  describeRunStatus,
  describeRunSteps,
  formatRunWhen,
} from '@openheaders/ui/workbench/components/live/run-display';
import { translateEnglish as t } from '@openheaders/ui/workbench/settings/localize';
import { describe, expect, it } from 'vitest';

const STEP = { id: 'profile', uid: 'stpprofl' };

function passed(attempts: number, maxAttempts: number, captureNames: string[]): WorkflowRunStepRow {
  return {
    ...STEP,
    state: 'settled',
    hasProduct: true,
    settlement: {
      state: 'passed',
      status: 200,
      durationMs: 18,
      responseBytes: 19,
      attempts,
      maxAttempts,
      captureNames,
    },
  };
}

describe('a Call row, in the plan’s words', () => {
  it('running — Sending…, with the attempt only where the step may try again', () => {
    expect(describeRunRow({ ...STEP, state: 'running', attempt: 1, maxAttempts: 1 }, t).facts).toEqual(['Sending…']);
    expect(describeRunRow({ ...STEP, state: 'running', attempt: 3, maxAttempts: 10 }, t).facts).toEqual([
      'Sending…',
      'Attempt 3 of 10',
    ]);
  });

  it('done — status, duration, captures, and the attempt it passed on', () => {
    expect(describeRunRow(passed(3, 10, []), t).facts).toEqual(['200', '18 ms', 'Passed on attempt 3 of 10']);
    expect(describeRunRow(passed(1, 1, ['token', 'ttl']), t).facts).toEqual(['200', '18 ms', '2 captures']);
  });

  it('failed — one sentence; the status and duration only when a response arrived', () => {
    const refused = describeRunRow(
      {
        ...STEP,
        state: 'settled',
        hasProduct: true,
        settlement: { state: 'failed', phase: 'fetch', reason: 'Connection refused.', attempts: 1, maxAttempts: 1 },
      },
      t,
    );
    expect(refused).toEqual({
      tone: 'failed',
      facts: ['Failed'],
      sub: { text: 'Connection refused.', tone: 'danger' },
    });

    const extract = describeRunRow(
      {
        ...STEP,
        state: 'settled',
        hasProduct: true,
        settlement: {
          state: 'failed',
          phase: 'extract',
          reason: 'Capture "name" (json-path): Path "$.user" resolved to undefined.',
          attempts: 1,
          maxAttempts: 1,
          status: 200,
          durationMs: 58,
        },
      },
      t,
    );
    expect(extract.facts).toEqual(['200', '58 ms']);
  });
});

describe('a session step’s row, in the plan’s words', () => {
  const settled = (
    settlement: Extract<WorkflowRunStepRow, { state: 'settled' }>['settlement'],
  ): WorkflowRunStepRow => ({
    ...STEP,
    state: 'settled',
    hasProduct: false,
    settlement,
  });

  it('a listen is done when its session is ready', () => {
    expect(describeRunRow(settled({ state: 'ready', readyMs: 41, captureNames: [] }), t)).toEqual({
      tone: 'passed',
      facts: ['Ready in 41 ms'],
    });
  });

  it('a send says Sent, the acknowledgement where there was one, and its captures', () => {
    expect(describeRunRow(settled({ state: 'sent', captureNames: [] }), t).facts).toEqual(['Sent']);
    expect(describeRunRow(settled({ state: 'sent', ackMs: 6, captureNames: ['name'] }), t)).toEqual({
      tone: 'passed',
      facts: ['Sent', 'Acknowledged in 6 ms', '1 capture'],
    });
  });

  it('an expect says how long after its trigger it matched', () => {
    expect(describeRunRow(settled({ state: 'matched', afterMs: 312, captureNames: ['state'] }), t)).toEqual({
      tone: 'passed',
      facts: ['Matched after 312 ms', '1 capture'],
    });
  });

  it('a step whose own deadline passed says Timed out, over the sentence that names the wait', () => {
    const reason = 'No message on devices/dev-1/status matched within 5 s of "reboot" starting.';
    expect(
      describeRunRow(
        settled({ state: 'failed', phase: 'expect', reason, attempts: 1, maxAttempts: 1, timedOut: true }),
        t,
      ),
    ).toEqual({ tone: 'failed', facts: ['Timed out'], sub: { text: reason, tone: 'danger' } });
  });
});

describe('a row while its step runs', () => {
  const running: WorkflowRunStepRow = { ...STEP, state: 'running', attempt: 1, maxAttempts: 1 };

  it('a call behind another to its origin says it waits its turn, on the attempt it is on', () => {
    expect(describeRunRow({ ...running, held: true }, t, { action: 'call' }).facts).toEqual(['Waiting its turn']);
    expect(describeRunRow({ ...running, attempt: 2, maxAttempts: 4, held: true }, t).facts).toEqual([
      'Waiting its turn',
      'Attempt 2 of 4',
    ]);
  });

  it('a call that waits as a server asked says for how long, on the attempt it is on', () => {
    const asked: WorkflowRunStepRow = {
      ...running,
      attempt: 2,
      maxAttempts: 3,
      held: true,
      heldBy: { kind: 'server', waitMs: 20_000 },
    };
    expect(describeRunRow(asked, t, { action: 'call' })).toEqual({
      tone: 'running',
      facts: ['Waiting 20.0 s, as the server asked', 'Attempt 2 of 3'],
    });
  });

  it('a call on its workflow’s wait between calls says for how long', () => {
    const paced: WorkflowRunStepRow = { ...running, held: true, heldBy: { kind: 'pace', waitMs: 2_000 } };
    expect(describeRunRow(paced, t, { action: 'call' })).toEqual({
      tone: 'running',
      facts: ['Waiting 2.0 s between calls'],
    });
  });

  it('a listen is connecting, a send is sending', () => {
    expect(describeRunRow(running, t, { action: 'listen' }).facts).toEqual(['Connecting…']);
    expect(describeRunRow(running, t, { action: 'send' }).facts).toEqual(['Sending…']);
  });

  it('an expect names what it waits for and how far into its deadline it is', () => {
    const awaiting = { address: 'devices/dev-1/status', since: 20_000, timeoutMs: 10_000 };
    expect(describeRunRow({ ...running, awaiting }, t, { action: 'expect', now: 23_200 }).facts).toEqual([
      'Waiting for devices/dev-1/status',
      '3.2 s of 10.0 s',
    ]);
    expect(describeRunRow({ ...running, awaiting }, t, { action: 'expect', now: 31_000 }).facts[1]).toBe(
      '10.0 s of 10.0 s',
    );
    expect(describeRunRow({ ...running, awaiting: { ...awaiting, address: null } }, t).facts).toEqual([
      'Waiting for a message',
    ]);
  });
});

describe('a listen row, once its session is ready', () => {
  const ready = (facts?: {
    identityGenerated?: boolean;
    cleanStart?: boolean;
    resumed?: boolean;
    granted?: number;
  }): WorkflowRunStepRow => ({
    ...STEP,
    state: 'settled',
    hasProduct: false,
    settlement: { state: 'ready', readyMs: 41, captureNames: [], ...(facts !== undefined ? { facts } : {}) },
  });

  it('reads open while the run goes, with how the session opened under it', () => {
    expect(
      describeRunRow(ready({ identityGenerated: true, cleanStart: true, resumed: false, granted: 1 }), t, {
        action: 'listen',
        session: 'open',
      }),
    ).toEqual({
      tone: 'passed',
      facts: ['Ready in 41 ms', 'open'],
      sub: { text: 'Client ID generated · Clean start · 1 subscription granted', tone: 'secondary' },
    });
  });

  it('says a stored session was resumed, under the request’s own client id', () => {
    expect(
      describeRunRow(ready({ identityGenerated: false, cleanStart: false, resumed: true, granted: 2 }), t).sub,
    ).toEqual({
      text: 'Client ID set on the request · Resumed a stored session · 2 subscriptions granted',
      tone: 'secondary',
    });
  });

  it('reads closed after the run ends, and a close that did not go cleanly says so', () => {
    expect(describeRunRow(ready(), t, { session: { stepId: 'profile', openForMs: 742 } })).toEqual({
      tone: 'passed',
      facts: ['Ready in 41 ms', 'closed after 742 ms'],
    });
    expect(
      describeRunRow(ready({ granted: 1 }), t, {
        session: { stepId: 'profile', openForMs: 5_000, warning: 'Not closed within 5 s.' },
      }).sub,
    ).toEqual({ text: 'Not closed within 5 s.', tone: 'warning' });
  });
});

describe('any action', () => {
  it('skipped says why; not run and cannot run are their own words', () => {
    expect(
      describeRunRow({ ...STEP, state: 'settled', hasProduct: false, settlement: { state: 'skipped' } }, t),
    ).toEqual({
      tone: 'skipped',
      facts: ['Skipped'],
      sub: { text: 'Its run condition was not met.', tone: 'secondary' },
    });
    expect(
      describeRunRow({ ...STEP, state: 'settled', hasProduct: false, settlement: { state: 'not-run' } }, t).facts,
    ).toEqual(['Not run']);
    expect(
      describeRunRow(
        {
          ...STEP,
          state: 'settled',
          hasProduct: false,
          settlement: { state: 'cannot-run', reason: 'Needs a newer version.' },
        },
        t,
      ),
    ).toEqual({
      tone: 'cannot-run',
      facts: ['Cannot run here'],
      sub: { text: 'Needs a newer version.', tone: 'warning' },
    });
  });
});

describe('a run in one phrase — the workflow header’s', () => {
  const LOGIN: WorkflowRunStepRow = { ...passed(1, 1, []), id: 'login', uid: 'stplogin' };
  const FAILED: WorkflowRunStepRow = {
    ...STEP,
    state: 'settled',
    hasProduct: true,
    settlement: { state: 'failed', phase: 'fetch', reason: 'Connection refused.', attempts: 1, maxAttempts: 1 },
  };

  function record(steps: WorkflowRunStepRow[], ended: WorkflowRunRecord['ended']): WorkflowRunRecord {
    return { runId: 'run-1', environmentId: null, startedAt: 100, steps, ended };
  }

  it('while it goes, how many of its steps are done', () => {
    const steps: WorkflowRunStepRow[] = [LOGIN, { ...STEP, state: 'running', attempt: 1, maxAttempts: 1 }];
    expect(describeRunStatus(record(steps, null), t)).toEqual({ text: 'Running, 1 of 2 done', tone: 'secondary' });
  });

  it('passed is the verdict’s word', () => {
    expect(describeRunStatus(record([LOGIN, passed(1, 1, [])], { ok: true, durationMs: 40 }), t)).toEqual({
      text: 'Passed',
      tone: 'secondary',
    });
  });

  it('a failed run names the step it stopped at', () => {
    expect(describeRunStatus(record([LOGIN, FAILED], { ok: false, durationMs: 40 }), t)).toEqual({
      text: 'Failed at profile',
      tone: 'danger',
    });
  });

  it('a run that failed with no failed step says Failed', () => {
    expect(describeRunStatus(record([LOGIN], { ok: false, durationMs: 40 }), t)).toEqual({
      text: 'Failed',
      tone: 'danger',
    });
  });

  it('a run no step of which could run says so', () => {
    const refused: WorkflowRunStepRow = {
      ...STEP,
      state: 'settled',
      hasProduct: false,
      settlement: { state: 'cannot-run', reason: 'Needs a newer version.' },
    };
    expect(describeRunStatus(record([refused], { ok: false, durationMs: 0 }), t)).toEqual({
      text: 'Cannot run here',
      tone: 'warning',
    });
    expect(describeRunSentence(record([refused], { ok: false, durationMs: 0 }), t)).toBe('No step ran.');
  });

  it('in one sentence: where it is, where it stopped and why, or that it passed', () => {
    const running: WorkflowRunStepRow = { ...STEP, state: 'running', attempt: 1, maxAttempts: 1 };
    const waiting: WorkflowRunStepRow = { ...STEP, state: 'waiting' };
    const timedOut: WorkflowRunStepRow = {
      ...STEP,
      state: 'settled',
      hasProduct: false,
      settlement: {
        state: 'failed',
        phase: 'fetch',
        reason: 'No message matched within 1.5 s.',
        attempts: 1,
        maxAttempts: 1,
        timedOut: true,
      },
    };
    const skipped: WorkflowRunStepRow = {
      ...STEP,
      state: 'settled',
      hasProduct: false,
      settlement: { state: 'skipped' },
    };

    expect(describeRunSentence(record([LOGIN, running], null), t)).toBe('Running now, at profile.');
    expect(describeRunSentence(record([LOGIN, waiting], null), t)).toBe('Running now.');
    expect(describeRunSentence(record([LOGIN, FAILED], { ok: false, durationMs: 40 }), t)).toBe(
      'profile failed, and the run ended there.',
    );
    expect(describeRunSentence(record([LOGIN, timedOut], { ok: false, durationMs: 40 }), t)).toBe(
      'profile timed out, and the run ended there.',
    );
    expect(describeRunSentence(record([LOGIN, passed(1, 1, [])], { ok: true, durationMs: 40 }), t)).toBe(
      'Every step passed.',
    );
    expect(describeRunSentence(record([LOGIN, skipped], { ok: true, durationMs: 40 }), t)).toBe(
      'Passed. Some steps were skipped by their run condition.',
    );
  });

  it('as a row of the History: how its steps ended, by the Last run card’s words; while it goes, how many are done', () => {
    const settled = (state: 'skipped' | 'not-run'): WorkflowRunStepRow => ({
      ...STEP,
      state: 'settled',
      hasProduct: false,
      settlement: { state },
    });
    const running: WorkflowRunStepRow = { ...STEP, state: 'running', attempt: 1, maxAttempts: 1 };

    expect(describeRunSteps(record([LOGIN, running], null), t)).toBe('1 of 2 done');
    expect(describeRunSteps(record([LOGIN, passed(1, 1, [])], { ok: true, durationMs: 40 }), t)).toBe('Passed 2');
    expect(
      describeRunSteps(
        record([LOGIN, settled('skipped'), FAILED, settled('not-run')], { ok: false, durationMs: 40 }),
        t,
      ),
    ).toBe('Passed 1 · Failed 1 · Skipped 1 · Not run 1');
  });
});

describe('a run a person stopped', () => {
  const settled = (id: string, state: 'stopped' | 'not-run'): WorkflowRunStepRow => ({
    id,
    uid: 'stpother',
    state: 'settled',
    hasProduct: false,
    settlement: { state },
  });
  const LOGIN: WorkflowRunStepRow = { ...passed(1, 1, []), id: 'login', uid: 'stplogin' };
  const stoppedAt: WorkflowRunRecord = {
    runId: 'run-1',
    environmentId: null,
    startedAt: 100,
    steps: [LOGIN, settled('status', 'stopped'), settled('report', 'not-run')],
    ended: { ok: false, durationMs: 12_400, stopped: true },
  };
  const stoppedBetween: WorkflowRunRecord = {
    ...stoppedAt,
    steps: [LOGIN, settled('status', 'not-run'), settled('report', 'not-run')],
  };

  it('its step says Stopped, with no sentence under it', () => {
    expect(describeRunRow(settled('status', 'stopped'), t)).toEqual({ tone: 'stopped', facts: ['Stopped'] });
  });

  it('the header names the step it was stopped at, in grey', () => {
    expect(describeRunStatus(stoppedAt, t)).toEqual({ text: 'Stopped at status', tone: 'secondary' });
    expect(describeRunStatus(stoppedBetween, t)).toEqual({ text: 'Stopped', tone: 'secondary' });
  });

  it('in one sentence, and as a row of the History', () => {
    expect(describeRunSentence(stoppedAt, t)).toBe('The run was stopped at status.');
    expect(describeRunSentence(stoppedBetween, t)).toBe('The run was stopped.');
    expect(describeRunSteps(stoppedAt, t)).toBe('Passed 1 · Stopped 1 · Not run 1');
  });

  it('a Workflow Status row says so until the row is written again', () => {
    // The run ended at 12,500: a row last written before that says it, one written after does not.
    expect(describeRowRun(stoppedAt, 12_000, t)).toEqual({ text: 'Stopped at status', state: 'stopped' });
    expect(describeRowRun(stoppedBetween, 0, t)).toEqual({ text: 'Stopped', state: 'stopped' });
    expect(describeRowRun(stoppedAt, 12_501, t)).toBeNull();
  });
});

describe('a Workflow Status row’s line for the page’s newest run', () => {
  const going = (trigger?: RunTrigger): WorkflowRunRecord => ({
    runId: 'run-1',
    environmentId: null,
    startedAt: 100,
    ...(trigger !== undefined ? { trigger } : {}),
    steps: [
      { ...passed(1, 1, []), id: 'login', uid: 'stplogin' },
      { id: 'token', uid: 'stptoken', state: 'running', attempt: 1, maxAttempts: 1 },
    ],
    ended: null,
  });

  it('says a going run as the header does, with what started it where nobody pressed', () => {
    expect(describeRowRun(going('schedule'), 0, t)).toEqual({
      text: 'Running, 1 of 2 done · Schedule',
      state: 'going',
    });
    expect(describeRowRun(going('agent'), 0, t)).toEqual({ text: 'Running, 1 of 2 done · Agent', state: 'going' });
    expect(describeRowRun(going('manual'), 0, t)).toEqual({ text: 'Running, 1 of 2 done', state: 'going' });
    expect(describeRowRun(going(), 0, t)).toEqual({ text: 'Running, 1 of 2 done', state: 'going' });
  });

  it('says nothing with no run, or of a run that passed or failed — the row’s own lines hold those', () => {
    expect(describeRowRun(null, 0, t)).toBeNull();
    expect(describeRowRun({ ...going('schedule'), ended: { ok: true, durationMs: 40 } }, 0, t)).toBeNull();
    expect(describeRowRun({ ...going('schedule'), ended: { ok: false, durationMs: 40 } }, 0, t)).toBeNull();
  });
});

describe('when a run began, on the clock', () => {
  const now = new Date(2026, 10, 27, 16, 30, 0).getTime();

  it('a run of today says its time to the second', () => {
    expect(formatRunWhen(new Date(2026, 10, 27, 14, 2, 11).getTime(), now, 'en-GB')).toBe('14:02:11');
  });

  it('an earlier run says its day and its time', () => {
    expect(formatRunWhen(new Date(2026, 10, 26, 14, 2, 11).getTime(), now, 'en-GB')).toBe('26 Nov, 14:02');
  });
});
