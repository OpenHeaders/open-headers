/**
 * `useCollectionVariablesDraft` — the draft of a rule collection's or a
 * template collection's variables: the rows being edited, dirty derived
 * against the saved ones, the per-leaf conflict wiring, and the Save
 * that replaces the set.
 *
 * Polymorphic over `kind`: which list the collection is read from,
 * which write the Save makes, which entity type the scope carries. The
 * editor that hosts it owns the header and the layout — the rule
 * collection's container editor, the template collection's. (A request
 * collection's variables are one slot of its container editor's larger
 * draft.)
 *
 * Collection variables sit between workspace and environment scope in
 * priority and reach only what is inside the collection. Secrets are
 * not supported here: collection variables are synced through Git in
 * team workspaces, and secrets stay local — the Vault is their home.
 */

import { COLLECTION_ENTITY_TYPE, TEMPLATE_COLLECTION_ENTITY_TYPE } from '@openheaders/core/sync';
import type { Collection, Variable } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { handedItemOf, useReprime } from '@openheaders/ui/shared/editor-shell';
import { stableStringify } from '@openheaders/ui/shared/forms';
import { useVariableMutator } from '@openheaders/ui/shared/hooks/mutators/useVariableMutator';
import { useRules } from '@openheaders/ui/shared/hooks/readers/useRules';
import { App } from 'antd';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  type CollectionVariableConflictsUi,
  useCollectionVariableConflictsUi,
} from './use-collection-variable-conflicts-ui';

export type CollectionVariablesKind = 'rule' | 'template';

export interface CollectionVariablesDraft {
  /** The collection as saved; null while it is unknown or gone. */
  collection: Collection | null;
  entityType: string;
  draft: Variable[];
  setDraft: (next: Variable[]) => void;
  isDirty: boolean;
  conflictsUi: CollectionVariableConflictsUi;
  /** Replaces the saved set with the draft; nothing while the draft is clean. */
  save: () => void;
}

const EMPTY_VARS: Variable[] = [];

// Order-SENSITIVE: collection variables persist their row order as
// fractional-index keys, so a drag-reorder shifts the signature, the
// draft reads dirty, and Save persists the new order.
function variablesSignature(vars: readonly Variable[]): string {
  return stableStringify(vars);
}

export function useCollectionVariablesDraft(
  kind: CollectionVariablesKind,
  collectionUid: string,
): CollectionVariablesDraft {
  const { message } = App.useApp();
  const t = useT();
  const { localCollections, templateCollections } = useRules();
  const { replaceCollectionVariables, replaceTemplateCollectionVariables } = useVariableMutator();

  const collection = useMemo(() => {
    const list = kind === 'template' ? templateCollections : localCollections;
    return list.find((each) => each.uid === collectionUid) ?? null;
  }, [kind, localCollections, templateCollections, collectionUid]);

  const replaceVariables = kind === 'template' ? replaceTemplateCollectionVariables : replaceCollectionVariables;
  const entityType = kind === 'template' ? TEMPLATE_COLLECTION_ENTITY_TYPE : COLLECTION_ENTITY_TYPE;

  const [draft, setDraft] = useState<Variable[]>(() => collection?.variables ?? EMPTY_VARS);
  const formFingerprint = useMemo(() => variablesSignature(draft), [draft]);

  // Conflict-baseline ref pattern (canonical recipe): the reprime
  // primes before the conflict wiring exists, so the baseline advance
  // goes through a ref the wiring fills in below.
  const onPrimedRef = useRef<(variables: Variable[]) => void>(() => undefined);

  const reprime = useReprime<Collection>({
    liveEntity: collection,
    scope: { entityType, entityId: collectionUid },
    enabled: collection !== null,
    formFingerprint,
    signature: (e) => variablesSignature(e.variables),
    populate: (e) => setDraft(e.variables),
    onPrimed: (e) => onPrimedRef.current(e.variables),
    handed: handedItemOf(COLLECTION_ENTITY_TYPE, TEMPLATE_COLLECTION_ENTITY_TYPE),
  });
  const isDirty = reprime.isDirty;

  const conflictsUi = useCollectionVariableConflictsUi({
    collectionUid,
    entityType,
    savedVariables: collection?.variables ?? null,
    draft,
    setDraft,
    isDirty,
  });
  onPrimedRef.current = conflictsUi.onPrimed;

  const save = useCallback(() => {
    if (!collection || !isDirty) return;
    void replaceVariables(collection.uid, draft).then((result) => {
      if (result.ok) {
        // Dirty derives from form-vs-canonical equality; the post-save
        // broadcast brings them into alignment automatically.
        conflictsUi.clearDismissed();
        return;
      }
      if (result.reason === 'not-found') {
        message.error(t('workbench.variables.collection.deletedElsewhere'));
        return;
      }
      const detail = 'message' in result ? result.message : undefined;
      message.error(
        detail
          ? t('workbench.variables.collection.saveFailedDetail', { message: detail })
          : t('workbench.variables.collection.saveFailed'),
      );
    });
  }, [collection, isDirty, draft, replaceVariables, message, conflictsUi, t]);

  return { collection, entityType, draft, setDraft, isDirty, conflictsUi, save };
}
