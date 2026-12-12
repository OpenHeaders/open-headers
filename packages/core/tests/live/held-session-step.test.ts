/**
 * A workflow's session this device holds back (trust at arrival): where
 * it went without a script or a secret its `listen` fails by what it went
 * without, ready or not, and the session is ended; a `send` whose message
 * went without a secret fails the same way, its captures unread; and a
 * held session that went without nothing runs as any other.
 */

import { describe, expect, it, vi } from 'vitest';
import { type FetchAdapter, runChain } from '../../src/live/chain-runner';
import type { WorkflowRunEvent } from '../../src/live/run-events';
import type { SessionMessage, SessionOpenResult, SessionSendResult } from '../../src/live/session-port';
import { SESSION_CLOSE_DEADLINE_MS } from '../../src/live/session-step-runner';
import type { ExecutedHeldBack, LiveHeldBack, SentAsWrittenReference } from '../../src/types';
import type {
  CallWorkflowStep,
  ChainWorkflow,
  ExpectWorkflowStep,
  ListenWorkflowStep,
  SendWorkflowStep,
} from '../../src/types/live';

const context = { workflowUid: 'wfdevice', workspaceId: 'ws-devices', environmentId: null };

const TWO_HOOKS: ExecutedHeldBack = {
  scripts: [
    { kind: 'mqtt-before-connect', level: 'collection', uid: 'rcol0001', name: 'Arrived' },
    { kind: 'mqtt-on-message', level: 'request', uid: 'mqttreq1', name: 'Probe' },
  ],
};

const ONE_SECRET: SentAsWrittenReference[] = [
  { reference: 'vault.api_key', hint: 'Not read: this device has not trusted this request yet.', kind: 'held' },
];

const PLAIN_MISS: SentAsWrittenReference[] = [
  { reference: 'vault.no_such_entry', hint: 'Set this secret in the Vault.' },
];

const line = (went: string): string =>
  `This device has not trusted this request yet: ${went}. Trust it in the app, then run again.`;

const LISTEN: ListenWorkflowStep = {
  uid: 'stplistn',
  id: 'probe',
  action: 'listen',
  sessionRequestUid: 'mqttreq1',
  timeoutMs: 10_000,
  captures: [],
};

const RENAME: SendWorkflowStep = {
  uid: 'stpsend0',
  id: 'rename',
  action: 'send',
  on: 'probe',
  messageUid: 'msgname1',
  captures: [{ uid: 'capname0', name: 'name', extractor: { kind: 'json-path', path: '$.name' } }],
};

const REBOOT: CallWorkflowStep = {
  uid: 'stpcall0',
  id: 'reboot',
  requestUid: 'httpreq1',
  captures: [{ uid: 'capcmd00', name: 'command', extractor: { kind: 'json-path', path: '$.command' } }],
};

const STATUS: ExpectWorkflowStep = {
  uid: 'stpexpct',
  id: 'status',
  action: 'expect',
  on: 'probe',
  after: 'reboot',
  address: 'devices/dev-1/status',
  match: [],
  timeoutMs: 10_000,
  captures: [{ uid: 'capstate', name: 'state', extractor: { kind: 'json-path', path: '$.state' } }],
};

function workflow(steps: ChainWorkflow['steps']): ChainWorkflow {
  return {
    schemaVersion: 5,
    uid: 'wfdevice',
    path: 'live-workflows/reboot-wfdevice',
    name: 'Reboot',
    enabled: true,
    refresh: { kind: 'manual' },
    steps,
  };
}

const SENT: SessionMessage = {
  position: 0,
  at: 1_000,
  address: 'devices/dev-1/name',
  body: '{"name":"{{vault.api_key}}-1"}',
  fields: [{ key: 'topic', value: 'devices/dev-1/name' }],
  stored: false,
};

