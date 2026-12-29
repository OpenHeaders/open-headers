// @vitest-environment jsdom
/**
 * A live variable that exists and holds no value yet, on every place
 * that repeats a reference's reading. The reference reads `no-value`,
 * apart from a name no variable has; no dot counts it; the editor's
 * flag, a row's word and the Variable Scope list say it in its own
 * tone; and only a display resolver is told of it.
 */

import { collectGraphqlTemplateGroups } from '@openheaders/core/live';
import type { LiveWorkflow, Request } from '@openheaders/core/types';
import { buildEmptyGraphqlRequest } from '@openheaders/core/utils';
import { type ResolutionError, VariableResolver } from '@openheaders/core/variables';
import { AwarenessIdentityProvider } from '@openheaders/ui/shared/awareness';
import { LifecyclePill, useEditorShell } from '@openheaders/ui/shared/editor-shell';
import {
  buildRendererResolver,
  type RendererResolverInputs,
} from '@openheaders/ui/shared/hooks/variables/useVariableResolver';
import { InContextView } from '@openheaders/ui/workbench/components/panels/variables-panel/InContextView';
import { ResolutionErrorList } from '@openheaders/ui/workbench/components/panels/variables-panel/ResolutionErrorList';
import type { DisplayVariable } from '@openheaders/ui/workbench/components/panels/variables-panel/types';
import { buildRequestUpdates, emptyDraft } from '@openheaders/ui/workbench/components/request-editor/draft';
import { useSectionUnresolved } from '@openheaders/ui/workbench/components/request-editor/useSectionUnresolved';
import { useUnresolvedTemplateGroups } from '@openheaders/ui/workbench/components/shared/unresolved-template-groups';
import { stateWord } from '@openheaders/ui/workbench/components/sidebar/trees/requests/request-leaf-face';
import { renderHighlightedHtml, worstRefState } from '@openheaders/ui/workbench/components/template-input/highlight';
import {
  collectRefDecorations,
  toMonacoRefDecorations,
} from '@openheaders/ui/workbench/components/template-input/monaco/monaco-ref-decorations';
import { SuggestionContextProvider } from '@openheaders/ui/workbench/components/template-input/SuggestionContextProvider';
import TemplateInput from '@openheaders/ui/workbench/components/template-input/TemplateInput';
import { useRefClassifier } from '@openheaders/ui/workbench/components/template-input/use-ref-classifier';
import { EditingScopeWorkspaceProvider } from '@openheaders/ui/workbench/hooks/EditingScopeWorkspaceContext';
import { useEntityStatusSets } from '@openheaders/ui/workbench/hooks/useEntityStatusSets';
import '@openheaders/ui/workbench/settings/schema';
import { cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { App } from 'antd';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resolveWorkbenchIdentity } from '@/host/surface-identity-resolvers';
import '../helpers/resize-observer';

/** A surface's resolver: told that `accessToken` exists and holds no value. */
function toldResolver(): VariableResolver {
  const resolver = new VariableResolver();
  resolver.setLiveNamesWithoutValue(new Set(['accessToken']));
  return resolver;
}

const h = vi.hoisted(() => ({ resolver: null as VariableResolver | null }));

vi.mock('@openheaders/ui/shared/hooks/variables/useVariableResolver', async (original) => ({
  ...(await original<typeof import('@openheaders/ui/shared/hooks/variables/useVariableResolver')>()),
  useVariableResolver: () => h.resolver,
}));

h.resolver = toldResolver();

afterEach(() => {
  cleanup();
});

const NO_VALUE = '{{live.accessToken}}';
const GHOST = '{{live.ghost}}';
/** A step's capture: outside a run no resolver holds its step. */
const CAPTURE = '{{step.signIn.accessToken}}';
const errorsOf = (text: string): ResolutionError[] => toldResolver().resolveTemplate(text).errors;

