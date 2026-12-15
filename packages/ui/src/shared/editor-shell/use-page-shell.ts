/**
 * `usePageShell` — the editor shell's wiring for a tab that edits no
 * workspace entity: a page whose draft is saved through a plane of its
 * own (the server's administration), where who may save is not an act
 * on the shown workspace.
 *
 * It owns what `useEditorShell` owns of the tab's gate, and nothing of
 * an entity: the tab hears whether the page holds unsaved work, the save
 * is registered for the keyboard and the close prompt while it is
 * offered, and the output is the same branded header wiring, so the page
 * mounts the one `<EditorHeader>` every editor does. The caller says the
 * save's standing; no presence, no lifecycle chip and no field focus are
 * published, for there is no entity to publish them of.
 */

import { type EffectCallback, useEffect, useMemo } from 'react';
import type { ActStanding } from '../permissions/standing';
import { brandHeaderWiring, type EditorShellHeaderWiring } from './types';

export interface UsePageShellInput {
  isDirty: boolean;
  onSave: () => void;
  /** Whether the reader may save the page's draft, as the page's own plane says it. */
  saveStanding: ActStanding;
  onDirtyChange?: (dirty: boolean) => void;
  /** Registers the tab's save for the keyboard and the close prompt. A
   *  registrar may hand back its withdrawal; the shell calls it when the
   *  save is no longer offered. */
  registerSaveRef?: (saveFn: () => void) => ReturnType<EffectCallback>;
}

export interface UsePageShellOutput {
  headerProps: EditorShellHeaderWiring;
}

export function usePageShell(input: UsePageShellInput): UsePageShellOutput {
  const { isDirty, onSave, saveStanding, onDirtyChange, registerSaveRef } = input;

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    if (saveStanding !== 'held') return;
    return registerSaveRef?.(onSave);
  }, [registerSaveRef, onSave, saveStanding]);

  const headerProps = useMemo(
    () => brandHeaderWiring({ isDirty, status: null, onSave, saveStanding }),
    [isDirty, onSave, saveStanding],
  );

  return { headerProps };
}
