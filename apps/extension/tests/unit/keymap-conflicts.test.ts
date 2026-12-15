/**
 * Keymap conflict engine — pure index/scope semantics plus the
 * reserved-chord tables.
 *
 * Covers: the workbench/popup scope split (they never coexist on
 * screen, so identical chords across them are NOT conflicts), the
 * `global` subcategory counting in both scopes, empty chords never
 * conflicting, record-time owner lookup, and per-host reserved-chord
 * classification.
 */

import '@openheaders/ui/workbench/settings/schema/keyboard';
import '@openheaders/ui/workbench/settings/schema/keyboard-devpanel';
import '@openheaders/ui/workbench/settings/schema/keyboard-filter';
import '@openheaders/ui/workbench/settings/schema/keyboard-popup';
import {
  buildKeymapConflicts,
  findChordOwners,
  scopesOf,
} from '@openheaders/ui/workbench/settings/components/keymap/keymap-conflicts';
import { reservedKindFor } from '@openheaders/ui/workbench/settings/components/keymap/keymap-reserved';
import { allDefs } from '@openheaders/ui/workbench/settings/registry';
import type { SettingDef, SettingKey } from '@openheaders/ui/workbench/settings/types';
import { describe, expect, it } from 'vitest';

const KEYBOARD_DEFS = allDefs().filter((d) => d.category === 'keyboard');

function def(key: SettingKey): SettingDef {
  const found = KEYBOARD_DEFS.find((d) => d.key === key);
  if (!found) throw new Error(`no keyboard def registered for ${key}`);
  return found;
}

function reader(values: Record<string, string>): (key: SettingKey) => unknown {
  return (key) => values[key] ?? '';
}

describe('scopesOf', () => {
  it('splits workbench and popup keys into separate scopes', () => {
    expect(scopesOf(def('keyboard.newRule'))).toEqual(['workbench']);
    expect(scopesOf(def('keyboard.popup.addRule'))).toEqual(['popup']);
  });

  it('counts global-subcategory bindings in every surface’s scope', () => {
    expect(scopesOf(def('keyboard.toggleDebugMode'))).toEqual(['workbench', 'popup', 'devpanel']);
  });

  it('gives the DevTools panel’s chords a scope of their own', () => {
    expect(scopesOf(def('keyboard.devpanel.reloadPage'))).toEqual(['devpanel']);
  });

  it('gives a filter box’s chords a scope of their own', () => {
    expect(scopesOf(def('keyboard.filter.wholeWord'))).toEqual(['filter']);
  });
});

describe('a filter box’s chords', () => {
  it('share a chord with a workbench or a popup binding without colliding: the focused box takes the press', () => {
    const defs = [def('keyboard.closeTab'), def('keyboard.popup.addRule'), def('keyboard.filter.wholeWord')];
    const values = {
      'keyboard.closeTab': 'alt+w',
      'keyboard.popup.addRule': 'alt+w',
      'keyboard.filter.wholeWord': 'alt+w',
    };
    expect(buildKeymapConflicts(defs, reader(values)).size).toBe(0);
    expect(findChordOwners(defs, def('keyboard.filter.wholeWord'), 'alt+w', reader(values))).toEqual([]);
  });

  it('collide with each other', () => {
    const defs = [def('keyboard.filter.matchCase'), def('keyboard.filter.wholeWord')];
    const values = { 'keyboard.filter.matchCase': 'alt+w', 'keyboard.filter.wholeWord': 'alt+w' };
    expect([...buildKeymapConflicts(defs, reader(values)).keys()].sort()).toEqual([
      'keyboard.filter.matchCase',
      'keyboard.filter.wholeWord',
    ]);
  });
});

