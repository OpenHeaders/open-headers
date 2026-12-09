/**
 * The presses of the card on a `{{reference}}` — a variable's Save, by
 * the place the variable is kept in, and a live variable's override —
 * each through the write client the card's mutator calls.
 */

import type { Variable } from '@openheaders/core/types';
import { generateUid } from '@openheaders/core/utils';
import {
  applyCollectionCreate,
  applyCollectionVariablesReplacement,
} from '@openheaders/ui/shared/sync/collection-write-client';
import { applyEnvVariablesReplacement } from '@openheaders/ui/shared/sync/env-write-client';
import { applyLiveVariableOverride } from '@openheaders/ui/shared/sync/live-variable-write-client';
import {
  applyRequestCollectionCreate,
  applyRequestCollectionVariablesReplacement,
} from '@openheaders/ui/shared/sync/request-collection-write-client';
import {
  applyTemplateCollectionCreate,
  applyTemplateCollectionVariablesReplacement,
} from '@openheaders/ui/shared/sync/template-collection-write-client';
import { applyVaultReplacement } from '@openheaders/ui/shared/sync/vault-write-client';
import { applyWorkspaceVariablesReplacement } from '@openheaders/ui/shared/sync/workspace-variables-write-client';
import { aLiveVariableOf, anEnvironment, aWorkflow } from './lists';
import { landed, type Proof, type ProofSlice } from './proof';

/** The card's two saves in one place: a variable made there, then its value changed. */
async function madeThenChanged(replace: (next: Variable[], kept: Variable[]) => Promise<unknown>): Promise<void> {
  const made: Variable = { uid: generateUid(), name: 'token', value: 'first', type: 'default' };
  await replace([made], []);
  await replace([{ ...made, value: 'second' }], [made]);
}

export const VARIABLE_PROOFS = {
  'environment-variables.save': async (page) => {
    const environment = await anEnvironment(page.writeOptions());
    return () =>
      madeThenChanged((next, kept) => applyEnvVariablesReplacement(environment.uid, next, kept, page.writeOptions()));
  },
  'workspace-variables.save': async (page) => () =>
    madeThenChanged((next, kept) => applyWorkspaceVariablesReplacement(next, kept, page.writeOptions())),
  'rule-collection-variables.save': async (page) => {
    const collection = landed(await applyCollectionCreate({ name: 'Rules' }, page.writeOptions())).collection;
    return () =>
      madeThenChanged((next, kept) =>
        applyCollectionVariablesReplacement(collection.uid, next, kept, page.writeOptions()),
      );
  },
  'request-collection-variables.save': async (page) => {
    const collection = landed(await applyRequestCollectionCreate({ name: 'Requests' }, page.writeOptions())).collection;
    return () =>
      madeThenChanged((next, kept) =>
        applyRequestCollectionVariablesReplacement(collection.uid, next, kept, page.writeOptions()),
      );
  },
  'template-collection-variables.save': async (page) => {
    const collection = landed(
      await applyTemplateCollectionCreate({ name: 'Templates' }, page.writeOptions()),
    ).collection;
    return () =>
      madeThenChanged((next, kept) =>
        applyTemplateCollectionVariablesReplacement(collection.uid, next, kept, page.writeOptions()),
      );
  },
  'live-variable.override': async (page) => {
    const workflow = await aWorkflow(page.writeOptions());
    const variable = landed(await aLiveVariableOf(workflow.uid, page.writeOptions())).liveVariable;
    return async () => {
      await applyLiveVariableOverride(variable.uid, { value: 'typed' }, page.writeOptions());
      await applyLiveVariableOverride(variable.uid, null, page.writeOptions());
    };
  },
} satisfies ProofSlice;

/** A secret of the Vault, made by the card: the one write of a card that has no row. */
export const VAULT_SECRET_SAVE: Proof = async (page) => () =>
  applyVaultReplacement(
    [{ uid: generateUid(), kind: 'string', name: 'token', value: 'kept by one person' }],
    [],
    page.writeOptions(),
  );