describe('the reference', () => {
  it('reads no-value for a variable that exists, unresolved for a name no variable has', () => {
    const { result } = renderHook(() => useRefClassifier(undefined));
    expect(result.current('live.accessToken')).toBe('no-value');
    expect(result.current('live.ghost')).toBe('unresolved');
  });

  it('wears its own class in a field and in a code box', () => {
    const { result } = renderHook(() => useRefClassifier(undefined));
    expect(renderHighlightedHtml(`Bearer ${NO_VALUE}`, null, result.current)).toBe(
      'Bearer <span class="oh-template-ref oh-template-ref-no-value" data-ref="live.accessToken">{{live.accessToken}}</span>',
    );
    const decorations = toMonacoRefDecorations(
      collectRefDecorations([{ lineNumber: 1, text: `"token": "${NO_VALUE}"` }], null, result.current),
    );
    expect(decorations.map((decoration) => decoration.options.inlineClassName)).toEqual([
      'oh-monaco-ref oh-monaco-ref-no-value',
      'oh-monaco-ref-start',
      'oh-monaco-ref-end',
    ]);
  });

  it('reads a value of several references by its worst: a miss before a variable with no value', () => {
    expect(worstRefState([])).toBe('resolved');
    expect(worstRefState(['resolved', 'no-value'])).toBe('no-value');
    expect(worstRefState(['no-value', 'unresolved', 'resolved'])).toBe('unresolved');
  });

  it('leaves the field’s dot to a miss', () => {
    const quiet = render(<TemplateInput value={`Bearer ${NO_VALUE}`} onChange={vi.fn()} flagUnresolved />);
    expect(quiet.container.querySelector('.oh-template-input-unresolved-dot')).toBeNull();
    expect(quiet.container.querySelector('.oh-template-ref-no-value')).not.toBeNull();
    quiet.unmount();

    const flagged = render(<TemplateInput value={`Bearer ${GHOST}`} onChange={vi.fn()} flagUnresolved />);
    expect(flagged.container.querySelector('.oh-template-input-unresolved-dot')).not.toBeNull();
  });
});

describe('a step’s capture, in a request', () => {
  const inRequest = ({ children }: { children: ReactNode }) => (
    <SuggestionContextProvider value={{ request: true }}>{children}</SuggestionContextProvider>
  );

  it('reads no-value in a request’s field and unresolved anywhere else: only a request is run as a step', () => {
    expect(renderHook(() => useRefClassifier(undefined, false, true)).result.current('step.signIn.accessToken')).toBe(
      'no-value',
    );
    expect(renderHook(() => useRefClassifier(undefined)).result.current('step.signIn.accessToken')).toBe('unresolved');
    // A name no variable has is a miss in a request too.
    expect(renderHook(() => useRefClassifier(undefined, false, true)).result.current('live.ghost')).toBe('unresolved');
  });

  it('wears the mark and no dot in a field of a request, and the miss’s red with its dot in a field of anything else', () => {
    const field = <TemplateInput value={`Bearer ${CAPTURE}`} onChange={vi.fn()} flagUnresolved />;
    const waiting = render(field, { wrapper: inRequest });
    expect(waiting.container.querySelector('.oh-template-ref-no-value')).not.toBeNull();
    expect(waiting.container.querySelector('.oh-template-input-unresolved-dot')).toBeNull();
    waiting.unmount();

    const missing = render(field);
    expect(missing.container.querySelector('.oh-template-ref-unresolved')).not.toBeNull();
    expect(missing.container.querySelector('.oh-template-input-unresolved-dot')).not.toBeNull();
  });

  it('marks no group, and tells the flag that what waits is a step’s capture alone', () => {
    const alone = renderHook(() =>
      useUnresolvedTemplateGroups({ url: ['https://api.openheaders.io'], auth: [CAPTURE] }, undefined),
    );
    expect([...alone.result.current.unresolvedGroups]).toEqual([]);
    expect(alone.result.current).toMatchObject({ hasUnresolvedRefs: false, hasNoValueRefs: true, noValueInRun: true });

    // Beside a live variable with no value the flag is the live variable's: its workflow is the one to run.
    const beside = renderHook(() => useUnresolvedTemplateGroups({ auth: [CAPTURE], headers: [NO_VALUE] }, undefined));
    expect(beside.result.current).toMatchObject({ hasNoValueRefs: true, noValueInRun: false });

    const missed = renderHook(() => useUnresolvedTemplateGroups({ auth: [CAPTURE], url: [GHOST] }, undefined));
    expect(missed.result.current).toMatchObject({
      hasUnresolvedRefs: true,
      hasNoValueRefs: false,
      noValueInRun: false,
    });
  });
});

