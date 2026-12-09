// @vitest-environment jsdom
/**
 * A `{{live.…}}` reference on the surfaces beside its popover — the
 * suggestion list, the Variable Scope panel and the list of unresolved
 * references: each says the popover's sentence, from the one state the
 * popover reads, and none of them offers an act.
 */

import { type LiveReferenceState, liveReferenceStates } from '@openheaders/core/live';
import type { HeaderRule, LiveVariable, LiveWorkflow } from '@openheaders/core/types';
import { VariableResolver, type VariableSuggestion } from '@openheaders/core/variables';
import type { LiveReference } from '@openheaders/ui/shared/hooks/variables/useLiveReference';
import { LiveReferenceIssue } from '@openheaders/ui/workbench/components/live/LiveReferenceIssue';
import { liveReferenceFace } from '@openheaders/ui/workbench/components/live/live-reference-face';
import { ResolutionErrorList } from '@openheaders/ui/workbench/components/panels/variables-panel/ResolutionErrorList';
import {
  buildAllScopeVariables,
  buildInContextVariables,
  type LiveRowsInput,
} from '@openheaders/ui/workbench/components/panels/variables-panel/scope-variables';
import { VariableTable } from '@openheaders/ui/workbench/components/panels/variables-panel/VariableTable';
import SuggestionRow from '@openheaders/ui/workbench/components/template-input/SuggestionRow';
import { type WorkflowOpeners, WorkflowOpenersProvider } from '@openheaders/ui/workbench/hooks/WorkflowOpenersContext';
import '@openheaders/ui/workbench/settings/schema';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ reference: null as LiveReference | null }));

vi.mock('@openheaders/ui/shared/hooks/variables/useLiveReference', () => ({
  useLiveReference: () => h.reference,
}));

const t = ((key: string) => key) as Parameters<typeof liveReferenceFace>[2];

const VARIABLE: LiveVariable = {
  schemaVersion: 5,
  uid: 'lvtoken0',
  path: 'live-variables/access-token',
  name: 'accessToken',
  workflowUid: 'wfkeep00',
  stepId: 'signIn',
  captureName: 'token',
  enabled: true,
};

const WORKFLOW: LiveWorkflow = {
  schemaVersion: 5,
  uid: 'wfkeep00',
  path: 'live-workflows/keep-the-token-fresh',
  name: 'Keep the token fresh',
  enabled: true,
  published: true,
  refresh: { kind: 'manual' },
  steps: [
    {
      uid: 'stpsign0',
      id: 'signIn',
      requestUid: 'reqsign0',
      captures: [{ uid: 'captoken', name: 'token', extractor: { kind: 'whole-body' } }],
    },
  ],
};

const NOT_RUN: LiveReferenceState = { kind: 'not-run', variable: VARIABLE, workflow: WORKFLOW, ranElsewhere: false };
const FAILED: LiveReferenceState = {
  kind: 'failed',
  variable: VARIABLE,
  workflow: WORKFLOW,
  stepId: 'signIn',
  message: 'no key',
};
const OFF: LiveReferenceState = { kind: 'idle', variable: VARIABLE, workflow: WORKFLOW, cause: 'variable-off' };
const VALUE: LiveReferenceState = {
  kind: 'value',
  variable: { ...VARIABLE, published: true },
  workflow: WORKFLOW,
  value: 'eyJ.fresh',
  overridden: false,
  expired: false,
  needsRerun: true,
  extractedAt: 0,
  expiresAt: null,
};

function liveRows(states: Array<[string, LiveReferenceState]>): LiveRowsInput {
  return {
    liveStates: new Map(states),
    liveNote: (state) => {
      const face = liveReferenceFace(state, null, t);
      return { text: face.line, tone: face.tone };
    },
  };
}

function read(state: LiveReferenceState): void {
  h.reference = { state, activeEnvironmentId: null, activeEnvironmentName: null, isReady: true };
}

afterEach(() => {
  cleanup();
  h.reference = null;
});

describe('the suggestion list', () => {
  const suggestion = (state: LiveReferenceState): VariableSuggestion => ({
    reference: 'live.accessToken',
    scope: 'live',
    name: 'accessToken',
    preview: { kind: 'live-state', state, activeEnvironmentName: null },
    priority: 50,
  });

  it('says where a live variable with no value stands, in the popover’s words', () => {
    render(<SuggestionRow suggestion={suggestion(NOT_RUN)} />);
    expect(screen.getByRole('group').textContent).toContain('live.accessToken');
    expect(screen.getByText('Not run yet.')).toBeTruthy();
    expect(screen.getByRole('group').style.opacity).toBe('1');
  });

  it('names the step of a run that failed', () => {
    render(<SuggestionRow suggestion={suggestion(FAILED)} />);
    expect(screen.getByText('signIn failed, and the run ended there.')).toBeTruthy();
  });

  it('dims one no run can fill as it stands', () => {
    render(<SuggestionRow suggestion={suggestion(OFF)} />);
    expect(screen.getByText('The variable is turned off.')).toBeTruthy();
    expect(screen.getByRole('group').style.opacity).toBe('0.5');
  });
});

