/**
 * The keymap's resolver: which binding owns a press. Pure — bindings and
 * a read press in, at most one binding out.
 *
 * Two rules hold for every surface:
 *   - a press a focused field acts on is the field's, whatever is bound
 *     to it;
 *   - a press has one owner: the first live binding on its chord, in the
 *     order the bindings were declared.
 */

export interface KeymapBinding {
  /** The chord, read at the press, so a rebind is live. Empty: unbound. */
  chord: () => string;
  /** Live only while this holds. Left out: always live. */
  when?: () => boolean;
  /**
   * Answers while a terminal has the focus too, ahead of the shell.
   * Left out, the shell keeps the press wherever it has a use for it.
   */
  overTerminal?: boolean;
  run: () => void;
}

export interface KeymapPress {
  /** Every chord the press reads as. */
  chords: readonly string[];
  /** A field has the focus, and the press is one it acts on. */
  heldByField: boolean;
}

export function resolveKeymapPress(bindings: Iterable<KeymapBinding>, press: KeymapPress): KeymapBinding | null {
  if (press.heldByField || press.chords.length === 0) return null;
  for (const binding of bindings) {
    const chord = binding.chord();
    if (chord === '' || !press.chords.includes(chord)) continue;
    if (binding.when && !binding.when()) continue;
    return binding;
  }
  return null;
}
