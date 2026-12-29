import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { initialCircuitSnapshot } from '../../src/live/circuit-breaker';
import {
  type LiveReferenceInput,
  liveNamesWithoutValue,
  liveReferenceState,
  liveReferenceStates,
  liveRegistryOf,
} from '../../src/live/reference-state';
import { LiveWorkflowSchema } from '../../src/schemas/live';
import type { LiveVariable, LiveWorkflow, WorkflowStep } from '../../src/types/live';
import type { WorkflowRunCache } from '../../src/types/live-cache';

const NOW = 1_800_000_000_000;

function lv(overrides: Partial<LiveVariable> = {}): LiveVariable {
  return {
    schemaVersion: 5,
    uid: 'lvxxxxxx',
    path: 'live-variables/access-token',
    name: 'accessToken',
    workflowUid: 'wfxxxxxx',
    stepId: 'signIn',
    captureName: 'token',
    enabled: true,
    published: true,
    ...overrides,
  };
}

function step(id: string, requestUid: string): WorkflowStep {
  return {
    uid: `stp${id.toLowerCase().padEnd(5, 'x').slice(0, 5)}`,
    id,
    requestUid,
    captures: [{ uid: 'cap0capx', name: 'token', extractor: { kind: 'whole-body' } }],
  };
}

function wf(overrides: Partial<LiveWorkflow> = {}): LiveWorkflow {
  return {
    schemaVersion: 5,
    uid: 'wfxxxxxx',
    path: 'live-workflows/keep-the-token-fresh',
    name: 'Keep the token fresh',
    enabled: true,
    published: true,
    refresh: { kind: 'manual' },
    steps: [step('signIn', 'reqxxxxx')],
    ...overrides,
  };
}

function run(overrides: Partial<WorkflowRunCache> = {}): WorkflowRunCache {
  return {
    workflowUid: 'wfxxxxxx',
    environmentId: null,
    stepCaptures: { signIn: { token: 'eyJ.fresh' } },
    extractedAt: NOW - 120_000,
    expiresAt: NOW + 3_480_000,
    stepResponseBytes: {},
    consecutiveFailures: 0,
    lastExtractorOk: true,
    circuit: initialCircuitSnapshot(),
    ...overrides,
  };
}

function input(overrides: Partial<LiveReferenceInput> = {}): LiveReferenceInput {
  return {
    variables: [lv()],
    workflows: [wf()],
    runsByWorkflow: { wfxxxxxx: [run()] },
    activeEnvironmentId: null,
    knownRequestUids: null,
    nowMs: NOW,
    ...overrides,
  };
}

