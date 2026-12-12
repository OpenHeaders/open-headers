/**
 * A workflow's template outside a request that names what this device
 * holds back (trust at arrival): the step fails by the hold's own line in
 * the held phase — a call before it is sent, an `expect` without waiting
 * for a message — and a template nothing answers fails as it always did.
 */

import { describe, expect, it, vi } from 'vitest';
import { type FetchAdapter, runChain, type TemplateResolver } from '../../src/live/chain-runner';
import { HeldTemplateError } from '../../src/live/held-template';
import type { WorkflowRunEvent } from '../../src/live/run-events';
import type { SessionOpenResult } from '../../src/live/session-port';
import type {
  CallWorkflowStep,
  ChainWorkflow,
  Criterion,
  ExpectWorkflowStep,
  ListenWorkflowStep,
} from '../../src/types/live';

const context = { workflowUid: 'wfdevice', workspaceId: 'ws-devices', environmentId: null };

const line = (secrets: number): string =>
  `This device has not trusted this workspace yet: ${secrets} of this device's secrets not read. Trust it in the app, then run again.`;

const equals = (value: string): Criterion => ({
  kind: 'equals',
  uid: 'crtstate',
  extractor: { kind: 'json-path', path: '$.state' },
  value,
});

const LISTEN: ListenWorkflowStep = {
  uid: 'stplistn',
  id: 'probe',
  action: 'listen',
  sessionRequestUid: 'mqttreq1',
  timeoutMs: 10_000,
  captures: [],
};

function call(overrides: Partial<CallWorkflowStep> = {}): CallWorkflowStep {
  return {
    uid: 'stpcall0',
    id: 'reboot',
    requestUid: 'httpreq1',
    captures: [{ uid: 'capstate', name: 'state', extractor: { kind: 'json-path', path: '$.state' } }],
    ...overrides,
  };
}

function expectStep(overrides: Partial<ExpectWorkflowStep> = {}): ExpectWorkflowStep {
  return {
    uid: 'stpexpct',
    id: 'status',
    action: 'expect',
    on: 'probe',
    after: 'reboot',
    match: [],
    timeoutMs: 10_000,
    captures: [],
    ...overrides,
  };
}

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

/** A host's resolver on a held workspace: `{{vault.api_key}}` is taken, `{{MISSING}}` is answered by nothing. */
const resolveTemplate: TemplateResolver = async (template) => {
  const taken = template.split('{{vault.api_key}}').length - 1;
  if (taken > 0) throw new HeldTemplateError(taken);
  if (template.includes('{{MISSING}}')) throw new Error('{{MISSING}}: Not found.');
  return { value: template, sensitive: false };
};

function rig() {
  const executeStep = vi.fn(async () => ({
    status: 200,
    statusText: 'OK',
    url: 'https://api.openheaders.io/devices/dev-1/reboot',
    headers: [],
    body: '{"state":"k-john-doe"}',
  }));
  const adapter: FetchAdapter = { executeStep };
  const ended = vi.fn(async () => ({}));
  const ready: SessionOpenResult = {
    ok: true,
    session: {
      position: () => 0,
      matchesAddress: (address, message) => message.address === address,
      send: async () => ({ ok: false, reason: 'no send here' }),
      endInput: async () => {},
      end: ended,
    },
  };
  const events: WorkflowRunEvent[] = [];
  const run = (steps: ChainWorkflow['steps']) =>
    runChain({
      workflow: workflow(steps),
      adapter,
      context,
      now: () => 1_000,
      onEvent: (event) => events.push(event),
      sessions: { open: async () => ready },
      resolveTemplate,
    });
  const settled = (stepId: string) => events.find((event) => event.type === 'step-settle' && event.stepId === stepId);
  return { run, events, settled, ended, sends: () => executeStep.mock.calls.length };
}

describe('a criterion of a held workflow that names one of the device’s secrets', () => {
  it('fails the call by the hold’s line before it is sent', async () => {
    const { run, settled, sends } = rig();
    const outcome = await run([call({ successCriteria: [equals('{{vault.api_key}}')] })]);

    expect(outcome).toMatchObject({ ok: false, failedStepId: 'reboot', failedPhase: 'held', failedReason: line(1) });
    expect(sends()).toBe(0);
    expect(settled('reboot')).toMatchObject({
      settlement: { state: 'failed', phase: 'held', reason: line(1), attempts: 0, maxAttempts: 1 },
    });
  });

  it('counts every reference the hold took in the value', async () => {
    const { run } = rig();
    const outcome = await run([call({ successCriteria: [equals('{{vault.api_key}}:{{vault.api_key}}')] })]);
    expect(outcome).toMatchObject({ failedPhase: 'held', failedReason: line(2) });
  });

  it('leaves a value nothing answers a criteria failure, in the resolver’s own words', async () => {
    const { run, sends } = rig();
    const outcome = await run([call({ successCriteria: [equals('{{MISSING}}')] })]);

    expect(outcome).toMatchObject({ ok: false, failedPhase: 'criteria', failedReason: '{{MISSING}}: Not found.' });
    expect(sends()).toBe(0);
  });
});

describe('an expect of a held workflow that names one of the device’s secrets', () => {
  it('fails by the hold’s line where its criterion names it, with no wait for a message', async () => {
    const { run, settled, ended } = rig();
    const outcome = await run([LISTEN, call(), expectStep({ match: [equals('{{vault.api_key}}')] })]);

    expect(outcome).toMatchObject({ ok: false, failedStepId: 'status', failedPhase: 'held', failedReason: line(1) });
    expect(settled('status')).toMatchObject({ settlement: { state: 'failed', phase: 'held', reason: line(1) } });
    // The session was the run's: it is ended with the run.
    expect(ended).toHaveBeenCalledTimes(1);
  });

  it('fails by the hold’s line where its address names it', async () => {
    const { run, settled } = rig();
    const outcome = await run([LISTEN, call(), expectStep({ address: 'devices/{{vault.api_key}}/status' })]);

    expect(outcome).toMatchObject({ ok: false, failedStepId: 'status', failedPhase: 'held', failedReason: line(1) });
    expect(settled('status')).toMatchObject({ settlement: { state: 'failed', phase: 'held' } });
  });

  it('leaves an address nothing answers an expect failure', async () => {
    const { run } = rig();
    const outcome = await run([LISTEN, call(), expectStep({ address: 'devices/{{MISSING}}/status' })]);
    expect(outcome).toMatchObject({ ok: false, failedPhase: 'expect', failedReason: '{{MISSING}}: Not found.' });
  });
});
