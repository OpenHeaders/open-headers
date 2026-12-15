/**
 * The Save of a surface whose chord is fixed — Cmd+S on a Mac, Ctrl+S
 * elsewhere — declared as a layer of the page's keymap: a dialog, a
 * value editor, a document. While the surface is shown the press is
 * its own, ahead of the page's Save and of any surface beneath it,
 * whether or not a save can land.
 */

import { type KeymapBinding, useLayerKeymapBindings } from '@openheaders/ui/shared/keyboard';
import { useMemo, useRef } from 'react';

export const FIXED_SAVE_CHORD = 'mod+s';

export function useFixedSaveKey(onSave: () => void, shown = true): void {
  const latest = useRef(onSave);
  latest.current = onSave;
  const bindings = useMemo<KeymapBinding[]>(() => [{ chord: () => FIXED_SAVE_CHORD, run: () => latest.current() }], []);
  useLayerKeymapBindings(bindings, shown);
}
