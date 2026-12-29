/**
 * `useEditorShell` — universal editor wiring layer.
 *
 * The hook owns the concerns that recurred as bug-class sources across
 * sessions 31, 56–68:
 *
 *   - **BC1** (comparison shape): `useReprime` (called internally for
 *     edit mode) owns `formFp !== primedFp`. Editor never reads both
 *     fingerprints simultaneously.
 *   - **BC6** (forgot to mount `<EditorHeader>`): output `headerProps`
 *     is branded (`EditorShellHeaderWiring`); only this hook produces
 *     it. Combined with the AST lint rule (Phase A deliverable A5),
 *     "called the hook but didn't mount the header" becomes a TS +
 *     lint failure.
 *   - **BC7** (forgot to call `useEditorDirty`): bundled into this
 *     hook's `useEffect`. There is no separate hook to forget.
 *   - **BC8** (wrong `entityType` in `<EntityScopeProvider>`): the hook
 *     accepts `entityType` once and re-emits it via branded `scopeProps`.
 *     Editor cannot mismatch scope-type vs hook-type because there is
 *     only one input.
 *
 * Editor owns layout. Hook owns wiring. Sub-editors can call this hook
 * for their own wiring without buying any JSX wrapper.
 */

import { useWorkbenchEditingScopeWorkspaceId } from '@openheaders/ui/workbench/hooks/EditingScopeWorkspaceContext';
import { type EffectCallback, useEffect, useMemo } from 'react';
import type { EntityFieldProps } from '../awareness/EntityField';
import { useEditorDirty } from '../awareness/use-editor-dirty';
import { useEditorLifecycle } from '../awareness/use-editor-lifecycle';
import { useSaveStanding } from '../permissions/useSaveStanding';
import {
  brandHeaderWiring,
  brandScopeWiring,
  type EditorLifecycleStatus,
  type EditorShellHeaderWiring,
  type EditorShellScopeWiring,
} from './types';

export type EditorShellFieldProps = Omit<EntityFieldProps, 'children'>;

export interface UseEditorShellInput {
  entityType: string;
  /** May be `null` while in `create` mode (no entity minted yet). */
  entityId: string | null;
  /** Caller derives this — for `edit` mode pass `useReprime(...).isDirty`;
   *  for `create` mode pass an editor-supplied flag. The hook itself
   *  doesn't care which mode produced it. */
  isDirty: boolean;
  /** `create` mode: the form holds only what a blank one opens with.
   *  Save stays offered — a blank thing can be saved — but the tab is
   *  told it holds no work, so it closes unasked. */
  nothingTyped?: boolean;
  /** Publication state for entities with live runners. Drives the
   *  publish-gate Save semantics on `<EditorHeader>`. */
  isPublished?: boolean;
  /** Whether the entity has all required fields filled in with valid
   *  values. Same `isXComplete()` predicate the tab prefix icon +
   *  sidebar consume. When false (and the entity is minted), the
   *  chip shows `'draft'` — the user still has work to do before
   *  the entity can be Live. */
  isComplete?: boolean;
  /** Whether the entity has unresolved `{{ref}}`s in the active scope.
   *  Mirrors `unresolvableXUids.has(uid)` — same source as the sidebar's
   *  `unresolved` badge and the tab's yellow icon. */
  isUnresolved?: boolean;
  /** Whether no `{{ref}}` of the entity misses and one names a live
   *  variable that holds no value yet: nothing to mend here, a workflow
   *  to run. */
  hasNoValue?: boolean;
  /** With `hasNoValue`: what waits is a step's capture alone, which a
   *  run of its workflow fills and nothing else does. */
  noValueInRun?: boolean;
  /** Whether the entity holds something this build does not know and
   *  is read-only here until the app is updated. Outranks every state
   *  but scratch — nothing the user does here makes it Live. */
  needsUpdate?: boolean;
  onSave: () => void;
  onDirtyChange?: (dirty: boolean) => void;
  /** Registers the tab's save for the keyboard and the close prompt. A
   *  registrar may hand back its withdrawal; the shell calls it when the
   *  save is no longer offered. */
  registerSaveRef?: (saveFn: () => void) => ReturnType<EffectCallback>;
  options?: {
    /** Sensitive-entity carve-out (Vault). When true, `field` returns
     *  null so the editor cannot accidentally publish per-field focus
     *  for secret material. */
    disableFieldFocus?: boolean;
  };
}

