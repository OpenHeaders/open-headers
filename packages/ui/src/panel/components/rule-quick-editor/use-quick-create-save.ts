/**
 * Shared save chain for every quick-editor CREATE body: resolve the
 * destination, build the seed, mint the entity, and cross the
 * publication gate — the popover's Save IS the publication gesture
 * (parity with the workbench scratch Save in `useSaveRuleFlow.persist`).
 * The write client forces `published: false` at creation; publishing is
 * the explicit second step, and a publish failure degrades honestly to
 * a draft.
 *
 * Destination resolution mints what the plan says is missing: a
 * collection-less workspace gets `New Rules Collection` (the sidebar's
 * create-action name), and a pending domain folder
 * (`quick-rule-destination.ts`) is created under the collection root —
 * the compact popover has no room for the workbench's
 * SaveToCollectionModal ceremony, so Save does the organizing. A folder
 * mint failure degrades to the collection root with a warning rather
 * than blocking the rule.
 *
 * Per-type bodies supply `buildSeed` (reading their live form state via
 * a ref) and an optional `valid` gate on top of the always-on `!saving`
 * — create Save needs no dirty gate (the user asked for the rule), only
 * a valid draft.
 *
 * The popover's hook makes the rule's writer and asks whether the person
 * may make a rule: a body hands in what to make and never holds the
 * writer, and where the person may not, nothing is savable, so the key
 * writes nothing. The whole chain asks what one new rule asks — the
 * collection and the folder it may make on the way ask the same acts.
 */

import { COLLECTION_ENTITY_TYPE } from '@openheaders/core/sync';
import { generateUid, type RuleSeed, toFolderName } from '@openheaders/core/utils';
import { type Translate, useT } from '@openheaders/ui/context/LocaleContext';
import { useSaveShortcut } from '@openheaders/ui/shared/hooks/dom/useSaveShortcut';
import { type UseRuleMutatorApi, useRuleMutator } from '@openheaders/ui/shared/hooks/mutators/useRuleMutator';
import { useActiveWorkspaceId } from '@openheaders/ui/shared/hooks/readers/useActiveWorkspaceId';
import { NEW_RULES_COLLECTION_NAME } from '@openheaders/ui/shared/naming';
import { applyCollectionCreate } from '@openheaders/ui/shared/sync/collection-write-client';
import { applyFolderCreate } from '@openheaders/ui/shared/sync/folder-write-client';
import type { App } from 'antd';
import { useState } from 'react';
import { usePanelOffers } from '../../offers/PanelOffersContext';

type MessageApi = ReturnType<typeof App.useApp>['message'];

/** Where the rule lands — produced by `useQuickCreateDestination`. */
export interface QuickCreateDestination {
  /** Chosen collection — null when the workspace has none yet. */
  collection: { uid: string; path: string } | null;
  /** Existing folder to create into (inside the collection). */
  folderPath: string | null;
  /** Folder to mint at save time under the collection root. */
  newFolderName: string | null;
}

interface UseQuickCreateSaveArgs {
  /** Builds the full rule seed from the CURRENT form state. */
  buildSeed: () => RuleSeed;
  destination: QuickCreateDestination;
  /** Extra validity gate on top of `!saving`; defaults to true. */
  valid?: boolean;
  message: MessageApi;
  onClose: () => void;
}

export interface QuickCreateSaveApi {
  saving: boolean;
  canSave: boolean;
  handleSave: () => Promise<void>;
  saveLabel: string;
}

/** One committed mint: the rule's identity, and whether the second
 *  (publication) step landed or the rule degraded to a draft. */
export interface QuickCreateSaveOutcome {
  ruleUid: string;
  published: boolean;
}

/** What the chain tells the person as it goes, each at the step it happens. */
export interface QuickCreateSays {
  noWorkspace(): void;
  collectionNotMade(): void;
  folderNotMade(name: string): void;
  ruleNotMade(detail: string | undefined): void;
  madeAsDraft(): void;
  made(): void;
}

