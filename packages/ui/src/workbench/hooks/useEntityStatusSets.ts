import { callStepsOf } from '@openheaders/core/live';
import type { Collection, LiveWorkflow, Request, Rule } from '@openheaders/core/types';
import { isRuleResolvable, missingPathParamKeys, requestReadsUnresolved } from '@openheaders/core/utils';
import type { MockContext } from '@openheaders/core/variables';
import { useVariableResolver } from '@openheaders/ui/shared/hooks/variables/useVariableResolver';
import { sameSet, useSameWhileEqual } from '@openheaders/ui/shared/steady-inputs';
import { useMemo } from 'react';
import type { WorkbenchTab } from '../types';

interface UseEntityStatusSetsOptions {
  rules: Rule[];
  localCollections: Collection[];
  requests: Request[];
  requestCollections: Collection[];
  workflows: LiveWorkflow[];
  allTabs: WorkbenchTab[];
  /** The workspace's mocks, as a request is read through them (`useHeldMockRegistry`). */
  mockRegistry: MockContext;
}

export interface EntityStatusSets {
  unresolvableRuleUids: Set<string>;
  unresolvableRequestUids: Set<string>;
  dirtyRuleUids: Set<string>;
  dirtyRequestUids: Set<string>;
  dirtyWorkflowUids: Set<string>;
  dirtySpecUids: Set<string>;
  /** Whether the rules file's tab holds unsaved work. */
  rulesFileDirty: boolean;
  unresolvableWorkflowUids: Set<string>;
}

/**
 * Decoration sets that grey / badge sidebar + tab-strip rows. Derived
 * once at the shell level so we don't re-walk rules/requests per pill
 * render. Two families of set:
 *
 *   • unresolvable* — rules/requests/workflows whose template refs don't
 *     resolve in the active scope chain — and a request naming a `:name`
 *     path parameter with no value, the editor's Params-tab reading
 *     (`useSectionUnresolved`), so the sidebar badge and the tab dot
 *     never disagree. Matches the DNR compile gate's discipline: an
 *     entity with unresolved refs can't run, so the UI treats it like
 *     draft/paused. A request is read through the workspace's mocks, and
 *     a reference that only waits (a mock that is not running) is no
 *     miss: the row stays as it is. A rule is told of no mock.
 *   • dirty* — tab-derived (tabs are the source of truth for dirty). The
 *     tab list is another array at every switch, open, close and label
 *     change; a dirty set is the same object for as long as the same
 *     entities are dirty, so what is drawn from it is drawn again only
 *     when a dot appears or goes.
 */
export function useEntityStatusSets({
  rules,
  localCollections,
  requests,
  requestCollections,
  workflows,
  allTabs,
  mockRegistry,
}: UseEntityStatusSetsOptions): EntityStatusSets {
  const variableResolver = useVariableResolver();
  const requestResolver = useVariableResolver(mockRegistry);
  const unresolvableRuleUids = useMemo(() => {
    const out = new Set<string>();
    for (const rule of rules) {
      // Persisted rows are read raw — a pathless row derives no
      // collection context instead of throwing out of the render path.
      const rulePath = typeof rule.path === 'string' ? rule.path : '';
      const collectionId = rulePath ? localCollections.find((c) => rulePath.startsWith(`${c.path}/`))?.uid : undefined;
      const context = collectionId ? { collectionId } : undefined;
      if (
        !isRuleResolvable(
          rule,
          (name) => variableResolver.resolve(name, context),
          (name, ns) => variableResolver.resolveScopedWithDiagnostics(name, ns, context),
        )
      )
        out.add(rule.uid);
    }
    return out;
  }, [rules, localCollections, variableResolver]);
  const unresolvableRequestUids = useMemo(() => {
    const out = new Set<string>();
    for (const request of requests) {
      const requestPath = typeof request.path === 'string' ? request.path : '';
      const owner = requestPath ? requestCollections.find((c) => requestPath.startsWith(`${c.path}/`)) : undefined;
      const context = owner ? { collectionId: owner.uid } : undefined;
      if (
        requestReadsUnresolved(
          request,
          (name) => requestResolver.resolve(name, context),
          (name, ns) => requestResolver.resolveScopedWithDiagnostics(name, ns, context),
        ) ||
        missingPathParamKeys(request.url, request.pathParams).length > 0
      )
        out.add(request.uid);
    }
    return out;
  }, [requests, requestCollections, requestResolver]);

  // Project tab-level dirty state down to per-entity sets so the
  // sidebar can mirror the tab-bar dirty dot. The tab is the source
  // of truth (`tab.dirty` is maintained by the editor via
  // `onDirtyChange`); deriving sets here keeps the Sidebar from
  // having to know tab shape. Create-mode tabs are skipped — they
  // don't map to an existing sidebar row yet.
  const dirtyRuleUids = useSameWhileEqual(
    useMemo(() => {
      const out = new Set<string>();
      for (const tab of allTabs) {
        if (tab.mode === 'edit' && tab.dirty && tab.ruleUid) out.add(tab.ruleUid);
      }
      return out;
    }, [allTabs]),
    sameSet,
  );
  const dirtyRequestUids = useSameWhileEqual(
    useMemo(() => {
      const out = new Set<string>();
      for (const tab of allTabs) {
        if (tab.mode === 'request-edit' && tab.dirty && tab.requestUid) out.add(tab.requestUid);
      }
      return out;
    }, [allTabs]),
    sameSet,
  );
  const dirtyWorkflowUids = useSameWhileEqual(
    useMemo(() => {
      const out = new Set<string>();
      for (const tab of allTabs) {
        if (tab.mode === 'live-workflow-edit' && tab.dirty && tab.liveWorkflowUid) out.add(tab.liveWorkflowUid);
      }
      return out;
    }, [allTabs]),
    sameSet,
  );
  const dirtySpecUids = useSameWhileEqual(
    useMemo(() => {
      const out = new Set<string>();
      for (const tab of allTabs) {
        if (tab.mode === 'spec-edit' && tab.dirty && tab.specUid) out.add(tab.specUid);
      }
      return out;
    }, [allTabs]),
    sameSet,
  );
  const rulesFileDirty = allTabs.some((tab) => tab.mode === 'rules-file' && tab.dirty);
  // A workflow is "unresolved" if any of its step requests has
  // unresolvable template refs in the active scope chain — reuses the
  // per-request resolvability set already computed above. Structural
  // errors (cycles, unknown step refs, etc.) are NOT mixed in here;
  // those go through `isWorkflowComplete` and show as "draft".
  const unresolvableWorkflowUids = useMemo(() => {
    const out = new Set<string>();
    for (const wf of workflows) {
      const steps = Array.isArray(wf.steps) ? callStepsOf(wf) : [];
      for (const step of steps) {
        if (step.requestUid && unresolvableRequestUids.has(step.requestUid)) {
          out.add(wf.uid);
          break;
        }
      }
    }
    return out;
  }, [workflows, unresolvableRequestUids]);

  return {
    unresolvableRuleUids,
    unresolvableRequestUids,
    dirtyRuleUids,
    dirtyRequestUids,
    dirtyWorkflowUids,
    dirtySpecUids,
    rulesFileDirty,
    unresolvableWorkflowUids,
  };
}
