// @vitest-environment jsdom
/**
 * The shell's status sets as the tab list moves under them.
 *
 * The tab list is another array at every switch, open, close and label
 * change. A dirty set is the same object for as long as the same
 * entities are dirty, so what is drawn from it is drawn again only when
 * a dot appears or goes.
 *
 * A request is read through the workspace's mocks: one it names that
 * is not running leaves its row as it is, and a key no mock holds marks
 * it.
 */

import { mockReferenceStates, mockRegistryOf } from '@openheaders/core/mock';
import type { Request } from '@openheaders/core/types';
import { buildEmptyRequest } from '@openheaders/core/utils';
import { type MockContext, VariableResolver } from '@openheaders/core/variables';
import { useEntityStatusSets } from '@openheaders/ui/workbench/hooks/useEntityStatusSets';
import type { WorkbenchTab } from '@openheaders/ui/workbench/types';
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const { resolver, told } = vi.hoisted(() => ({
  resolver: { resolve: () => undefined, resolveScopedWithDiagnostics: () => undefined },
  /** The resolver a caller that hands a mock registry gets, made from that registry. */
  told: { make: null as ((mocks: unknown) => unknown) | null },
}));
vi.mock('@openheaders/ui/shared/hooks/variables/useVariableResolver', () => ({
  useVariableResolver: (mocks?: unknown) => (mocks && told.make ? told.make(mocks) : resolver),
}));

const ruleTab = (uid: string, dirty: boolean, label = 'Bearer token'): WorkbenchTab => ({
  id: `edit-${uid}`,
  label,
  ruleType: 'header',
  dirty,
  mode: 'edit',
  ruleUid: uid,
});
const requestTab = (uid: string, dirty: boolean): WorkbenchTab => ({
  id: `request-${uid}`,
  label: 'List invoices',
  ruleType: 'GET',
  dirty,
  mode: 'request-edit',
  requestUid: uid,
});
const workflowTab = (uid: string, dirty: boolean): WorkbenchTab => ({
  id: `live-wf-${uid}`,
  label: 'Sign in',
  ruleType: '',
  dirty,
  mode: 'live-workflow-edit',
  liveWorkflowUid: uid,
});

const specTab = (uid: string, dirty: boolean): WorkbenchTab => ({
  id: `spec-${uid}`,
  label: 'Notes API',
  ruleType: '',
  dirty,
  mode: 'spec-edit',
  specUid: uid,
});
const rulesFileTab = (dirty: boolean): WorkbenchTab => ({
  id: 'rules-file',
  label: 'Spec rules',
  ruleType: '',
  dirty,
  mode: 'rules-file',
});

const WORKSPACE = {
  rules: [],
  localCollections: [],
  requests: [],
  requestCollections: [],
  workflows: [],
  mockRegistry: null,
};

function setsOver(first: WorkbenchTab[]) {
  return renderHook(({ allTabs }) => useEntityStatusSets({ ...WORKSPACE, allTabs }), {
    initialProps: { allTabs: first },
  });
}

describe('the dirty sets', () => {
  it('are the same sets when the tab list is another one with the same tabs dirty', () => {
    const { result, rerender } = setsOver([
      ruleTab('rule0001', true),
      requestTab('req00001', true),
      workflowTab('wfl00001', true),
    ]);
    const first = result.current;

    rerender({
      allTabs: [
        workflowTab('wfl00001', true),
        ruleTab('rule0001', true, 'Bearer token, renamed'),
        requestTab('req00001', true),
        ruleTab('rule0002', false),
      ],
    });

    expect(result.current.dirtyRuleUids).toBe(first.dirtyRuleUids);
    expect(result.current.dirtyRequestUids).toBe(first.dirtyRequestUids);
    expect(result.current.dirtyWorkflowUids).toBe(first.dirtyWorkflowUids);
  });

  it('are other sets once a tab goes dirty, and once it is clean again', () => {
    const { result, rerender } = setsOver([ruleTab('rule0001', false)]);
    const clean = result.current.dirtyRuleUids;

    rerender({ allTabs: [ruleTab('rule0001', true)] });
    const dirty = result.current.dirtyRuleUids;
    expect(dirty).not.toBe(clean);
    expect([...dirty]).toEqual(['rule0001']);

    rerender({ allTabs: [ruleTab('rule0001', false)] });
    expect(result.current.dirtyRuleUids).not.toBe(dirty);
    expect([...result.current.dirtyRuleUids]).toEqual([]);
  });
});

describe('the specs and the rules file', () => {
  it('hold the specs whose tab holds unsaved work, the same set while they are the same', () => {
    const { result, rerender } = setsOver([specTab('spc00001', true), specTab('spc00002', false)]);
    const first = result.current.dirtySpecUids;
    expect([...first]).toEqual(['spc00001']);

    rerender({ allTabs: [specTab('spc00002', false), specTab('spc00001', true), ruleTab('rule0001', true)] });
    expect(result.current.dirtySpecUids).toBe(first);

    rerender({ allTabs: [specTab('spc00001', false)] });
    expect([...result.current.dirtySpecUids]).toEqual([]);
  });

  it('say whether the rules file’s tab holds unsaved work', () => {
    const { result, rerender } = setsOver([rulesFileTab(false), specTab('spc00001', true)]);
    expect(result.current.rulesFileDirty).toBe(false);
    rerender({ allTabs: [rulesFileTab(true)] });
    expect(result.current.rulesFileDirty).toBe(true);
    rerender({ allTabs: [] });
    expect(result.current.rulesFileDirty).toBe(false);
  });
});

describe('the unresolved requests', () => {
  const request = (uid: string, url: string): Request => ({
    ...buildEmptyRequest({ uid, path: `requests/${uid}`, name: 'List notes' }),
    url,
  });
  const held = mockRegistryOf(
    mockReferenceStates({
      mocks: [{ uid: 'mock0001', key: 'notes' }],
      runs: { kind: 'unasked' },
      reachable: true,
    }),
  );

  it('leave out a request whose mock is not running, and hold one that names a key no mock has', () => {
    const resolvers = new Map<unknown, VariableResolver>();
    told.make = (mocks) => {
      const made = resolvers.get(mocks) ?? new VariableResolver();
      made.setMockRegistry(mocks as MockContext);
      resolvers.set(mocks, made);
      return made;
    };
    const { result } = renderHook(() =>
      useEntityStatusSets({
        ...WORKSPACE,
        requests: [request('req00001', '{{mock.notes}}/notes'), request('req00002', '{{mock.ghost}}/notes')],
        allTabs: [],
        mockRegistry: held,
      }),
    );
    expect([...result.current.unresolvableRequestUids]).toEqual(['req00002']);
    told.make = null;
  });
});