describe('liveReferenceState', () => {
  it('says no variable where no live variable has the name', () => {
    expect(liveReferenceState('refreshToken', input())).toEqual({ kind: 'no-variable' });
  });

  it('gives the value of the run kept for the active environment', () => {
    expect(liveReferenceState('accessToken', input())).toEqual({
      kind: 'value',
      variable: lv(),
      workflow: wf(),
      value: 'eyJ.fresh',
      overridden: false,
      expired: false,
      needsRerun: false,
      extractedAt: NOW - 120_000,
      expiresAt: NOW + 3_480_000,
    });
  });

  it('marks a value past its expiry and one whose workflow changed since', () => {
    const expired = liveReferenceState(
      'accessToken',
      input({ runsByWorkflow: { wfxxxxxx: [run({ expiresAt: NOW - 1 })] } }),
    );
    expect(expired).toMatchObject({ kind: 'value', expired: true, needsRerun: false });
    const changed = liveReferenceState(
      'accessToken',
      input({ runsByWorkflow: { wfxxxxxx: [run({ definitionallyStale: true })] } }),
    );
    expect(changed).toMatchObject({ kind: 'value', expired: false, needsRerun: true });
  });

  it('never expires a value whose run set no expiry', () => {
    const state = liveReferenceState(
      'accessToken',
      input({ runsByWorkflow: { wfxxxxxx: [run({ expiresAt: null })] } }),
    );
    expect(state).toMatchObject({ kind: 'value', expired: false, expiresAt: null });
  });

  describe('a variable that is off', () => {
    it('is idle before anything else is read, an override included', () => {
      const variable = lv({ enabled: false, manualOverride: { value: 'typed' } });
      expect(liveReferenceState('accessToken', input({ variables: [variable] }))).toEqual({
        kind: 'idle',
        variable,
        workflow: wf(),
        cause: 'variable-off',
      });
    });
  });

  describe('an override typed by hand', () => {
    it('is the value, with no run behind it', () => {
      const variable = lv({ manualOverride: { value: 'typed' } });
      const state = liveReferenceState('accessToken', input({ variables: [variable], runsByWorkflow: {} }));
      expect(state).toEqual({
        kind: 'value',
        variable,
        workflow: wf(),
        value: 'typed',
        overridden: true,
        expired: false,
        needsRerun: false,
        extractedAt: null,
        expiresAt: null,
      });
    });

    it('holds where the workflow is gone or off', () => {
      const variable = lv({ manualOverride: { value: 'typed' } });
      expect(liveReferenceState('accessToken', input({ variables: [variable], workflows: [] }))).toMatchObject({
        kind: 'value',
        overridden: true,
        workflow: null,
      });
      expect(
        liveReferenceState('accessToken', input({ variables: [variable], workflows: [wf({ enabled: false })] })),
      ).toMatchObject({ kind: 'value', overridden: true });
    });

    it('carries its end and gives way to the run once that has passed', () => {
      const until = NOW + 60_000;
      const lasting = lv({ manualOverride: { value: 'typed', until } });
      expect(liveReferenceState('accessToken', input({ variables: [lasting] }))).toMatchObject({
        value: 'typed',
        overridden: true,
        expiresAt: until,
      });
      const ended = lv({ manualOverride: { value: 'typed', until: NOW } });
      expect(liveReferenceState('accessToken', input({ variables: [ended] }))).toMatchObject({
        value: 'eyJ.fresh',
        overridden: false,
      });
    });

    it('is not read on a draft variable', () => {
      const draft = lv({ published: false, manualOverride: { value: 'typed' } });
      const state = liveReferenceState('accessToken', input({ variables: [draft], runsByWorkflow: {} }));
      expect(state).toMatchObject({ kind: 'not-run' });
    });
  });

  describe('a workflow that cannot fill it', () => {
    const idleCause = (overrides: Partial<LiveReferenceInput>) => {
      const state = liveReferenceState('accessToken', input(overrides));
      return state.kind === 'idle' ? state.cause : state.kind;
    };

    it('is missing', () => {
      expect(liveReferenceState('accessToken', input({ workflows: [] }))).toEqual({
        kind: 'idle',
        variable: lv(),
        workflow: null,
        cause: 'workflow-missing',
      });
    });

    it('is off', () => {
      expect(idleCause({ workflows: [wf({ enabled: false })] })).toBe('workflow-off');
    });

    it('is a draft, or has a step with no request', () => {
      expect(idleCause({ workflows: [wf({ published: false })] })).toBe('workflow-unfinished');
      expect(idleCause({ workflows: [wf({ steps: [step('signIn', '')] })] })).toBe('workflow-unfinished');
    });

    it('points at a request that is gone, where the requests are known', () => {
      expect(idleCause({ knownRequestUids: new Set(['reqother']) })).toBe('workflow-unfinished');
      expect(idleCause({ knownRequestUids: new Set(['reqxxxxx']) })).toBe('value');
    });

    it('is not kept from it by a session step: such a workflow fills a variable like any other', () => {
      const session = v.parse(LiveWorkflowSchema, {
        ...wf(),
        steps: [
          {
            uid: 'stplistn',
            id: 'probe',
            action: 'listen',
            sessionRequestUid: 'mqttreq1',
            timeoutMs: 10_000,
            captures: [],
          },
          step('signIn', 'reqxxxxx'),
        ],
      });
      expect(idleCause({ workflows: [session] })).toBe('value');
    });

    it('says so even with a kept run', () => {
      expect(liveReferenceState('accessToken', input({ workflows: [wf({ enabled: false })] }))).toMatchObject({
        kind: 'idle',
        cause: 'workflow-off',
      });
    });
  });

  describe('a workflow with no run for the active environment', () => {
    it('has not run at all', () => {
      expect(liveReferenceState('accessToken', input({ runsByWorkflow: {} }))).toEqual({
        kind: 'not-run',
        variable: lv(),
        workflow: wf(),
        ranElsewhere: false,
      });
    });

    it('ran in another environment alone, whose value is not borrowed', () => {
      const state = liveReferenceState(
        'accessToken',
        input({ activeEnvironmentId: 'envstage', runsByWorkflow: { wfxxxxxx: [run({ environmentId: 'envprod0' })] } }),
      );
      expect(state).toMatchObject({ kind: 'not-run', ranElsewhere: true });
    });

    it('does not read the no-environment run from inside an environment', () => {
      const state = liveReferenceState('accessToken', input({ activeEnvironmentId: 'envstage' }));
      expect(state).toMatchObject({ kind: 'not-run', ranElsewhere: true });
    });
  });

  describe('a run that left no value', () => {
    it('failed, and names the step and the reason', () => {
      const failed = run({
        stepCaptures: {},
        consecutiveFailures: 1,
        lastErrorStepId: 'signIn',
        lastErrorMessage: 'connect ECONNREFUSED 127.0.0.1:3000',
      });
      expect(liveReferenceState('accessToken', input({ runsByWorkflow: { wfxxxxxx: [failed] } }))).toEqual({
        kind: 'failed',
        variable: lv(),
        workflow: wf(),
        stepId: 'signIn',
        message: 'connect ECONNREFUSED 127.0.0.1:3000',
      });
    });

    it('failed with no step named', () => {
      const failed = run({ stepCaptures: {}, consecutiveFailures: 2 });
      expect(liveReferenceState('accessToken', input({ runsByWorkflow: { wfxxxxxx: [failed] } }))).toMatchObject({
        kind: 'failed',
        stepId: null,
        message: null,
      });
    });

    it('passed, and its capture held nothing', () => {
      const empty = run({ stepCaptures: { signIn: {} } });
      expect(liveReferenceState('accessToken', input({ runsByWorkflow: { wfxxxxxx: [empty] } }))).toEqual({
        kind: 'no-value',
        variable: lv(),
        workflow: wf(),
      });
    });

    it('keeps the value of an earlier run through a later failure', () => {
      const failedSince = run({ consecutiveFailures: 3, lastErrorStepId: 'signIn' });
      expect(liveReferenceState('accessToken', input({ runsByWorkflow: { wfxxxxxx: [failedSince] } }))).toMatchObject({
        kind: 'value',
        value: 'eyJ.fresh',
      });
    });
  });

  it('waits for the next run where a draft variable was bound after the last one', () => {
    const draft = lv({ published: false });
    expect(liveReferenceState('accessToken', input({ variables: [draft] }))).toEqual({
      kind: 'not-run',
      variable: draft,
      workflow: wf(),
      ranElsewhere: false,
    });
  });
});

