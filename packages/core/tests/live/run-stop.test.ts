/**
 * A stop from outside a run (the workflow runs plan, Decisions log, S45).
 *
 * Every wait races it: a call on the wire or held on the rate limit, a
 * retry's and a poll's wait, a session becoming ready, a send not yet
 * acknowledged, a window waiting for its message. The step in flight
 * settles as stopped, the steps it never reached as not run, an open
 * session is closed, and the run's end says it was stopped.
 */

import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import type { FetchAdapter, StepSend } from '../../src/live/chain-runner';
import { runChain } from '../../src/live/chain-runner';
import type { StepResponse } from '../../src/live/extractor';
import type { WorkflowRunEvent } from '../../src/live/run-events';
import type {
  RunSession,
  SessionHost,
  SessionMessage,
  SessionOpening,
  SessionOpenResult,
  SessionSendResult,
} from '../../src/live/session-port';
import { isKnownStep } from '../../src/live/step-actions';
import { LiveWorkflowSchema } from '../../src/schemas/live';
import type { ChainWorkflow, LiveWorkflow } from '../../src/types/live';

const STATUS_TOPIC = 'devices/dev-1/status';

const LOGIN = { uid: 'stplogin', id: 'login', requestUid: 'httpreq0', captures: [] };
const LISTEN = {
  uid: 'stplistn',
  id: 'probe',
  action: 'listen',
  sessionRequestUid: 'mqttreq1',
  timeoutMs: 10_000,
  captures: [],
};
const REBOOT = { uid: 'stpreboo', id: 'reboot', requestUid: 'httpreq1', captures: [] };
const STATUS = {
  uid: 'stpexpct',
  id: 'status',
  action: 'expect',
  on: 'probe',
  after: 'reboot',
  address: STATUS_TOPIC,
  match: [{ kind: 'equals', uid: 'crtstate', extractor: { kind: 'json-path', path: '$.state' }, value: 'rebooting' }],
  timeoutMs: 30_000,
  captures: [],
};
const RENAME = { uid: 'stpsend0', id: 'rename', action: 'send', on: 'probe', messageUid: 'msgname1', captures: [] };
const REPORT = { uid: 'stpreprt', id: 'report', requestUid: 'httpreq2', captures: [] };

const CONTEXT = { workflowUid: 'wfdevice', workspaceId: 'ws-devices', environmentId: null };

function isChainWorkflow(workflow: LiveWorkflow): workflow is ChainWorkflow {
  return workflow.steps.every(isKnownStep);
}

function scenario(steps: unknown[]): ChainWorkflow {
  const workflow = v.parse(LiveWorkflowSchema, {
    schemaVersion: 5,
    uid: 'wfdevice',
    path: 'live-workflows/reboot-wfdevice',
    name: 'Reboot',
    steps,
    refresh: { kind: 'manual' },
    enabled: true,
    published: true,
  });
  if (!isChainWorkflow(workflow)) throw new Error('the scenario holds a step the runner does not know');
  return workflow;
}

function response(body = '{}'): StepResponse {
  return { status: 200, statusText: 'OK', url: 'https://api.openheaders.io/devices/dev-1', headers: [], body };
}

