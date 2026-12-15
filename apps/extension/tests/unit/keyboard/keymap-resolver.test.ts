/**
 * The keymap's resolver: bindings and a read press in, the press's one
 * owner out.
 */

import { type KeymapBinding, resolveKeymapPress } from '@openheaders/ui/shared/keyboard';
import { describe, expect, it } from 'vitest';

function binding(chord: string, when?: () => boolean): KeymapBinding {
  return { chord: () => chord, when, run: () => {} };
}

describe('the owner of a press', () => {
  it('is the binding on its chord, by any chord the press reads as', () => {
    const palette = binding('mod+k');
    const newRule = binding('alt+n');

    expect(resolveKeymapPress([palette, newRule], { chords: ['alt+˜', 'alt+n'], heldByField: false })).toBe(newRule);
  });

  it('is nobody when the press is a focused field’s own', () => {
    const debugMode = binding('shift+d');

    expect(resolveKeymapPress([debugMode], { chords: ['shift+d'], heldByField: true })).toBeNull();
    expect(resolveKeymapPress([debugMode], { chords: ['shift+d'], heldByField: false })).toBe(debugMode);
  });

  it('is the first of two bindings on one chord', () => {
    const first = binding('alt+t');
    const second = binding('alt+t');

    expect(resolveKeymapPress([first, second], { chords: ['alt+t'], heldByField: false })).toBe(first);
  });

  it('passes a binding that is not live to the next on the chord', () => {
    const terminalTab = binding('alt+t', () => false);
    const editorTab = binding('alt+t');

    expect(resolveKeymapPress([terminalTab, editorTab], { chords: ['alt+t'], heldByField: false })).toBe(editorTab);
    expect(resolveKeymapPress([terminalTab], { chords: ['alt+t'], heldByField: false })).toBeNull();
  });

  it('never is an unbound binding', () => {
    expect(resolveKeymapPress([binding('')], { chords: [''], heldByField: false })).toBeNull();
    expect(resolveKeymapPress([binding('')], { chords: [], heldByField: false })).toBeNull();
  });

  it('reads a chord at the press, so a rebind is live', () => {
    let chord = 'mod+k';
    const palette: KeymapBinding = { chord: () => chord, run: () => {} };

    chord = 'mod+shift+p';
    expect(resolveKeymapPress([palette], { chords: ['mod+k'], heldByField: false })).toBeNull();
    expect(resolveKeymapPress([palette], { chords: ['mod+shift+p'], heldByField: false })).toBe(palette);
  });
});
