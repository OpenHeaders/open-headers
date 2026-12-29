/**
 * The sample collection's press.
 *
 * `useSampleCollectionAdder` writes the sample and says what landed — the
 * one write behind every door that adds it. `useAddSampleCollection` is
 * the press of "Add the sample collection" on the empty API Requests
 * section, the section's `+` menu and the welcome screen: the write, then
 * the sign-in request opened. A new workflow's example start takes the
 * adder alone and stays where it is.
 *
 * A second press makes another copy, numbered as a second "New
 * Collection" is, with a mock of its own. A live variable's name is one
 * of a kind in a workspace, so the workflow and the variable are added
 * only while no live variable of that name exists; a later copy reads
 * the first one's. The secret the sign-in sends is added only while the
 * vault holds none of its name: one a person keeps is left as it is.
 */

import type { MessageKey } from '@openheaders/i18n';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useLiveVariables } from '@openheaders/ui/shared/hooks/readers/useLiveVariables';
import { useRequests } from '@openheaders/ui/shared/hooks/readers/useRequests';
import { useVault } from '@openheaders/ui/shared/hooks/readers/useVault';
import { uniqueName } from '@openheaders/ui/shared/naming';
import { App as AntApp } from 'antd';
import { useCallback } from 'react';
import { type AddedSampleCollection, addSampleCollection } from '../add-sample-collection';
import { buildSampleCollectionPlan } from '../sample-collection';
import type { UseTabOpenersApi } from './tab-openers/shared';

/** The notice of a press that landed whole, by what came with the collection. */
function addedNotice(withWorkflow: boolean, withApiKey: boolean): MessageKey {
  if (withWorkflow) {
    return withApiKey ? 'shared.sampleCollection.addedWithWorkflowAndKey' : 'shared.sampleCollection.addedWithWorkflow';
  }
  return withApiKey ? 'shared.sampleCollection.addedWithKey' : 'shared.sampleCollection.added';
}

interface UseSampleCollectionAdderOptions {
  workspaceId: string | null;
  surfaceId: string;
  /** Whether the person may add it. Where not, the press is quiet: nothing is written. */
  offered: boolean;
}

/** Adds the sample and tells the person what landed; resolves `null` where nothing was added. */
export function useSampleCollectionAdder({
  workspaceId,
  surfaceId,
  offered,
}: UseSampleCollectionAdderOptions): () => Promise<AddedSampleCollection | null> {
  const t = useT();
  const { message } = AntApp.useApp();
  const { collections } = useRequests();
  const { variables: liveVariables } = useLiveVariables();
  const { vault, isReady: vaultRead } = useVault();

  return useCallback(async () => {
    if (!offered) return null;
    // A fresh profile's workspace arrives a moment after the first paint;
    // a press before it says so, as the section's own Create does.
    if (workspaceId === null) {
      message.error(t('shared.sampleCollection.failed'));
      return null;
    }
    const plan = buildSampleCollectionPlan(t);
    const name = uniqueName(plan.name, new Set(collections.map((collection) => collection.name)));
    const withWorkflow = !liveVariables.some((variable) => variable.name === plan.liveVariable.name);
    // A vault not read yet is not known to hold the secret or to lack it: nothing is added over it.
    const withApiKey = vaultRead && !vault.secrets.some((secret) => secret.name === plan.apiKey.name);
    const added = await addSampleCollection({
      plan,
      name,
      withWorkflow,
      withApiKey,
      mayAdd: offered,
      workspaceId,
      surfaceId,
    });
    if (added === null) {
      message.error(t('shared.sampleCollection.failed'));
      return null;
    }
    if (added.failed > 0) {
      message.warning(t('shared.sampleCollection.partial', { name, created: added.created, failed: added.failed }));
    } else {
      message.success(
        t(addedNotice(added.workflow !== null, added.apiKeyAdded), { name, workflow: added.workflow?.name ?? '' }),
      );
    }
    return added;
  }, [offered, workspaceId, surfaceId, collections, liveVariables, vault, vaultRead, message, t]);
}

interface UseAddSampleCollectionOptions extends UseSampleCollectionAdderOptions {
  openRequestEditTab: UseTabOpenersApi['openRequestEditTab'];
}

export function useAddSampleCollection({
  workspaceId,
  surfaceId,
  offered,
  openRequestEditTab,
}: UseAddSampleCollectionOptions): () => Promise<void> {
  const add = useSampleCollectionAdder({ workspaceId, surfaceId, offered });

  return useCallback(async () => {
    const added = await add();
    if (added?.signIn != null) openRequestEditTab(added.signIn.uid, added.signIn.name, 'POST');
  }, [add, openRequestEditTab]);
}
