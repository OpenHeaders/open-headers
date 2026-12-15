/**
 * A surface's Save, on the one Save chord of the app — the Keymap's —
 * declared as a layer of the page's keymap: a popover, a dialog, a
 * value editor, a document. While the surface is shown the press is
 * its own, ahead of the page's Save and of any surface beneath it,
 * whether or not a save can land. With Save unbound in the Keymap no
 * surface saves by key.
 *
 * A dialog, and a surface that can be shown from one, names its
 * `place` — an element of the dialog, the element a popover hangs
 * from: under a dialog only the Save of what stands in it answers.
 */

import { type KeymapBinding, type LayerPlace, useLayerKeymapBindings } from '@openheaders/ui/shared/keyboard';
import { get as getSetting } from '@openheaders/ui/workbench/settings/store';
import { useMemo, useRef } from 'react';

/** The Save chord as the Keymap holds it now; empty when unbound. */
export function saveChord(): string {
  const chord = getSetting('keyboard.save');
  return typeof chord === 'string' ? chord : '';
}

export function useSaveKey(onSave: () => void, shown = true, place?: LayerPlace): void {
  const latest = useRef(onSave);
  latest.current = onSave;
  const bindings = useMemo<KeymapBinding[]>(() => [{ chord: saveChord, run: () => latest.current() }], []);
  useLayerKeymapBindings(bindings, shown, place);
}
