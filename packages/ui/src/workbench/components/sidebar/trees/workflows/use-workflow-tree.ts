/**
 * useWorkflowTree — the Workflows list of the shown workspace, and the
 * face of a row of it.
 *
 * Row signal layering (parallel to the rules tree):
 *   - Runtime dot — green / yellow / red / idle from the last run
 *     record: dynamic state the rules have not.
 *   - Text badge (precedence): `needs update` → `incomplete` →
 *     `unresolved` → `draft` → `off` → `paused`, so the most actionable
 *     issue wins the one slot. A workflow with a step this build does
 *     not know is never complete; "needs update" says why, where
 *     "incomplete" would send the user looking for a field to fill.
 *   - Dirty dot — while the workflow has an open tab with unsaved changes.
 *   - Bindings count — a quieter "N var(s)" before the state badge.
 */

import {
  isWorkflowComplete,
  isWorkflowDraft,
  isWorkflowSchedulePaused,
  workflowNeedsUpdate,
} from '@openheaders/core/live';
import { LIVE_WORKFLOW_ENTITY_TYPE } from '@openheaders/core/sync';
import type { LiveWorkflow } from '@openheaders/core/types';
import { type Translate, useT } from '@openheaders/ui/context/LocaleContext';
import { useUiTheme } from '@openheaders/ui/context/ui-theme';
import { useSteadyActions } from '@openheaders/ui/shared/steady-inputs';
import { createElement, useMemo } from 'react';
import type { RowOffers } from '../../../../offers/row-offers';
import type { SidebarExportEntity } from '../../../workspace-export/build-export-scope';
import { exportNodeFields } from '../../export-fields';
import { composeBadge } from '../../icons';
import { NO_ROWS } from '../../no-rows';
import { offeredRowWrites } from '../../offered-row';
import { useKeptRows } from '../../rows/keep-rows';
import type { FaceOf, SidebarTree } from '../../rows/tree-row';
import type { TreeNode } from '../../types';
import { placeOf } from '../row-place';
import { isWorkflowsRow, type LiveCache, type WorkflowHealth, type WorkflowsRow, workflowRows } from './workflow-rows';

/** What the list is read from — see `RulesTreeData`. */
export interface WorkflowListData {
  /** What the person may do to a workflow's row. */
  offers: RowOffers['workflows'];
  /** Whether the Workflows section is open: a folded section has no rows. */
  sectionOpen: boolean;
  liveWorkflows: readonly LiveWorkflow[];
  liveVariables: readonly { workflowUid: string }[];
  liveCaches: Record<string, LiveCache[] | undefined>;
  activeEnvironmentId: string | null;
  filterText: string;
  /** Workflow uids with an open edit tab carrying unsaved changes. */
  dirtyWorkflowUids?: ReadonlySet<string>;
  /** Workflow uids with step-request templates that don't resolve. */
  unresolvableWorkflowUids?: ReadonlySet<string>;
}

/** What a row does when it is pressed — see `RulesTreeActions`. */
export interface WorkflowListActions {
  onSelectLiveWorkflow?: (uid: string, name: string) => void;
  renameWorkflow: (uid: string, name: string) => Promise<unknown> | unknown;
  deleteWorkflow: (uid: string) => Promise<unknown> | unknown;
  /** Runs at once, or behind the dialog where the person asked to be asked. */
  confirmDelete: (name: string, onConfirm: () => void) => void;
  onExportEntity?: (entity: SidebarExportEntity) => void;
}

interface WorkflowsFaceContext {
  offers: RowOffers['workflows'];
  t: Translate;
  dirtyTone: string;
  act: WorkflowListActions;
}

const QUIET = 'var(--ant-color-text-tertiary, #999)';

const HEALTH_TONE: Record<WorkflowHealth, string> = {
  green: 'var(--ant-color-success, #52c41a)',
  yellow: 'var(--ant-color-warning, #faad14)',
  red: 'var(--ant-color-error, #ff4d4f)',
  idle: QUIET,
};