/** A session behind the port that answers as told — what its executor recorded of a hold rides `held`. */
function sessionRig(answers: {
  open?: (session: SessionOpenResult) => SessionOpenResult;
  send?: SessionSendResult;
  /** How the session’s `end` settles; at once when unset. */
  end?: () => Promise<{ warning?: string }>;
  /** The run’s deadlines; the runner’s own when unset. */
  timer?: (ms: number, signal: AbortSignal) => Promise<void>;
}) {
  const ended = vi.fn(answers.end ?? (async () => ({})));
  const sent = vi.fn(async (): Promise<SessionSendResult> => answers.send ?? { ok: true, message: SENT });
  const ready: SessionOpenResult = {
    ok: true,
    session: {
      position: () => 0,
      matchesAddress: (address, message) => message.address === address,
      send: sent,
      endInput: async () => {},
      end: ended,
    },
  };
  const opened = vi.fn(async (): Promise<SessionOpenResult> => answers.open?.(ready) ?? ready);
  const executeStep = vi.fn(async () => ({
    status: 200,
    statusText: 'OK',
    url: 'https://api.openheaders.io/devices/dev-1/reboot',
    headers: [],
    body: '{"command":"reboot"}',
  }));
  const adapter: FetchAdapter = { executeStep };
  const events: WorkflowRunEvent[] = [];
  const run = (steps: ChainWorkflow['steps']) =>
    runChain({
      workflow: workflow(steps),
      adapter,
      context,
      now: () => 1_000,
      onEvent: (event) => events.push(event),
      sessions: { open: opened },
      ...(answers.timer !== undefined ? { timer: answers.timer } : {}),
    });
  return { run, events, ended, sent, opened, calls: () => executeStep.mock.calls.length };
}

const heldOpen =
  (held: LiveHeldBack) =>
  (ready: SessionOpenResult): SessionOpenResult => ({ ...ready, held });

describe('a held session of a workflow', () => {
  it('fails its listen by what it went without, though the session is ready', async () => {
    const rig = sessionRig({ open: heldOpen({ heldBack: TWO_HOOKS }) });
    const outcome = await rig.run([LISTEN, REBOOT, STATUS]);

    expect(outcome).toMatchObject({
      ok: false,
      failedStepId: 'probe',
      failedPhase: 'held',
      failedReason: line('2 scripts not run'),
      attemptsMade: 1,
    });
    if (!outcome.ok) expect(outcome.partialStepCaptures.size).toBe(0);
    expect(rig.opened).toHaveBeenCalledTimes(1);
    expect(rig.calls()).toBe(0);
  });

  it('ends the session it will not use, and the run counts no session as its own', async () => {
    const rig = sessionRig({ open: heldOpen({ heldBack: TWO_HOOKS }) });
    await rig.run([LISTEN, REBOOT, STATUS]);

    expect(rig.ended).toHaveBeenCalledTimes(1);
    expect(rig.events.filter((event) => event.type === 'step-settle' || event.type === 'end')).toEqual([
      {
        type: 'step-settle',
        at: 1_000,
        stepId: 'probe',
        settlement: {
          state: 'failed',
          phase: 'held',
          reason: line('2 scripts not run'),
          attempts: 1,
          maxAttempts: 1,
        },
      },
      { type: 'step-settle', at: 1_000, stepId: 'reboot', settlement: { state: 'not-run' } },
      { type: 'step-settle', at: 1_000, stepId: 'status', settlement: { state: 'not-run' } },
      { type: 'end', at: 1_000, ok: false, durationMs: 0 },
    ]);
  });

  it('waits for the end it asked for, and no longer than the close deadline', async () => {
    const deadlines: Array<{ ms: number; pass: () => void }> = [];
    const rig = sessionRig({
      open: heldOpen({ heldBack: TWO_HOOKS }),
      end: () => new Promise(() => {}),
      timer: (ms) => new Promise<void>((pass) => deadlines.push({ ms, pass })),
    });
    const run = rig.run([LISTEN, REBOOT]);
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(rig.ended).toHaveBeenCalledTimes(1);
    expect(rig.events.some((event) => event.type === 'step-settle')).toBe(false);
    const close = deadlines.find((deadline) => deadline.ms === SESSION_CLOSE_DEADLINE_MS);
    expect(close).toBeDefined();
    close?.pass();

    expect(await run).toMatchObject({
      ok: false,
      failedStepId: 'probe',
      failedPhase: 'held',
      failedReason: line('2 scripts not run'),
    });
  });

  it('fails by what it went without though the end it asked for threw', async () => {
    const rig = sessionRig({
      open: heldOpen({ heldBack: TWO_HOOKS }),
      end: async () => {
        throw new Error('The socket is gone.');
      },
    });

    expect(await rig.run([LISTEN, REBOOT])).toMatchObject({
      ok: false,
      failedStepId: 'probe',
      failedPhase: 'held',
      failedReason: line('2 scripts not run'),
    });
    expect(rig.calls()).toBe(0);
  });

  it('holds a secret not read as it holds a script not run, and counts both', async () => {
    const secret = sessionRig({ open: heldOpen({ sentAsWritten: ONE_SECRET }) });
    expect(await secret.run([LISTEN])).toMatchObject({
      ok: false,
      failedPhase: 'held',
      failedReason: line("1 of this device's secrets not read"),
    });

    const both = sessionRig({
      open: heldOpen({ heldBack: { ...TWO_HOOKS, clientCertificate: 'dev-cert' }, sentAsWritten: ONE_SECRET }),
    });
    expect(await both.run([LISTEN])).toMatchObject({
      failedPhase: 'held',
      failedReason: line("2 scripts not run, 2 of this device's secrets not read"),
    });
  });

  it('outranks an open that failed too', async () => {
    const rig = sessionRig({
      open: () => ({
        ok: false,
        reason: 'The broker refused the connection: Not authorized (code 135).',
        held: { sentAsWritten: ONE_SECRET },
      }),
    });
    const outcome = await rig.run([LISTEN, REBOOT]);

    expect(outcome).toMatchObject({
      ok: false,
      failedStepId: 'probe',
      failedPhase: 'held',
      failedReason: line("1 of this device's secrets not read"),
    });
    expect(rig.ended).not.toHaveBeenCalled();
  });

  it('leaves an open that failed with no hold a listen failure, in the session’s own words', async () => {
    const reason = 'The broker refused the connection: Not authorized (code 135).';
    const rig = sessionRig({ open: () => ({ ok: false, reason }) });
    expect(await rig.run([LISTEN])).toMatchObject({ ok: false, failedPhase: 'listen', failedReason: reason });
  });

  it('runs as any other where it went without nothing', async () => {
    const rig = sessionRig({ open: heldOpen({ heldBack: { scripts: [] }, sentAsWritten: PLAIN_MISS }) });
    const outcome = await rig.run([LISTEN, RENAME]);

    expect(outcome.ok).toBe(true);
    expect(rig.sent).toHaveBeenCalledTimes(1);
    // The run ends the session at its own end, once.
    expect(rig.ended).toHaveBeenCalledTimes(1);
    expect(rig.events.find((event) => event.type === 'end')).toMatchObject({
      ok: true,
      sessions: [{ stepId: 'probe' }],
    });
  });
});