describe('liveReferenceStates', () => {
  it('holds every live variable by its name, the one a reference to the name reads', () => {
    const states = liveReferenceStates(
      input({ variables: [lv(), lv({ uid: 'lvyyyyyy', name: 'csrf', enabled: false })] }),
    );
    expect([...states.keys()]).toEqual(['accessToken', 'csrf']);
    expect(states.get('accessToken')).toEqual(liveReferenceState('accessToken', input()));
    expect(states.get('csrf')).toMatchObject({ kind: 'idle', cause: 'variable-off' });
  });

  it('reads the first variable of a name two variables share, as a reference does', () => {
    const states = liveReferenceStates(input({ variables: [lv(), lv({ uid: 'lvyyyyyy', enabled: false })] }));
    expect(states.get('accessToken')).toMatchObject({ kind: 'value' });
  });
});

describe('liveRegistryOf', () => {
  it('holds the references with a value and no other', () => {
    const states = liveReferenceStates(
      input({ variables: [lv(), lv({ uid: 'lvyyyyyy', name: 'csrf', enabled: false })] }),
    );
    expect([...liveRegistryOf(states)]).toEqual([['accessToken', { value: 'eyJ.fresh', workflowUid: 'wfxxxxxx' }]]);
  });

  it('marks a value past its expiry and one whose workflow changed since', () => {
    const states = liveReferenceStates(
      input({ runsByWorkflow: { wfxxxxxx: [run({ expiresAt: NOW - 1, definitionallyStale: true })] } }),
    );
    expect(liveRegistryOf(states).get('accessToken')).toEqual({
      value: 'eyJ.fresh',
      workflowUid: 'wfxxxxxx',
      stale: true,
      definitionallyStale: true,
    });
  });

  it('holds an override typed by hand in place of the run’s value', () => {
    const states = liveReferenceStates(input({ variables: [lv({ manualOverride: { value: 'typed' } })] }));
    expect(liveRegistryOf(states).get('accessToken')).toEqual({ value: 'typed', workflowUid: 'wfxxxxxx' });
  });
});

describe('liveNamesWithoutValue', () => {
  it('names every live variable that exists and holds no value, whatever keeps it from one', () => {
    const states = liveReferenceStates(
      input({
        variables: [
          lv(),
          lv({ uid: 'lvoff000', name: 'off', enabled: false }),
          lv({ uid: 'lvnorun0', name: 'notRun', workflowUid: 'wfnorun0' }),
          lv({ uid: 'lvfailed', name: 'failed', workflowUid: 'wffailed' }),
          lv({ uid: 'lvempty0', name: 'empty', captureName: 'other' }),
          lv({ uid: 'lvgone00', name: 'gone', workflowUid: 'wfgone00' }),
        ],
        workflows: [wf(), wf({ uid: 'wfnorun0' }), wf({ uid: 'wffailed' })],
        runsByWorkflow: {
          wfxxxxxx: [run()],
          wffailed: [run({ workflowUid: 'wffailed', stepCaptures: {}, consecutiveFailures: 1 })],
        },
      }),
    );

    expect([...states].map(([name, state]) => [name, state.kind])).toEqual([
      ['accessToken', 'value'],
      ['off', 'idle'],
      ['notRun', 'not-run'],
      ['failed', 'failed'],
      ['empty', 'no-value'],
      ['gone', 'idle'],
    ]);
    expect([...liveNamesWithoutValue(states)]).toEqual(['off', 'notRun', 'failed', 'empty', 'gone']);
  });

  it('names none where every variable holds a value, and none of a name no variable has', () => {
    expect(liveNamesWithoutValue(liveReferenceStates(input())).size).toBe(0);
    expect(liveNamesWithoutValue(liveReferenceStates(input({ variables: [] }))).has('ghost')).toBe(false);
  });
});
