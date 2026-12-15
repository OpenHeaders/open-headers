import { describe, expect, it } from 'vitest';
import { chordToAccelerator } from '@/main/bootstrap/chord-accelerator';

describe('a Keymap chord as a menu key', () => {
  it('reads the command key, the other modifiers and a letter', () => {
    expect(chordToAccelerator('mod+n')).toBe('CommandOrControl+N');
    expect(chordToAccelerator('mod+shift+k')).toBe('CommandOrControl+Shift+K');
    expect(chordToAccelerator('ctrl+alt+w')).toBe('Control+Alt+W');
    expect(chordToAccelerator('alt+t')).toBe('Alt+T');
  });

  it('keeps a punctuation key and a digit as they are', () => {
    expect(chordToAccelerator('mod+,')).toBe('CommandOrControl+,');
    expect(chordToAccelerator('mod+[')).toBe('CommandOrControl+[');
    expect(chordToAccelerator("mod+'")).toBe("CommandOrControl+'");
    expect(chordToAccelerator('alt+1')).toBe('Alt+1');
  });

  it('names the keys the menu has its own word for', () => {
    expect(chordToAccelerator('mod+enter')).toBe('CommandOrControl+Return');
    expect(chordToAccelerator('alt+left')).toBe('Alt+Left');
    expect(chordToAccelerator('mod+space')).toBe('CommandOrControl+Space');
    expect(chordToAccelerator('mod+f5')).toBe('CommandOrControl+F5');
  });

  it('reads a chord stored in capitals', () => {
    expect(chordToAccelerator('Mod+Shift+P')).toBe('CommandOrControl+Shift+P');
  });

  it('gives no key to an action with no chord', () => {
    expect(chordToAccelerator('')).toBeUndefined();
  });

  it('gives no key to a chord a person types: a bare key, or one with Shift alone', () => {
    expect(chordToAccelerator('/')).toBeUndefined();
    expect(chordToAccelerator('n')).toBeUndefined();
    expect(chordToAccelerator('shift+d')).toBeUndefined();
    expect(chordToAccelerator('shift+?')).toBeUndefined();
  });

  it('gives no key to a chord whose key or modifier the menu cannot name', () => {
    expect(chordToAccelerator('mod+é')).toBeUndefined();
    expect(chordToAccelerator('mod+unidentified')).toBeUndefined();
    expect(chordToAccelerator('mod+hyper+k')).toBeUndefined();
  });
});