describe('a send on a held session of a workflow', () => {
  it('fails by the secret its message went without, its captures unread', async () => {
    const rig = sessionRig({ send: { ok: true, message: SENT, held: { sentAsWritten: ONE_SECRET } } });
    const outcome = await rig.run([LISTEN, RENAME, REBOOT]);

    expect(outcome).toMatchObject({
      ok: false,
      failedStepId: 'rename',
      failedPhase: 'held',
      failedReason: line("1 of this device's secrets not read"),
      attemptsMade: 1,
    });
    if (!outcome.ok) expect(outcome.partialStepCaptures.has('rename')).toBe(false);
    expect(rig.sent).toHaveBeenCalledTimes(1);
    expect(rig.calls()).toBe(0);
  });

  it('says so on the run, with the message as it went for whoever opens the step', async () => {
    const rig = sessionRig({ send: { ok: true, message: SENT, held: { sentAsWritten: ONE_SECRET } } });
    await rig.run([LISTEN, RENAME]);

    expect(rig.events.find((event) => event.type === 'step-settle' && event.stepId === 'rename')).toEqual({
      type: 'step-settle',
      at: 1_000,
      stepId: 'rename',
      settlement: {
        state: 'failed',
        phase: 'held',
        reason: line("1 of this device's secrets not read"),
        attempts: 1,
        maxAttempts: 1,
      },
      product: { kind: 'message', message: SENT },
    });
    // The session was the run's: it is ended with the run, and said.
    expect(rig.ended).toHaveBeenCalledTimes(1);
    expect(rig.events.find((event) => event.type === 'end')).toMatchObject({
      ok: false,
      sessions: [{ stepId: 'probe' }],
    });
  });

  it('runs as any other where its message went without nothing', async () => {
    const plain = { ...SENT, body: '{"name":"n-1"}' };
    const rig = sessionRig({ send: { ok: true, message: plain, held: { sentAsWritten: PLAIN_MISS } } });
    const outcome = await rig.run([LISTEN, RENAME]);

    expect(outcome.ok).toBe(true);
    if (outcome.ok) expect(outcome.stepCaptures.get('rename')?.get('name')).toBe('n-1');
  });
});