describe('the Variable Scope rows', () => {
  const scopes = {
    vault: { schemaVersion: 5 as const, secrets: [] },
    environments: [],
    activeEnvironmentId: null,
    workspaceVariables: { schemaVersion: 5 as const, variables: [] },
    families: { ruleCollections: [], requestCollections: [], templateCollections: [] },
    activeCollectionId: null,
  };

  it('lists every live variable: one with a value, one with its sentence', () => {
    const { live } = buildAllScopeVariables({
      ...scopes,
      ...liveRows([
        ['accessToken', NOT_RUN],
        ['csrf', VALUE],
      ]),
    });
    expect(live).toEqual([
      {
        name: 'accessToken',
        scope: 'live',
        liveVariableUid: 'lvtoken0',
        value: '',
        isSensitive: false,
        resolved: false,
        note: { text: 'shared.templateInput.live.notRun', tone: 'secondary' },
      },
      {
        name: 'csrf',
        scope: 'live',
        liveVariableUid: 'lvtoken0',
        value: 'eyJ.fresh',
        isSensitive: true,
        resolved: true,
        definitionallyStale: true,
      },
    ]);
  });

  it('reads the states the shared function makes of a draft variable: listed, not run', () => {
    const states = liveReferenceStates({
      variables: [VARIABLE],
      workflows: [WORKFLOW],
      runsByWorkflow: {},
      activeEnvironmentId: null,
      knownRequestUids: null,
      nowMs: 0,
    });
    const { live } = buildAllScopeVariables({ ...scopes, ...liveRows([...states]) });
    expect(live).toMatchObject([{ name: 'accessToken', resolved: false, note: { tone: 'secondary' } }]);
  });

  const rule: HeaderRule = {
    schemaVersion: 5,
    uid: 'rule0001',
    path: 'rules/rule0001',
    name: 'Bearer',
    type: 'header',
    enabled: true,
    published: true,
    conditions: [{ uid: 'c1', type: 'request-domains', values: ['openheaders.io'] }],
    action: {
      requestHeaders: [
        {
          uid: 'h1',
          operation: 'override',
          headerName: 'Authorization',
          value: 'Bearer {{live.accessToken}} {{live.ghost}}',
        },
      ],
      responseHeaders: [],
    },
  };
  const request = { kind: 'rule' as const, entity: rule };

  it('gives a referenced live variable with no value its own row and note, and leaves an unknown name unresolved', () => {
    const { inContextVars, inContextErrors } = buildInContextVariables({
      contextEntity: request,
      activeCollectionId: null,
      resolver: new VariableResolver(),
      vault: scopes.vault,
      ...liveRows([['accessToken', FAILED]]),
    });
    expect(inContextVars).toEqual([
      {
        name: 'live.accessToken',
        scope: 'live',
        liveVariableUid: 'lvtoken0',
        value: '',
        isSensitive: false,
        resolved: false,
        note: { text: 'workbench.editors.live.overview.failedAt', tone: 'error' },
      },
      { name: 'live.ghost', value: '', scope: 'workspace', isSensitive: false, resolved: false },
    ]);
    expect(inContextErrors.map((error) => error.reference)).toEqual(['live.accessToken', 'live.ghost']);
  });

  it('draws the note in place of the value, beside the live glyph', () => {
    const { inContextVars } = buildInContextVariables({
      contextEntity: request,
      activeCollectionId: null,
      resolver: new VariableResolver(),
      vault: scopes.vault,
      liveStates: new Map([['accessToken', NOT_RUN]]),
      liveNote: () => ({ text: 'Not run yet.', tone: 'secondary' }),
    });
    render(<VariableTable variables={inContextVars} showScopeGlyph emptyMode="unresolved" />);
    expect(screen.getAllByTestId('oh-variable-row-note').map((note) => note.textContent)).toEqual(['Not run yet.']);
    expect(screen.getByText('unresolved')).toBeTruthy();
  });
});

describe('a live reference in a list of unresolved references', () => {
  const openers: WorkflowOpeners = { open: vi.fn(), create: vi.fn() };

  it('names the workflow in plain text where the surface holds no workflow tabs', () => {
    read(NOT_RUN);
    render(<LiveReferenceIssue name="accessToken" />);
    expect(screen.getByTestId('oh-live-reference-issue').textContent).toBe(
      'Filled by:↻Keep the token freshstep signInNot run yet.',
    );
    expect(screen.getByTestId('oh-live-reference-workflow').tagName).toBe('SPAN');
  });

  it('names the workflow and its step, then says where it stands', () => {
    read(FAILED);
    render(
      <WorkflowOpenersProvider openers={openers}>
        <LiveReferenceIssue name="accessToken" />
      </WorkflowOpenersProvider>,
    );
    const issue = screen.getByTestId('oh-live-reference-issue');
    expect(issue.getAttribute('data-state')).toBe('failed');
    expect(issue.textContent).toBe(
      'Filled by:↻Keep the token fresh →step signInsignIn failed, and the run ended there.',
    );
    expect(screen.queryByRole('button', { name: /Run/ })).toBeNull();

    fireEvent.click(screen.getByTestId('oh-live-reference-workflow'));
    expect(openers.open).toHaveBeenCalledWith('wfkeep00', 'Keep the token fresh');
  });

  it('says no workflow fills a name no variable has', () => {
    read({ kind: 'no-variable' });
    render(<LiveReferenceIssue name="ghost" />);
    expect(screen.getByTestId('oh-live-reference-issue').textContent).toBe('No workflow fills this yet.');
  });

  it('takes the place of the resolver’s hint in the Variable Scope issues, for a live reference alone', () => {
    read(NOT_RUN);
    const resolver = new VariableResolver();
    const { errors } = resolver.resolveTemplate('{{live.accessToken}} {{vault.API_KEY}}');
    render(<ResolutionErrorList errors={errors} />);
    expect(screen.getAllByTestId('oh-live-reference-issue')).toHaveLength(1);
    expect(screen.getByText('Set this secret in the Vault.')).toBeTruthy();
    expect(screen.queryByText(/No Live Variable by that name/)).toBeNull();
  });
});
