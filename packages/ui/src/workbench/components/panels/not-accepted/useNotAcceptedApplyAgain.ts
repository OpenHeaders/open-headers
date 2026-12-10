/**
 * useNotAcceptedApplyAgain — a person's Apply again: what the list
 * offers it by, and the press itself.
 *
 * Each entry's standing is read from what the person holds on the
 * workspace, and there is none until the page knows: a control that
 * does is absent until then. A press hands the named entries to the
 * host. An entry that went in leaves the list by itself; what was not
 * applied stays, and is said in one toast.
 */

import { type NotAcceptedEntry, notAcceptedEntryKey } from '@openheaders/core/sync';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useHeldActs } from '@openheaders/ui/shared/permissions/useHeldActs';
import { applyNotAcceptedAgain } from '@openheaders/ui/shared/sync/not-accepted-apply-write-client';
import { App as AntApp } from 'antd';
import { useCallback, useMemo } from 'react';
import { type ApplyAgainStanding, applyAgainStanding } from './apply-again-standing';

export interface NotAcceptedApplyAgain {
  /** Each entry's standing by its key; empty until the page knows what the person holds. */
  standings: ReadonlyMap<string, ApplyAgainStanding>;
  applyAgain: (entries: readonly NotAcceptedEntry[]) => void;
}

export function useNotAcceptedApplyAgain(
  workspaceId: string | null,
  entries: readonly NotAcceptedEntry[],
): NotAcceptedApplyAgain {
  const t = useT();
  const { message } = AntApp.useApp();
  const held = useHeldActs(workspaceId);

  const standings = useMemo(() => {
    const byKey = new Map<string, ApplyAgainStanding>();
    if (!held.known) return byKey;
    for (const entry of entries) byKey.set(notAcceptedEntryKey(entry), applyAgainStanding(held, entry));
    return byKey;
  }, [held, entries]);

  const applyAgain = useCallback(
    (named: readonly NotAcceptedEntry[]) => {
      if (workspaceId === null) return;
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
    [workspaceId, message, t],
  );

  return { standings, applyAgain };
}
