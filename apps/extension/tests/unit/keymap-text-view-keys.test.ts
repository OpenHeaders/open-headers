/**
 * The keys every host keeps for a text and for the view, as the Keymap
 * pane knows them: the table per platform and host, and the sentence
 * for a chord an action holds and for one it does not.
 */

import '@openheaders/ui/workbench/settings/schema/keyboard';
import '@openheaders/ui/workbench/settings/schema/keyboard-popup';
import { getTranslator } from '@openheaders/i18n';
import { setCurrentHost } from '@openheaders/ui/shared/host-vocabulary';
import { textViewKeyLookupNote } from '@openheaders/ui/workbench/settings/components/keymap/keymap-mark-copy';
import {
  type TextViewKey,
  textViewKeyOn,
} from '@openheaders/ui/workbench/settings/components/keymap/keymap-text-view-keys';
import { allDefs } from '@openheaders/ui/workbench/settings/registry';
import type { SettingDef, SettingKey } from '@openheaders/ui/workbench/settings/types';
import { afterEach, describe, expect, it } from 'vitest';

const KEYBOARD_DEFS = allDefs().filter((d) => d.category === 'keyboard');

function def(key: SettingKey): SettingDef {
  const found = KEYBOARD_DEFS.find((d) => d.key === key);
  if (!found) throw new Error(`no keyboard def registered for ${key}`);
  return found;
}

const t = getTranslator('en');

const ON_EVERY_PLATFORM: ReadonlyArray<[string, TextViewKey]> = [
  ['mod+x', 'cut'],
  ['mod+c', 'copy'],
  ['mod+v', 'paste'],
  ['mod+a', 'selectAll'],
  ['mod+z', 'undo'],
  ['mod+shift+z', 'redo'],
  ['mod+shift+=', 'zoomIn'],
  ['mod+-', 'zoomOut'],
  ['mod+0', 'actualSize'],
];

afterEach(() => {
  setCurrentHost('extension');
});

describe('the text and view keys', () => {
  it('are the same nine on every platform and every host', () => {
    for (const host of ['extension', 'web', 'desktop'] as const) {
      for (const platform of ['mac', 'other'] as const) {
        for (const [chord, key] of ON_EVERY_PLATFORM) {
          expect(textViewKeyOn(chord, host, platform)).toBe(key);
        }
      }
    }
  });

  it('put Redo on a second key off a Mac', () => {
    expect(textViewKeyOn('mod+y', 'desktop', 'other')).toBe('redo');
    expect(textViewKeyOn('mod+y', 'extension', 'other')).toBe('redo');
    expect(textViewKeyOn('mod+y', 'desktop', 'mac')).toBeNull();
  });

  it('put Zoom In on the plus key with no Shift too, in a browser alone', () => {
    expect(textViewKeyOn('mod+=', 'extension', 'mac')).toBe('zoomIn');
    expect(textViewKeyOn('mod+=', 'web', 'other')).toBe('zoomIn');
    expect(textViewKeyOn('mod+=', 'desktop', 'mac')).toBeNull();
    expect(textViewKeyOn('mod+=', 'desktop', 'other')).toBeNull();
  });

  it('are none on an unbound row, a chord off the table, or the same key with another modifier', () => {
    expect(textViewKeyOn('', 'extension', 'mac')).toBeNull();
    expect(textViewKeyOn('mod+s', 'desktop', 'other')).toBeNull();
    expect(textViewKeyOn('alt+c', 'extension', 'other')).toBeNull();
    expect(textViewKeyOn('mod+shift+c', 'desktop', 'mac')).toBeNull();
  });
});

describe('the lookup’s line for a pressed chord', () => {
  it('says the chord runs in place of the key when an action holds it, of any surface', () => {
    expect(textViewKeyLookupNote('mod+c', [def('keyboard.newTab')], t)).toBe('This shortcut runs in place of Copy.');
    expect(textViewKeyLookupNote('mod+0', [def('keyboard.popup.addRule')], t)).toBe(
      'This shortcut runs in place of Actual Size.',
    );
  });

  it('says the chord is the key when no action holds it', () => {
    expect(textViewKeyLookupNote('mod+z', [], t)).toBe('This shortcut is the key for Undo.');
    expect(textViewKeyLookupNote('mod+shift+=', [], t)).toBe('This shortcut is the key for Zoom In.');
  });

  it('says nothing for a chord that is no text or view key', () => {
    expect(textViewKeyLookupNote('mod+s', [def('keyboard.save')], t)).toBeNull();
  });

  it('follows the host: the plus key with no Shift is a key in a browser alone', () => {
    expect(textViewKeyLookupNote('mod+=', [], t)).toBe('This shortcut is the key for Zoom In.');
    setCurrentHost('desktop');
    expect(textViewKeyLookupNote('mod+=', [], t)).toBeNull();
  });
});