describe('the DevTools panel’s reload chord', () => {
  it('shares a chord with a workbench or a popup binding without colliding: the panel is its own surface', () => {
    const defs = [def('keyboard.newRule'), def('keyboard.popup.addRule'), def('keyboard.devpanel.reloadPage')];
    const values = {
      'keyboard.newRule': 'shift+r',
      'keyboard.popup.addRule': 'shift+r',
      'keyboard.devpanel.reloadPage': 'shift+r',
    };
    expect(buildKeymapConflicts(defs, reader(values)).size).toBe(0);
    expect(findChordOwners(defs, def('keyboard.devpanel.reloadPage'), 'shift+r', reader(values))).toEqual([]);
  });

  it('collides with a cross-surface binding, which the panel also takes', () => {
    const defs = [def('keyboard.toggleDebugMode'), def('keyboard.devpanel.reloadPage')];
    const values = { 'keyboard.toggleDebugMode': 'shift+d', 'keyboard.devpanel.reloadPage': 'shift+d' };
    expect([...buildKeymapConflicts(defs, reader(values)).keys()].sort()).toEqual([
      'keyboard.devpanel.reloadPage',
      'keyboard.toggleDebugMode',
    ]);
  });

  it('defaults to a chord no browser and no system reserves', () => {
    const chord = String(def('keyboard.devpanel.reloadPage').default);
    expect(chord).toBe('shift+r');
    expect(reservedKindFor(chord, 'extension', true)).toBeNull();
    expect(reservedKindFor(chord, 'extension', false)).toBeNull();
  });
});

describe('Save, the one chord of every surface that saves', () => {
  it('counts in the workbench and in the DevTools panel', () => {
    expect(scopesOf(def('keyboard.save'))).toEqual(['workbench', 'devpanel']);
  });

  it('collides with the panel’s reload chord: a document shown there takes the press', () => {
    const defs = [def('keyboard.save'), def('keyboard.devpanel.reloadPage')];
    const values = { 'keyboard.save': 'shift+r', 'keyboard.devpanel.reloadPage': 'shift+r' };
    expect([...buildKeymapConflicts(defs, reader(values)).keys()].sort()).toEqual([
      'keyboard.devpanel.reloadPage',
      'keyboard.save',
    ]);
    expect(
      findChordOwners(defs, def('keyboard.devpanel.reloadPage'), 'shift+r', reader(values)).map((d) => d.key),
    ).toEqual(['keyboard.save']);
  });

  it('still shares a chord with a popup binding without colliding', () => {
    const defs = [def('keyboard.save'), def('keyboard.popup.addRule')];
    const values = { 'keyboard.save': 'a', 'keyboard.popup.addRule': 'a' };
    expect(buildKeymapConflicts(defs, reader(values)).size).toBe(0);
  });
});

