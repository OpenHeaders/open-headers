/**
 * useNotAcceptedApplyAgain — a person's Apply again: what the list
 * offers it by, and the press itself.
 *
 * Each entry's standing is read from what the person holds on the
 * workspace, and there is none until the page knows: a control that
 * does is absent until then. A press hands the named entries to the
 * host. An entry that went in leaves the list by itself; what was not
 * applied stays, and is said in one toast.
 *
 * A workspace's removal pressed again deletes the workspace, so it asks
 * and answers as the Workspace Manager's Delete does.
 */

import {
  type NotAcceptedApplyOutcome,
  type NotAcceptedEntry,
  notAcceptedEntryKey,
  notAcceptedWorkspaceRemoval,
} from '@openheaders/core/sync';
import type { MessageKey } from '@openheaders/i18n';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useHeldActs } from '@openheaders/ui/shared/permissions/useHeldActs';
import { applyNotAcceptedAgain } from '@openheaders/ui/shared/sync/not-accepted-apply-write-client';
import { App as AntApp } from 'antd';
import { useCallback, useMemo } from 'react';
import { useConfirmWorkspaceDelete } from '../../workspace/useConfirmWorkspaceDelete';
import { entityLabel } from '../activity-entity-label';
import { type ApplyAgainStanding, applyAgainStanding } from './apply-again-standing';

export interface NotAcceptedApplyAgain {
  /** Each entry's standing by its key; empty until the page knows what the person holds. */
  standings: ReadonlyMap<string, ApplyAgainStanding>;
  applyAgain: (entries: readonly NotAcceptedEntry[]) => void;
}

/** The one entry named, where it is a workspace's removal: the press that asks first. */
function workspaceRemovalNamed(named: readonly NotAcceptedEntry[]): NotAcceptedEntry | null {
  const [only, ...others] = named;
  if (only === undefined || others.length > 0) return null;
  return notAcceptedWorkspaceRemoval(only) === undefined ? null : only;
}

/** What a workspace's delete that did not go in says; a host that answered nothing did not delete it. */
function deleteNotAppliedKey(outcome: NotAcceptedApplyOutcome | undefined): MessageKey | null {
  if (outcome === undefined) return 'workbench.workspace.deleteFailed';
  if (outcome.applied) return null;
  return outcome.reason === 'last-workspace'
    ? 'workbench.workspace.deleteLastInPlace'
    : 'workbench.workspace.deleteFailed';
}

export function useNotAcceptedApplyAgain(
  workspaceId: string | null,
  entries: readonly NotAcceptedEntry[],
): NotAcceptedApplyAgain {
  const t = useT();
  const { message } = AntApp.useApp();
  const held = useHeldActs(workspaceId);
  const confirmWorkspaceDelete = useConfirmWorkspaceDelete();

  const standings = useMemo(() => {
    const byKey = new Map<string, ApplyAgainStanding>();
    if (!held.known) return byKey;
    for (const entry of entries) byKey.set(notAcceptedEntryKey(entry), applyAgainStanding(held, entry));
    return byKey;
  }, [held, entries]);

  const applyAgain = useCallback(
    (named: readonly NotAcceptedEntry[]) => {
      if (workspaceId === null) return;

      const removal = workspaceRemovalNamed(named);
      if (removal !== null) {
        const name = removal.name ?? entityLabel(removal.itemType, removal.itemId);
        confirmWorkspaceDelete(name, async () => {
          const [outcome] = await applyNotAcceptedAgain(workspaceId, [removal]);
          const notApplied = deleteNotAppliedKey(outcome);
          if (notApplied === null) message.success(t('workbench.workspace.deletedToast', { name }));
          else message.error(t(notApplied));
        });
        return;
      }

      void applyNotAcceptedAgain(workspaceId, named).then((outcomes) => {
        const reasons = outcomes.flatMap((outcome) => (outcome.applied ? [] : [outcome.reason]));
        if (reasons.length === 0) return;
        if (named.length === 1 && reasons[0] === 'deleted-since') {
          message.error(t('workbench.activityFeed.notAccepted.deletedSince'));
          return;
        }
        message.error(t('workbench.activityFeed.notAccepted.notApplied', { count: reasons.length }));
      });
    },
    [workspaceId, message, t, confirmWorkspaceDelete],
  );

  return { standings, applyAgain };
}
