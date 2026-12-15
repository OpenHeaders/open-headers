/**
 * The code editor's own keys, as the Keymap pane knows them: the table
 * per platform, the rows it speaks for, the sentence for a chord an
 * action holds and for one it does not, and the tie between the table
 * and the editor library it was measured on.
 */

import '@openheaders/ui/workbench/settings/schema/keyboard';
import '@openheaders/ui/workbench/settings/schema/keyboard-devpanel';
import '@openheaders/ui/workbench/settings/schema/keyboard-filter';
import '@openheaders/ui/workbench/settings/schema/keyboard-popup';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { getTranslator } from '@openheaders/i18n';
import {
  EDITOR_KEYS_MEASURED_ON,
  editorKeyOn,
  runsOverCodeEditor,
} from '@openheaders/ui/workbench/settings/components/keymap/keymap-editor-keys';
import { editorKeyLookupNote } from '@openheaders/ui/workbench/settings/components/keymap/keymap-mark-copy';
import { allDefs } from '@openheaders/ui/workbench/settings/registry';
import type { SettingDef, SettingKey } from '@openheaders/ui/workbench/settings/types';
import { describe, expect, it } from 'vitest';

const KEYBOARD_DEFS = allDefs().filter((d) => d.category === 'keyboard');

function def(key: SettingKey): SettingDef {
  const found = KEYBOARD_DEFS.find((d) => d.key === key);
  if (!found) throw new Error(`no keyboard def registered for ${key}`);
  return found;
}

const t = getTranslator('en');

describe('the code editor’s own keys', () => {
  it('holds the palette’s chord and the two sidebar chords on every platform', () => {
    for (const platform of ['mac', 'windows', 'linux'] as const) {
      expect(editorKeyOn('mod+k', platform)).toBe('twoKeyShortcuts');
      expect(editorKeyOn('mod+[', platform)).toBe('outdentLine');
      expect(editorKeyOn('mod+]', platform)).toBe('indentLine');
    }
  });

  it('puts the block comment on Shift+Alt+A, and on Linux on Ctrl+Shift+A', () => {
    expect(editorKeyOn('shift+alt+a', 'mac')).toBe('blockComment');
    expect(editorKeyOn('shift+alt+a', 'windows')).toBe('blockComment');
    expect(editorKeyOn('shift+alt+a', 'linux')).toBeNull();
    expect(editorKeyOn('mod+shift+a', 'linux')).toBe('blockComment');
    expect(editorKeyOn('mod+shift+a', 'mac')).toBeNull();
  });

  it('puts the find box’s whole word on Alt+W everywhere but a Mac', () => {
    expect(editorKeyOn('alt+w', 'windows')).toBe('wholeWord');
    expect(editorKeyOn('alt+w', 'linux')).toBe('wholeWord');
    expect(editorKeyOn('alt+w', 'mac')).toBeNull();
  });

  it('has no key on an unbound row or on a chord off the table', () => {
    expect(editorKeyOn('', 'mac')).toBeNull();
    expect(editorKeyOn('mod+s', 'windows')).toBeNull();
  });

  it('was measured on the editor library that is installed', () => {
    const require = createRequire(import.meta.url);
    const installed: unknown = JSON.parse(readFileSync(require.resolve('monaco-editor/package.json'), 'utf8'));
    const version =
      typeof installed === 'object' && installed !== null && 'version' in installed ? installed.version : '';
    // A new library version asks for a new measure of its keys on a
    // page that runs it, then for this constant to follow.
    expect(version).toBe(EDITOR_KEYS_MEASURED_ON);
  });
});

describe('the rows the editor’s keys speak for', () => {
  it('are the actions of a surface that mounts a code editor', () => {
    expect(runsOverCodeEditor(def('keyboard.toggleLeftSidebar'))).toBe(true);
    expect(runsOverCodeEditor(def('keyboard.toggleDebugMode'))).toBe(true);
    expect(runsOverCodeEditor(def('keyboard.devpanel.reloadPage'))).toBe(true);
  });

  it('are not the popup’s, a filter box’s, or the editor’s own three', () => {
    expect(runsOverCodeEditor(def('keyboard.popup.addRule'))).toBe(false);
    expect(runsOverCodeEditor(def('keyboard.filter.wholeWord'))).toBe(false);
    expect(runsOverCodeEditor(def('keyboard.find'))).toBe(false);
    expect(runsOverCodeEditor(def('keyboard.formatCode'))).toBe(false);
  });
});

describe('the lookup’s line for a pressed chord', () => {
  it('says the chord runs in place of the editor’s key when an action holds it', () => {
    expect(editorKeyLookupNote('mod+[', [def('keyboard.toggleLeftSidebar')], t)).toBe(
      "In a code editor, this shortcut runs in place of the editor's own key: Outdent Line.",
    );
  });

  it('says the chord is the editor’s own when no action holds it, or only one the editor never yields to', () => {
    const own = "In a code editor, this shortcut is the editor's own key: Indent Line.";
    expect(editorKeyLookupNote('mod+]', [], t)).toBe(own);
    expect(editorKeyLookupNote('mod+]', [def('keyboard.popup.addRule')], t)).toBe(own);
  });

  it('says nothing for a chord the editor has no key on', () => {
    expect(editorKeyLookupNote('mod+s', [def('keyboard.save')], t)).toBeNull();
  });
});
