/**
 * useAddSampleCollection — the one press behind "Add the sample
 * collection" on the empty API Requests section, the section's `+` menu
 * and the welcome screen.
 *
 * A second press makes another copy, numbered as a second "New
 * Collection" is. A live variable's name is one of a kind in a
 * workspace, so the workflow and the variable are added only while no
 * live variable of that name exists; a later copy reads the first one's.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { useLiveVariables } from '@openheaders/ui/shared/hooks/readers/useLiveVariables';
import { useRequests } from '@openheaders/ui/shared/hooks/readers/useRequests';
import { uniqueName } from '@openheaders/ui/shared/naming';
import { App as AntApp } from 'antd';
import { useCallback } from 'react';
import { addSampleCollection } from '../add-sample-collection';
import { buildSampleCollectionPlan } from '../sample-collection';
import type { UseTabOpenersApi } from './tab-openers/shared';

interface UseAddSampleCollectionOptions {
  workspaceId: string | null;
  surfaceId: string;
  /** Whether the person may add it. Where not, the press is quiet: nothing is written. */
  offered: boolean;
  openRequestEditTab: UseTabOpenersApi['openRequestEditTab'];
}

export function useAddSampleCollection({
  workspaceId,
  surfaceId,
  offered,
  openRequestEditTab,
}: UseAddSampleCollectionOptions): () => Promise<void> {
  const t = useT();
  const { message } = AntApp.useApp();
  const { collections } = useRequests();
  const { variables: liveVariables } = useLiveVariables();

  return useCallback(async () => {
    if (!offered) return;
    // A fresh profile's workspace arrives a moment after the first paint;
    // a press before it says so, as the section's own Create does.
    if (workspaceId === null) {
      message.error(t('shared.sampleCollection.failed'));
      return;
    }
    const plan = buildSampleCollectionPlan(t);
    const name = uniqueName(plan.name, new Set(collections.map((collection) => collection.name)));
    const withWorkflow = !liveVariables.some((variable) => variable.name === plan.liveVariable.name);
    const added = await addSampleCollection({ plan, name, withWorkflow, mayAdd: offered, workspaceId, surfaceId });
    if (added === null) {
      message.error(t('shared.sampleCollection.failed'));
      return;
    }
    if (added.failed > 0) {
      message.warning(t('shared.sampleCollection.partial', { name, created: added.created, failed: added.failed }));
    } else if (added.workflow !== null) {
      message.success(t('shared.sampleCollection.addedWithWorkflow', { name, workflow: added.workflow.name }));
    } else {
      message.success(t('shared.sampleCollection.added', { name }));
    }
    if (added.signIn !== null) openRequestEditTab(added.signIn.uid, added.signIn.name, 'POST');
  }, [offered, workspaceId, surfaceId, collections, liveVariables, openRequestEditTab, message, t]);
}
