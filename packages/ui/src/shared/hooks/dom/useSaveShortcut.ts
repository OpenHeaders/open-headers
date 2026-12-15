/**
 * The Save of a layered editing surface — the Keymap's Save chord saves
 * regardless of the focused element while the surface is shown. The
 * caller assigns `handleSaveRef` each render: the current save closure
 * when saveable, null otherwise.
 *
 * Surfaces stack (a rule quick-editor popover with a variable popover
 * on top), and one press must save one of them: each declares its Save
 * as a layer of the page's keymap, where the layer shown last is asked
 * first. It owns the chord outright — an unsaveable top layer takes the
 * press rather than letting it fall through and save a layer the user
 * isn't looking at.
 *
 * A surface that stays mounted while it is not shown (a form kept for
 * its unsaved fields) passes `active`: it is a layer only while it is
 * on screen.
 */

import { type KeymapBinding, useLayerKeymapBindings } from '@openheaders/ui/shared/keyboard';
import { useShortcutLabel } from '@openheaders/ui/workbench/hooks/useWorkspaceShortcuts';
import { get as getSetting } from '@openheaders/ui/workbench/settings/store';
import { type RefObject, useMemo, useRef } from 'react';

export interface SaveShortcutApi {
  saveLabel: string;
  /** Set to the save closure when saveable, null otherwise. */
  handleSaveRef: RefObject<(() => void) | null>;
}

function saveChord(): string {
  const chord = getSetting('keyboard.save');
  return typeof chord === 'string' ? chord : '';
}

export function useSaveShortcut(active = true): SaveShortcutApi {
  const saveLabel = useShortcutLabel('save');
  const handleSaveRef = useRef<(() => void) | null>(null);
  const bindings = useMemo<KeymapBinding[]>(() => [{ chord: saveChord, run: () => handleSaveRef.current?.() }], []);
  useLayerKeymapBindings(bindings, active);
  return { saveLabel, handleSaveRef };
}