describe('the section dots and the editor’s flag', () => {
  it('mark no group for a variable with no value, and tell the flag of it', () => {
    const groups = { url: ['https://api.openheaders.io/notes'], auth: [NO_VALUE] };
    const { result } = renderHook(() => useUnresolvedTemplateGroups(groups, undefined));
    expect([...result.current.unresolvedGroups]).toEqual([]);
    expect(result.current.hasUnresolvedRefs).toBe(false);
    expect(result.current.hasNoValueRefs).toBe(true);
  });

  it('mark the group of a miss, and then the flag says the miss alone', () => {
    const groups = { url: [`https://api.openheaders.io/${GHOST}`], auth: [NO_VALUE] };
    const { result } = renderHook(() => useUnresolvedTemplateGroups(groups, undefined));
    expect([...result.current.unresolvedGroups]).toEqual(['url']);
    expect(result.current.hasUnresolvedRefs).toBe(true);
    expect(result.current.hasNoValueRefs).toBe(false);
  });

  it('read a GraphQL request’s own groups the same way', () => {
    const request = {
      ...buildEmptyGraphqlRequest({ uid: 'gqlreq01', path: 'requests/viewer-notes', name: 'Viewer notes' }),
      url: 'https://api.openheaders.io/graphql',
      auth: { type: 'bearer' as const, token: NO_VALUE },
    };
    const { result } = renderHook(() => useUnresolvedTemplateGroups(collectGraphqlTemplateGroups(request), undefined));
    expect(result.current.unresolvedGroups.size).toBe(0);
    expect(result.current.hasNoValueRefs).toBe(true);
  });

  it('leave the Authorization dot off an HTTP request whose token has no value yet', () => {
    const draft = {
      ...emptyDraft(),
      url: 'https://api.openheaders.io/notes',
      auth: { type: 'bearer' as const, token: NO_VALUE },
    };
    const { result } = renderHook(() => useSectionUnresolved(buildRequestUpdates(draft), undefined));
    expect(result.current.sectionUnresolved.auth).toBe(false);
    expect(result.current.hasUnresolvedRefs).toBe(false);
    expect(result.current.hasNoValueRefs).toBe(true);
  });

  it('say unresolved, not no value, where a path parameter has no value beside it', () => {
    const draft = {
      ...emptyDraft(),
      url: 'https://api.openheaders.io/notes/:noteId',
      auth: { type: 'bearer' as const, token: NO_VALUE },
    };
    const { result } = renderHook(() => useSectionUnresolved(buildRequestUpdates(draft), undefined));
    expect(result.current.sectionUnresolved.params).toBe(true);
    expect(result.current.hasUnresolvedRefs).toBe(true);
    expect(result.current.hasNoValueRefs).toBe(false);
  });
});

describe('the editor’s lifecycle', () => {
  const identity = resolveWorkbenchIdentity();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <App>
      <AwarenessIdentityProvider value={identity}>
        <EditingScopeWorkspaceProvider workspaceId={null}>{children}</EditingScopeWorkspaceProvider>
      </AwarenessIdentityProvider>
    </App>
  );
  const statusOf = (flags: {
    isUnresolved?: boolean;
    hasNoValue?: boolean;
    noValueInRun?: boolean;
    isComplete?: boolean;
  }) =>
    renderHook(
      () => useEditorShell({ entityType: 'request', entityId: 'req00001', isDirty: false, onSave: vi.fn(), ...flags }),
      { wrapper },
    ).result.current.headerProps.status;

  it('is No value yet where nothing misses, after unresolved and a draft', () => {
    expect(statusOf({ hasNoValue: true })).toBe('no-value');
    expect(statusOf({ hasNoValue: true, isUnresolved: true })).toBe('unresolved');
    expect(statusOf({ hasNoValue: true, isComplete: false })).toBe('draft');
    expect(statusOf({})).toBeNull();
  });

  it('is said by the pill in its own words', () => {
    render(<LifecyclePill status="no-value" />);
    expect(screen.getByText('No value yet')).toBeTruthy();
  });

  it('is a state of its own where what waits is a step’s capture alone, after unresolved as the other is', () => {
    expect(statusOf({ hasNoValue: true, noValueInRun: true })).toBe('no-value-in-run');
    expect(statusOf({ hasNoValue: true, noValueInRun: true, isUnresolved: true })).toBe('unresolved');
    // The flag alone says nothing: it qualifies a request that has no value yet.
    expect(statusOf({ noValueInRun: true })).toBeNull();
  });

  it('wears the same word, and says in its own sentence what fills the value', async () => {
    render(<LifecyclePill status="no-value-in-run" />);
    const pill = screen.getByText('No value yet');
    fireEvent.mouseEnter(pill);
    expect(await screen.findByText("A step's capture it reads has a value only while its workflow runs.")).toBeTruthy();
    expect(screen.queryByText(/A Live Variable it reads/)).toBeNull();
  });
});