/** The chain's words as the page's toasts, so every caller reports identically. */
export function quickCreateToasts(message: MessageApi, t: Translate): QuickCreateSays {
  return {
    noWorkspace: () => {
      message.error(t('panel.quickEditor.toast.noWorkspace'));
    },
    collectionNotMade: () => {
      message.error(t('panel.quickEditor.toast.collectionCreateFailed'));
    },
    folderNotMade: (name) => {
      message.warning(t('panel.quickEditor.toast.folderCreateFailed', { name }));
    },
    ruleNotMade: (detail) => {
      message.error(detail ?? t('panel.quickEditor.toast.createFailed'));
    },
    madeAsDraft: () => {
      message.warning(t('panel.quickEditor.toast.createdDraft'));
    },
    made: () => {
      message.success(t('panel.quickEditor.toast.created'));
    },
  };
}

export interface PerformQuickCreateSaveArgs {
  /** Builds the full rule seed from the CURRENT form state. */
  buildSeed: () => RuleSeed;
  destination: QuickCreateDestination;
  /** Workspace any auto-minted collection/folder lands in. */
  workspaceId: string | null;
  /** The rule's writer: the chain makes the rule and publishes it. */
  mutator: Pick<UseRuleMutatorApi, 'createRule' | 'publishRule'>;
  says: QuickCreateSays;
}

/**
 * The create-save chain itself, shared by the popover hook and the
 * rule-editor tab document: resolve the destination (minting the
 * default collection / domain folder where missing), create the rule,
 * cross the publication gate. What it writes is apart from what it
 * says; the outcome is null when nothing was minted.
 */
export async function performQuickCreateSave({
  buildSeed,
  destination,
  workspaceId,
  mutator,
  says,
}: PerformQuickCreateSaveArgs): Promise<QuickCreateSaveOutcome | null> {
  if (!workspaceId) {
    says.noWorkspace();
    return null;
  }
  const writeOpts = { workspaceId, surfaceId: 'devpanel' };

  let collection = destination.collection;
  if (!collection) {
    // First rule in a collection-less workspace: mint the default
    // collection instead of bouncing the user to the workbench.
    const collectionResult = await applyCollectionCreate({ name: NEW_RULES_COLLECTION_NAME }, writeOpts);
    if (!collectionResult.ok) {
      says.collectionNotMade();
      return null;
    }
    collection = { uid: collectionResult.collection.uid, path: collectionResult.collection.path };
  }

  let parentPath = destination.folderPath ?? collection.path;
  if (!destination.folderPath && destination.newFolderName) {
    const folderUid = generateUid();
    const folderResult = await applyFolderCreate(
      {
        folderUid,
        parent: { type: COLLECTION_ENTITY_TYPE, uid: collection.uid },
        name: destination.newFolderName,
      },
      writeOpts,
    );
    if (folderResult.ok) {
      parentPath = `${collection.path}/${toFolderName(destination.newFolderName, folderUid)}`;
    } else {
      says.folderNotMade(destination.newFolderName);
    }
  }

  const created = await mutator.createRule(buildSeed(), parentPath);
  if (!created.ok) {
    says.ruleNotMade(created.reason === 'other' ? created.message : undefined);
    return null;
  }
  const published = await mutator.publishRule(created.rule.uid);
  if (!published.ok) {
    says.madeAsDraft();
    return { ruleUid: created.rule.uid, published: false };
  }
  says.made();
  return { ruleUid: created.rule.uid, published: true };
}

export function useQuickCreateSave({
  buildSeed,
  destination,
  valid = true,
  message,
  onClose,
}: UseQuickCreateSaveArgs): QuickCreateSaveApi {
  const t = useT();
  // The workspace any collection or folder made on the way lands in.
  const workspaceId = useActiveWorkspaceId();
  const mutator = useRuleMutator({ workspaceId, surfaceId: 'devpanel', createOrigin: 'quick-editor' });
  const { createRule: mayCreate } = usePanelOffers();
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      const outcome = await performQuickCreateSave({
        buildSeed,
        destination,
        workspaceId,
        mutator,
        says: quickCreateToasts(message, t),
      });
      if (outcome !== null) onClose();
    } finally {
      setSaving(false);
    }
  };

  const { saveLabel, handleSaveRef } = useSaveShortcut();

  const canSave = mayCreate && !saving && valid;
  handleSaveRef.current = canSave ? () => void handleSave() : null;

  return { saving, canSave, handleSave, saveLabel };
}