function stateBadge(facts: WorkflowsRow['of'], t: Translate): { label: string; color: string } | null {
  const { workflow } = facts;
  const complete = isWorkflowComplete(workflow);
  if (workflowNeedsUpdate(workflow)) {
    return { label: t('workbench.sidebar.badge.needsUpdate'), color: 'var(--ant-color-warning, #faad14)' };
  }
  if (!complete) return { label: t('workbench.sidebar.badge.incomplete'), color: QUIET };
  if (facts.unresolvable) {
    return { label: t('workbench.sidebar.badge.unresolved'), color: 'var(--ant-color-error, #ff4d4f)' };
  }
  if (isWorkflowDraft(workflow)) return { label: t('workbench.sidebar.badge.draft'), color: QUIET };
  if (!workflow.enabled) return { label: t('workbench.sidebar.badge.off'), color: QUIET };
  if (isWorkflowSchedulePaused(workflow)) return { label: t('workbench.sidebar.badge.paused'), color: QUIET };
  return null;
}

function workflowsFace(row: WorkflowsRow, { offers, t, dirtyTone, act }: WorkflowsFaceContext): TreeNode {
  const facts = row.of;
  const { workflow, boundCount } = facts;
  const state = composeBadge(stateBadge(facts, t), facts.dirty ? dirtyTone : null, undefined, t);

  // The bindings count sits before the state badge when both show, so the state reads first.
  const bindings =
    boundCount > 0
      ? createElement(
          'span',
          {
            key: 'bindings',
            style: { fontSize: 9, color: QUIET },
            title: t('workbench.sidebar.workflow.bindingsTooltip', { count: boundCount }),
          },
          t('workbench.sidebar.workflow.bindingsCount', { count: boundCount }),
        )
      : null;
  const badge =
    state && bindings
      ? createElement(
          'span',
          { style: { marginLeft: 'auto', display: 'inline-flex', gap: 8, alignItems: 'center' } },
          bindings,
          state,
        )
      : (state ??
        (bindings
          ? createElement(
              'span',
              { style: { marginLeft: 'auto', display: 'inline-flex', alignItems: 'center' } },
              bindings,
            )
          : undefined));

  return {
    ...placeOf(row),
    icon: createElement('span', {
      style: {
        display: 'inline-block',
        width: 8,
        height: 8,
        borderRadius: '50%',
        background: HEALTH_TONE[facts.health],
        marginRight: 2,
      },
    }),
    badge,
    canAddChild: false,
    onOpen: () => act.onSelectLiveWorkflow?.(workflow.uid, workflow.name),
    ...offeredRowWrites(offers, {
      onRename: async (name: string) => {
        await act.renameWorkflow(workflow.uid, name);
      },
      onDelete: () =>
        act.confirmDelete(workflow.name, () => {
          void act.deleteWorkflow(workflow.uid);
        }),
    }),
    ...exportNodeFields({ kind: 'liveWorkflow', uid: workflow.uid, name: workflow.name }, act.onExportEntity),
    awareness: { entityType: LIVE_WORKFLOW_ENTITY_TYPE, entityId: workflow.uid },
  };
}

const NO_WORKFLOW_ROWS: readonly WorkflowsRow[] = NO_ROWS;

export function useWorkflowTree(data: WorkflowListData, actions: WorkflowListActions): SidebarTree {
  const t = useT();
  const { dirtyTone } = useUiTheme();
  const act = useSteadyActions(actions);
  const lowerFilter = data.filterText.toLowerCase();

  const walked = useMemo(
    () =>
      data.sectionOpen
        ? workflowRows({
            liveWorkflows: data.liveWorkflows,
            liveVariables: data.liveVariables,
            liveCaches: data.liveCaches,
            activeEnvironmentId: data.activeEnvironmentId,
            dirtyWorkflowUids: data.dirtyWorkflowUids,
            unresolvableWorkflowUids: data.unresolvableWorkflowUids,
            lowerFilter,
          })
        : NO_WORKFLOW_ROWS,
    [
      data.sectionOpen,
      data.liveWorkflows,
      data.liveVariables,
      data.liveCaches,
      data.activeEnvironmentId,
      data.dirtyWorkflowUids,
      data.unresolvableWorkflowUids,
      lowerFilter,
    ],
  );
  const rows = useKeptRows(walked);

  const faceOf = useMemo((): FaceOf => {
    const ctx = { offers: data.offers, t, dirtyTone, act };
    return (row) => (isWorkflowsRow(row) ? workflowsFace(row, ctx) : null);
  }, [data.offers, t, dirtyTone, act]);

  return useMemo(() => ({ rows, faceOf }), [rows, faceOf]);
}