describe('a row’s word and the shell’s sets', () => {
  const t = ((key: string) => key) as Parameters<typeof stateWord>[0];

  it('is no value yet in the reference’s ink, unresolved in the error’s, a draft’s first', () => {
    expect(stateWord(t, true, 'no-value')).toEqual({
      label: 'workbench.sidebar.badge.noValue',
      className: 'oh-ref-no-value-word',
    });
    expect(stateWord(t, true, 'unresolved')).toEqual({
      label: 'workbench.sidebar.badge.unresolved',
      color: 'var(--ant-color-error, #ff4d4f)',
    });
    expect(stateWord(t, false, 'no-value')?.label).toBe('workbench.sidebar.badge.draft');
    expect(stateWord(t, true, 'resolved')).toBeNull();
    expect(stateWord(t, true)).toBeNull();
  });

  const request = (uid: string, token: string): Request => ({
    schemaVersion: 5,
    uid,
    path: `requests/${uid}`,
    name: uid,
    method: 'GET',
    url: 'https://api.openheaders.io/notes',
    headers: [],
    params: [],
    auth: { type: 'bearer', token },
    body: { type: 'none' },
  });
  const workflow = (uid: string, requestUid: string): LiveWorkflow => ({
    schemaVersion: 5,
    uid,
    path: `live-workflows/${uid}`,
    name: uid,
    enabled: true,
    published: true,
    refresh: { kind: 'manual' },
    steps: [{ uid: 'stpread0', id: 'read', requestUid, captures: [] }],
  });

  it('keep a request that only lacks a value out of the unresolved set, and the workflow that runs it', () => {
    const { result } = renderHook(() =>
      useEntityStatusSets({
        rules: [],
        localCollections: [],
        requests: [request('reqlive0', NO_VALUE), request('reqghost', GHOST)],
        requestCollections: [],
        workflows: [workflow('wflive00', 'reqlive0'), workflow('wfghost0', 'reqghost')],
        allTabs: [],
      }),
    );
    expect([...result.current.unresolvableRequestUids]).toEqual(['reqghost']);
    expect([...result.current.unresolvableWorkflowUids]).toEqual(['wfghost0']);
  });

  it('keep a request that reads a step’s capture out of the unresolved set, and the workflow that steps over it', () => {
    const { result } = renderHook(() =>
      useEntityStatusSets({
        rules: [],
        localCollections: [],
        requests: [request('reqstep0', '{{step.signIn.accessToken}}'), request('reqghost', GHOST)],
        requestCollections: [],
        workflows: [workflow('wfstep00', 'reqstep0'), workflow('wfghost0', 'reqghost')],
        allTabs: [],
      }),
    );
    expect([...result.current.unresolvableRequestUids]).toEqual(['reqghost']);
    expect([...result.current.unresolvableWorkflowUids]).toEqual(['wfghost0']);
  });
});