describe('buildKeymapConflicts', () => {
  it('flags every row of an in-scope duplicate, both ways', () => {
    const conflicts = buildKeymapConflicts(
      KEYBOARD_DEFS,
      reader({ 'keyboard.save': 'mod+k', 'keyboard.commandPalette': 'mod+k' }),
    );
    expect(conflicts.size).toBe(2);
    expect(conflicts.get('keyboard.save')?.map((d) => d.key)).toEqual(['keyboard.commandPalette']);
    expect(conflicts.get('keyboard.commandPalette')?.map((d) => d.key)).toEqual(['keyboard.save']);
  });

  it('exempts the region-arbitrated newTab/terminalNewTab pair from conflicts', () => {
    const values = { 'keyboard.newTab': 'mod+t', 'keyboard.terminalNewTab': 'mod+t' };
    const conflicts = buildKeymapConflicts(KEYBOARD_DEFS, reader(values));
    expect(conflicts.size).toBe(0);
    expect(findChordOwners(KEYBOARD_DEFS, def('keyboard.terminalNewTab'), 'mod+t', reader(values))).toEqual([]);
    // A third def on the same chord still conflicts with both.
    const withThird = { ...values, 'keyboard.save': 'mod+t' };
    const threeWay = buildKeymapConflicts(KEYBOARD_DEFS, reader(withThird));
    expect(
      threeWay
        .get('keyboard.save')
        ?.map((d) => d.key)
        .sort(),
    ).toEqual(['keyboard.newTab', 'keyboard.terminalNewTab']);
    expect(threeWay.get('keyboard.newTab')?.map((d) => d.key)).toEqual(['keyboard.save']);
  });

  it('does not cross the workbench/popup scope boundary', () => {
    const conflicts = buildKeymapConflicts(
      KEYBOARD_DEFS,
      reader({ 'keyboard.save': 'mod+e', 'keyboard.popup.addRule': 'mod+e' }),
    );
    expect(conflicts.size).toBe(0);
  });

  it('collides a global binding with either scope', () => {
    const conflicts = buildKeymapConflicts(
      KEYBOARD_DEFS,
      reader({ 'keyboard.toggleDebugMode': 'shift+d', 'keyboard.popup.cycleTheme': 'shift+d' }),
    );
    expect(conflicts.get('keyboard.toggleDebugMode')?.map((d) => d.key)).toEqual(['keyboard.popup.cycleTheme']);
    expect(conflicts.get('keyboard.popup.cycleTheme')?.map((d) => d.key)).toEqual(['keyboard.toggleDebugMode']);
  });

  it('never conflicts unbound (empty-chord) actions', () => {
    const conflicts = buildKeymapConflicts(KEYBOARD_DEFS, reader({ 'keyboard.save': '', 'keyboard.newRule': '' }));
    expect(conflicts.size).toBe(0);
  });

  it('lists all involved actions of a three-way duplicate', () => {
    const conflicts = buildKeymapConflicts(
      KEYBOARD_DEFS,
      reader({ 'keyboard.save': 'alt+z', 'keyboard.newRule': 'alt+z', 'keyboard.import': 'alt+z' }),
    );
    expect(conflicts.size).toBe(3);
    expect(conflicts.get('keyboard.save')?.map((d) => d.key)).toEqual(['keyboard.newRule', 'keyboard.import']);
  });
});

describe('findChordOwners', () => {
  it('finds the in-scope owner of a candidate chord', () => {
    const owners = findChordOwners(
      KEYBOARD_DEFS,
      def('keyboard.save'),
      'mod+k',
      reader({ 'keyboard.commandPalette': 'mod+k' }),
    );
    expect(owners.map((d) => d.key)).toEqual(['keyboard.commandPalette']);
  });

  it('ignores owners in the other scope', () => {
    const owners = findChordOwners(KEYBOARD_DEFS, def('keyboard.save'), 'e', reader({ 'keyboard.popup.addRule': 'e' }));
    expect(owners).toEqual([]);
  });

  it('sees popup and global owners from a popup action', () => {
    const owners = findChordOwners(
      KEYBOARD_DEFS,
      def('keyboard.popup.openWorkspace'),
      'shift+d',
      reader({ 'keyboard.toggleDebugMode': 'shift+d' }),
    );
    expect(owners.map((d) => d.key)).toEqual(['keyboard.toggleDebugMode']);
  });

  it('returns nothing for an empty chord', () => {
    expect(findChordOwners(KEYBOARD_DEFS, def('keyboard.save'), '', reader({ 'keyboard.newRule': '' }))).toEqual([]);
  });
});

describe('reservedKindFor', () => {
  it('classifies browser-reserved chords on browser-tab hosts only', () => {
    expect(reservedKindFor('mod+t', 'extension', false)).toBe('browser');
    expect(reservedKindFor('mod+shift+w', 'web', false)).toBe('browser');
    expect(reservedKindFor('mod+t', 'desktop', false)).toBeNull();
  });

  it('classifies macOS system chords on any host when on a Mac', () => {
    expect(reservedKindFor('mod+q', 'desktop', true)).toBe('system');
    expect(reservedKindFor('mod+space', 'extension', true)).toBe('system');
    expect(reservedKindFor('mod+q', 'desktop', false)).toBeNull();
  });

  it('leaves ordinary and empty chords unreserved', () => {
    expect(reservedKindFor('mod+shift+k', 'extension', true)).toBeNull();
    expect(reservedKindFor('', 'extension', true)).toBeNull();
  });
});