export interface UseEditorShellOutput {
  isDirty: boolean;
  headerProps: EditorShellHeaderWiring;
  scopeProps: EditorShellScopeWiring;
  /** Per-field props builder. `null` when `options.disableFieldFocus`. */
  field: ((path: string) => EditorShellFieldProps) | null;
}

export function useEditorShell(input: UseEditorShellInput): UseEditorShellOutput {
  const {
    entityType,
    entityId,
    isDirty,
    nothingTyped,
    isPublished,
    isComplete,
    isUnresolved,
    hasNoValue,
    noValueInRun,
    needsUpdate,
    onSave,
    onDirtyChange,
    registerSaveRef,
    options,
  } = input;

  // BC7 — dirty publishing into surface awareness, bundled.
  useEditorDirty({ entityType, entityId }, isDirty);

  // onDirtyChange transition firing. The tab hears whether closing it
  // would let work go: a new tab nobody typed in holds none.
  const holdsWork = isDirty && nothingTyped !== true;
  useEffect(() => {
    onDirtyChange?.(holdsWork);
  }, [holdsWork, onDirtyChange]);

  // Only Save needs an act: the draft is the person's own. What saving
  // this kind asks is judged on the workspace the surface shows.
  const saveStanding = useSaveStanding(entityType, entityId !== null, useWorkbenchEditingScopeWorkspaceId());

  // Save-ref registration — the editor passes a stable callback
  // (typically wrapped in useCallback) so the Cmd+S and close-prompt
  // plumbing collects exactly one handle, and only while the person may
  // save: a save that is not offered is withdrawn.
  useEffect(() => {
    if (saveStanding !== 'held') return;
    return registerSaveRef?.(onSave);
  }, [registerSaveRef, onSave, saveStanding]);

  // Lifecycle status — Draft means "not Live yet", whether that's
  // because the entity is missing required fields OR is complete-
  // but-unpublished. Live = complete + published + resolved refs.
  //
  //   create-mode (no entity yet)              → 'scratch'
  //   needs a newer version                    → 'needs-update'
  //   !complete                                → 'draft'
  //   complete + unresolved                    → 'unresolved'
  //   complete + a live variable with no value → 'no-value'
  //   complete + a step's capture alone waits  → 'no-value-in-run'
  //   complete + resolved + !published         → 'draft'
  //   complete + resolved + published (or no gate) → null (Live)
  //
  // Precedence: scratch → needs-update → !complete-as-draft → unresolved → no-value → draft → null.
  // Same predicates the tab prefix icon + sidebar consume; the chip
  // never disagrees with the row icon.
  let status: EditorLifecycleStatus;
  if (entityId === null) {
    status = 'scratch';
  } else if (needsUpdate === true) {
    status = 'needs-update';
  } else if (isComplete === false) {
    status = 'draft';
  } else if (isUnresolved === true) {
    status = 'unresolved';
  } else if (hasNoValue === true) {
    status = noValueInRun === true ? 'no-value-in-run' : 'no-value';
  } else if (isPublished === false) {
    status = 'draft';
  } else {
    status = null;
  }

  // Lifecycle publishing — mirrors useEditorDirty. The footer renders
  // one chip for whichever editor's tab is active.
  useEditorLifecycle({ entityType, entityId }, status);

  const headerProps = useMemo(
    () => brandHeaderWiring({ isDirty, isPublished, status, onSave, saveStanding }),
    [isDirty, isPublished, status, onSave, saveStanding],
  );

  const scopeProps = useMemo(() => brandScopeWiring({ entityType, entityId }), [entityType, entityId]);

  const disableField = options?.disableFieldFocus === true;
  const field = useMemo<UseEditorShellOutput['field']>(
    () => (disableField ? null : (path: string) => ({ path, entityType, entityId })),
    [disableField, entityType, entityId],
  );

  return {
    isDirty,
    headerProps,
    scopeProps,
    field,
  };
}