describe('Variable Scope', () => {
  /** A referenced variable’s row: a live one that exists carries its sentence, as the panel gives it. */
  const variable = (name: string, sentence?: string): DisplayVariable => ({
    name,
    value: '',
    scope: 'live',
    isSensitive: false,
    resolved: false,
    ...(sentence === undefined ? {} : { note: { text: sentence, tone: 'secondary' as const } }),
  });
  // The error tone is the heading’s own colour; the reference’s ink is a class the style sheet colours by theme.
  const ERROR_TONE = 'rgb(255, 77, 79)';
  const NO_VALUE_WORD = 'oh-ref-no-value-word';
  const headingOf = (heading: string) => {
    const node = screen.getByText(heading).closest<HTMLElement>('.ant-typography');
    return { color: node?.style.color, inNoValueInk: node?.classList.contains(NO_VALUE_WORD) };
  };

  it('lists a variable with no value in the warning tone, tagged with its word', () => {
    render(<ResolutionErrorList errors={errorsOf(NO_VALUE)} />);
    const issue = screen.getByTestId('oh-resolution-issue');
    expect(issue.getAttribute('data-reason')).toBe('live-no-value');
    expect(screen.getByText('no value yet')).toBeTruthy();
    expect(headingOf('Resolution issues (1)')).toEqual({ color: '', inNoValueInk: true });
  });

  it('heads the list in the error’s tone as soon as one row is a miss', () => {
    render(<ResolutionErrorList errors={errorsOf(`${NO_VALUE} ${GHOST}`)} />);
    expect(screen.getAllByTestId('oh-resolution-issue').map((row) => row.getAttribute('data-reason'))).toEqual([
      'live-no-value',
      'unset-in-scope',
    ]);
    expect(headingOf('Resolution issues (2)')).toEqual({ color: ERROR_TONE, inNoValueInk: false });
    expect(screen.getByText('not in scope')).toBeTruthy();
  });

  it('counts the misses and the variables with no value on lines of their own', () => {
    render(
      <InContextView
        vars={[variable('live.accessToken', 'Not run yet.'), variable('live.ghost')]}
        errors={errorsOf(`${NO_VALUE} ${GHOST}`)}
        scopeKind="request"
        hasContext
      />,
    );
    expect(screen.getByText('⚠ 1 unresolved')).toBeTruthy();
    const count = screen.getByTestId('oh-variables-no-value-count');
    expect(count.textContent).toBe('⚠ 1 with no value yet');
    expect(count.classList.contains(NO_VALUE_WORD)).toBe(true);
  });

  it('says no line of misses where the only reference has no value yet', () => {
    render(
      <InContextView
        vars={[variable('live.accessToken', 'Not run yet.')]}
        errors={errorsOf(NO_VALUE)}
        scopeKind="request"
        hasContext
      />,
    );
    expect(screen.queryByText(/unresolved/)).toBeNull();
    expect(screen.getByTestId('oh-variables-no-value-count').textContent).toBe('⚠ 1 with no value yet');
  });

  /** A step's capture as the panel lists it: a reference nothing resolved, under the scope it lists those by. */
  const capture: DisplayVariable = {
    name: 'step.signIn.accessToken',
    value: '',
    scope: 'workspace',
    isSensitive: false,
    resolved: false,
  };

  it('counts a step’s capture with the ones that wait in a request, and lists it in the warning tone', () => {
    render(<InContextView vars={[capture]} errors={errorsOf(CAPTURE)} scopeKind="request" hasContext />);
    expect(screen.queryByText(/unresolved/)).toBeNull();
    // Its own row of the table says so where it said "unresolved", in the reference's ink.
    const value = screen.getByTestId('oh-variable-row-waits');
    expect(value.textContent).toBe('no value yet');
    expect(value.classList.contains(NO_VALUE_WORD)).toBe(true);
    expect(screen.getByTestId('oh-variables-no-value-count').textContent).toBe('⚠ 1 with no value yet');
    const issue = screen.getByTestId('oh-resolution-issue');
    expect(issue.getAttribute('data-reason')).toBe('step-out-of-context');
    expect(issue.querySelector('.ant-tag')?.className).toContain('ant-tag-warning');
    expect(headingOf('Resolution issues (1)')).toEqual({ color: '', inNoValueInk: true });
  });

  it('counts it as a miss in a rule: no workflow runs a rule', () => {
    render(<InContextView vars={[capture]} errors={errorsOf(CAPTURE)} scopeKind="rule" hasContext />);
    expect(screen.getByText('⚠ 1 unresolved')).toBeTruthy();
    expect(screen.queryByTestId('oh-variables-no-value-count')).toBeNull();
    expect(screen.queryByTestId('oh-variable-row-waits')).toBeNull();
    expect(headingOf('Resolution issues (1)')).toEqual({ color: ERROR_TONE, inNoValueInk: false });
  });
});

describe('the page’s resolvers', () => {
  const inputs: RendererResolverInputs = {
    vault: { schemaVersion: 5, secrets: [] },
    environments: [],
    activeEnvironmentId: null,
    defaultEnvironmentId: null,
    workspaceVariables: { schemaVersion: 5, variables: [] },
    collections: { ruleCollections: [], requestCollections: [], templateCollections: [] },
    files: [],
    liveRegistry: new Map(),
    liveNamesWithoutValue: new Set(['accessToken']),
  };
  const reasonOf = (resolver: VariableResolver) =>
    resolver.resolveTemplate(NO_VALUE).errors.map((error) => error.reason);

  it('tell a display resolver of a variable with no value, and a sending one of a plain miss', () => {
    expect(reasonOf(buildRendererResolver(inputs, { deferredVaultMode: 'defer', marksNoValue: true }))).toEqual([
      'live-no-value',
    ]);
    expect(reasonOf(buildRendererResolver(inputs))).toEqual(['unset-in-scope']);
    expect(reasonOf(buildRendererResolver(inputs, { deferredVaultMode: 'defer' }))).toEqual(['unset-in-scope']);
  });
});
