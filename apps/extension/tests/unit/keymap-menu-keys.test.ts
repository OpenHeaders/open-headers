/**
 * The keys the host's own menu keeps for itself, as the Keymap pane
 * knows them: the table per platform, the host that is asked, the rows
 * it speaks for, and the sentence for a chord an action holds and for
 * one it does not.
 */

import '@openheaders/ui/workbench/settings/schema/keyboard';
import '@openheaders/ui/workbench/settings/schema/keyboard-devpanel';
import '@openheaders/ui/workbench/settings/schema/keyboard-filter';
import '@openheaders/ui/workbench/settings/schema/keyboard-popup';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { getTranslator } from '@openheaders/i18n';
import { menuKeyLookupNote } from '@openheaders/ui/workbench/settings/components/keymap/keymap-mark-copy';
import {
  hostMenuKeyOn,
  menuKeyOn,
  runsUnderHostMenu,
} from '@openheaders/ui/workbench/settings/components/keymap/keymap-menu-keys';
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

function declareHostMenu(): void {
  registerCapability('applyMenuShortcuts', () => {});
}

afterEach(() => {
  unregisterCapability('applyMenuShortcuts');
});

describe('the menu’s own keys', () => {
  it('holds New Window and Close Window on one chord each, on every platform', () => {
    for (const platform of ['mac', 'other'] as const) {
      expect(menuKeyOn('mod+shift+n', platform)).toBe('newWindow');
      expect(menuKeyOn('mod+shift+w', platform)).toBe('closeWindow');
    }
  });

  it('puts the tab pair on the brackets on a Mac, in both forms a press reads as', () => {
    expect(menuKeyOn('mod+shift+]', 'mac')).toBe('nextTab');
    expect(menuKeyOn('mod+shift+}', 'mac')).toBe('nextTab');
    expect(menuKeyOn('mod+shift+[', 'mac')).toBe('previousTab');
    expect(menuKeyOn('mod+shift+{', 'mac')).toBe('previousTab');
    expect(menuKeyOn('mod+tab', 'mac')).toBeNull();
  });

  it('puts the tab pair on Ctrl+Tab everywhere else', () => {
    expect(menuKeyOn('mod+tab', 'other')).toBe('nextTab');
    expect(menuKeyOn('mod+shift+tab', 'other')).toBe('previousTab');
    expect(menuKeyOn('mod+shift+]', 'other')).toBeNull();
  });

  it('has no key on an unbound row, on a chord off the table, or on one the menu takes from the Keymap', () => {
    expect(menuKeyOn('', 'mac')).toBeNull();
    expect(menuKeyOn('mod+s', 'other')).toBeNull();
    expect(menuKeyOn('mod+n', 'mac')).toBeNull();
    expect(menuKeyOn('mod+w', 'other')).toBeNull();
  });
});

describe('the host that is asked', () => {
  it('is one with a menu of its own', () => {
    declareHostMenu();
    expect(hostMenuKeyOn('mod+shift+n')).toBe('newWindow');
  });

  it('is no other: a host with no menu keeps no key', () => {
    expect(hostMenuKeyOn('mod+shift+n')).toBeNull();
  });
});

describe('the rows the menu’s keys speak for', () => {
  it('are the actions of the menu’s window: the workbench’s, the cross-surface ones, a filter box’s', () => {
    expect(runsUnderHostMenu(def('keyboard.newTab'))).toBe(true);
    expect(runsUnderHostMenu(def('keyboard.save'))).toBe(true);
    expect(runsUnderHostMenu(def('keyboard.find'))).toBe(true);
    expect(runsUnderHostMenu(def('keyboard.toggleDebugMode'))).toBe(true);
    expect(runsUnderHostMenu(def('keyboard.filter.wholeWord'))).toBe(true);
  });

  it('are not the popup’s or the DevTools panel’s', () => {
    expect(runsUnderHostMenu(def('keyboard.popup.addRule'))).toBe(false);
    expect(runsUnderHostMenu(def('keyboard.devpanel.reloadPage'))).toBe(false);
  });
});

describe('the lookup’s line for a pressed chord', () => {
  it('says the chord runs in place of the menu’s key when an action holds it', () => {
    declareHostMenu();
    expect(menuKeyLookupNote('mod+shift+n', [def('keyboard.newTab')], t)).toBe(
      "This shortcut runs in place of the app menu's own key: New Window.",
    );
  });

  it('says the chord is the menu’s own when no action holds it, or only one of another surface', () => {
    declareHostMenu();
    const own = "This shortcut is the app menu's own key: Close Window.";
    expect(menuKeyLookupNote('mod+shift+w', [], t)).toBe(own);
    expect(menuKeyLookupNote('mod+shift+w', [def('keyboard.popup.addRule')], t)).toBe(own);
  });

  it('says nothing for a chord the menu keeps no key on', () => {
    declareHostMenu();
    expect(menuKeyLookupNote('mod+s', [def('keyboard.save')], t)).toBeNull();
  });

  it('says nothing on a host with no menu of its own', () => {
    expect(menuKeyLookupNote('mod+shift+n', [def('keyboard.newTab')], t)).toBeNull();
  });
});