/** Let the run go as far as it can without the test's next move. */
function settle(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function never<T>(): Promise<T> {
  return new Promise<T>(() => {});
}

function deferred<T>() {
  let resolve: (value: T) => void = () => {};
  let reject: (error: Error) => void = () => {};
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

function rig(steps: unknown[]) {
  let clock = 1_000;
  let position = 0;
  let opening: SessionOpening | null = null;
  const log: string[] = [];
  const events: WorkflowRunEvent[] = [];
  const stopping = new AbortController();
  const fake = {
    open: (): Promise<SessionOpenResult> => Promise.resolve({ ok: true, session }),
    send: (): Promise<SessionSendResult> => never<SessionSendResult>(),
  };
  const session: RunSession = {
    position: () => position,
    matchesAddress: (address, landed) => landed.address === address,
    send: () => fake.send(),
    endInput: async () => {},
    end: async () => {
      log.push('end');
      return {};
    },
  };
  const host: SessionHost = {
    open: (_step, opened) => {
      log.push('open');
      opening = opened;
      return fake.open();
    },
  };
  return {
    events,
    log,
    fake,
    session,
    opening: (): SessionOpening | null => opening,
    advance(ms: number): void {
      clock += ms;
    },
    stop(): void {
      stopping.abort();
    },
    deliver(body: string): SessionMessage {
      const message: SessionMessage = {
        position,
        at: clock,
        address: STATUS_TOPIC,
        body,
        fields: [{ key: 'topic', value: STATUS_TOPIC }],
        stored: false,
      };
      position += 1;
      opening?.onMessage(message);
      return message;
    },
    start: (executeStep: FetchAdapter['executeStep'], sleep: (ms: number) => Promise<void> = async () => {}) =>
      runChain({
        workflow: scenario(steps),
        adapter: { executeStep },
        context: CONTEXT,
        now: () => clock,
        // No deadline passes in these cases: only the stop ends a wait.
        timer: () => never<void>(),
        sleep,
        onEvent: (event) => events.push(event),
        sessions: host,
        stop: stopping.signal,
      }),
    lines: (): string[] =>
      events.map((event) => {
        if (event.type === 'step-settle') return `settle ${event.stepId} ${event.settlement.state}`;
        if (event.type === 'begin' || event.type === 'end') return event.type;
        return `${event.type} ${event.stepId}`;
      }),
    settlementOf: (stepId: string) =>
      events.flatMap((event) => (event.type === 'step-settle' && event.stepId === stepId ? [event] : []))[0],
  };
}

describe('a call, stopped', () => {
  it('on the wire: its step stops, the rest never run, and the end says the run was stopped', async () => {
    const { start, stop, advance, lines, events } = rig([LOGIN, REBOOT, REPORT]);
    const sends: Array<StepSend | undefined> = [];
    const wire = deferred<StepResponse>();
    const running = start(async (step, _captures, _context, send) => {
      sends.push(send);
      return step.id === 'reboot' ? wire.promise : response();
    });
    await settle();
    advance(4_000);
    stop();

    expect(await running).toEqual({ ok: false, stopped: true, stoppedStepId: 'reboot' });
    expect(lines()).toEqual([
      'begin',
      'step-start login',
      'settle login passed',
      'step-start reboot',
      'settle reboot stopped',
      'settle report not-run',
      'end',
    ]);
    expect(events.at(-1)).toEqual({ type: 'end', at: 5_000, ok: false, durationMs: 4_000, stopped: true });
    expect(sends).toHaveLength(2);
    expect(sends[1]?.signal?.aborted).toBe(true);

    // What the cut call answers afterwards is nobody's.
    wire.reject(new Error('Request stopped before a response arrived.'));
    await settle();
    expect(lines().at(-1)).toBe('end');
  });

  it('over an adapter that throws as it is cut: stopped, never failed, never tried again', async () => {
    const { start, stop, lines, settlementOf } = rig([{ ...REBOOT, retry: { maxAttempts: 3, delayMs: 0 } }]);
    let sent = 0;
    const running = start((_step, _captures, _context, send) => {
      sent += 1;
      return new Promise<StepResponse>((_resolve, reject) => {
        send?.signal?.addEventListener('abort', () => reject(new Error('Request stopped before a response arrived.')));
      });
    });
    await settle();
    stop();

    expect(await running).toEqual({ ok: false, stopped: true, stoppedStepId: 'reboot' });
    expect(settlementOf('reboot')).toMatchObject({ settlement: { state: 'stopped' } });
    expect(settlementOf('reboot')).not.toHaveProperty('product');
    expect(lines()).toEqual(['begin', 'step-start reboot', 'settle reboot stopped', 'end']);
    expect(sent).toBe(1);
  });

  it('held on the rate limit: it never leaves, and a slot that comes late says nothing', async () => {
    const { start, stop, lines } = rig([REBOOT, REPORT]);
    let held: StepSend | undefined;
    const running = start((_step, _captures, _context, send) => {
      held = send;
      send?.onHeld();
      return never<StepResponse>();
    });
    await settle();
    stop();

    expect(await running).toEqual({ ok: false, stopped: true, stoppedStepId: 'reboot' });
    const ended = [
      'begin',
      'step-start reboot',
      'step-hold reboot',
      'settle reboot stopped',
      'settle report not-run',
      'end',
    ];
    expect(lines()).toEqual(ended);

    held?.onLeave();
    held?.onHeld();
    expect(lines()).toEqual(ended);
  });

  it('in a retry’s wait: no further send', async () => {
    const { start, stop, lines } = rig([{ ...REBOOT, retry: { maxAttempts: 3, delayMs: 400 } }]);
    let sent = 0;
    const waits: number[] = [];
    const running = start(
      async () => {
        sent += 1;
        throw new Error('Connection refused by 127.0.0.1:3000.');
      },
      (ms) => {
        waits.push(ms);
        return never<void>();
      },
    );
    await settle();
    stop();

    expect(await running).toEqual({ ok: false, stopped: true, stoppedStepId: 'reboot' });
    expect(lines()).toEqual(['begin', 'step-start reboot', 'attempt-end reboot', 'settle reboot stopped', 'end']);
    expect(waits).toEqual([400]);
    expect(sent).toBe(1);
  });

  it('in a poll’s wait: no further send', async () => {
    const polled = {
      ...REBOOT,
      successCriteria: [
        { kind: 'equals', uid: 'crtdone0', extractor: { kind: 'json-path', path: '$.done' }, value: 'yes' },
      ],
      poll: { maxAttempts: 3, delayMs: 500 },
    };
    const { start, stop, lines } = rig([polled]);
    let sent = 0;
    const running = start(
      async () => {
        sent += 1;
        return response('{"done":"no"}');
      },
      () => never<void>(),
    );
    await settle();
    stop();

    expect(await running).toEqual({ ok: false, stopped: true, stoppedStepId: 'reboot' });
    expect(lines()).toEqual(['begin', 'step-start reboot', 'attempt-end reboot', 'settle reboot stopped', 'end']);
    expect(sent).toBe(1);
  });
});

describe('a session step, stopped', () => {
  it('a listen still becoming ready is given up, and a session that opens late is ended', async () => {
    const { start, stop, fake, session, opening, log, lines, events } = rig([LISTEN, REBOOT]);
    const connecting = deferred<SessionOpenResult>();
    fake.open = () => connecting.promise;
    const running = start(async () => response());
    await settle();
    stop();

    expect(await running).toEqual({ ok: false, stopped: true, stoppedStepId: 'probe' });
    expect(lines()).toEqual(['begin', 'step-start probe', 'settle probe stopped', 'settle reboot not-run', 'end']);
    expect(events.at(-1)).not.toHaveProperty('sessions');
    expect(opening()?.signal.aborted).toBe(true);

    connecting.resolve({ ok: true, session });
    await settle();
    expect(log).toEqual(['open', 'end']);
  });

  it('a send not yet acknowledged stops, and its session is closed', async () => {
    const { start, stop, log, lines } = rig([LISTEN, RENAME]);
    const running = start(async () => response());
    await settle();
    stop();

    expect(await running).toEqual({ ok: false, stopped: true, stoppedStepId: 'rename' });
    expect(lines()).toEqual([
      'begin',
      'step-start probe',
      'settle probe ready',
      'step-start rename',
      'settle rename stopped',
      'end',
    ]);
    expect(log).toEqual(['open', 'end']);
  });

  it('an expect keeps what its window held, and its session is closed cleanly', async () => {
    const { start, stop, advance, deliver, log, lines, settlementOf, events } = rig([LISTEN, REBOOT, STATUS, REPORT]);
    const running = start(async () => response());
    await settle();
    const online = deliver('{"state":"online"}');
    await settle();
    advance(12_000);
    stop();

    expect(await running).toEqual({ ok: false, stopped: true, stoppedStepId: 'status' });
    expect(lines()).toEqual([
      'begin',
      'step-start probe',
      'settle probe ready',
      'step-start reboot',
      'settle reboot passed',
      'step-start status',
      'settle status stopped',
      'settle report not-run',
      'end',
    ]);
    expect(settlementOf('status')).toMatchObject({
      settlement: { state: 'stopped' },
      product: { kind: 'message', message: null, window: [{ message: online, outcome: 'not-matched' }] },
    });
    expect(events.at(-1)).toEqual({
      type: 'end',
      at: 13_000,
      ok: false,
      durationMs: 12_000,
      stopped: true,
      sessions: [{ stepId: 'probe', openForMs: 12_000 }],
    });
    expect(log).toEqual(['open', 'end']);
  });
});

describe('a stop outside a step', () => {
  it('before the first step: none is in flight, none starts, none is sent', async () => {
    const { start, stop, lines } = rig([LOGIN, REBOOT]);
    let sent = 0;
    stop();
    const outcome = await start(async () => {
      sent += 1;
      return response();
    });

    expect(outcome).toEqual({ ok: false, stopped: true, stoppedStepId: null });
    expect(lines()).toEqual(['begin', 'settle login not-run', 'settle reboot not-run', 'end']);
    expect(sent).toBe(0);
  });

  it('after the last step settled: the run passed', async () => {
    const { start, stop, events } = rig([LOGIN]);
    const outcome = await start(async () => response());
    stop();

    expect(outcome.ok).toBe(true);
    expect(events.at(-1)).toEqual({ type: 'end', at: 1_000, ok: true, durationMs: 0 });
  });
});

describe('a run nothing can stop', () => {
  it('hands its calls no signal, and its end says nothing of a stop', async () => {
    const events: WorkflowRunEvent[] = [];
    const sends: Array<StepSend | undefined> = [];
    const outcome = await runChain({
      workflow: scenario([LOGIN]),
      adapter: {
        executeStep: async (_step, _captures, _context, send) => {
          sends.push(send);
          return response();
        },
      },
      context: CONTEXT,
      now: () => 1_000,
      onEvent: (event) => events.push(event),
    });

    expect(outcome.ok).toBe(true);
    expect(sends[0]).not.toHaveProperty('signal');
    expect(events.at(-1)).toEqual({ type: 'end', at: 1_000, ok: true, durationMs: 0 });
  });
});
