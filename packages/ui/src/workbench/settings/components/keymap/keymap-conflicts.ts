/**
 * keymap-conflicts — pure duplicate-assignment engine for the Keymap
 * pane.
 *
 * Workbench, popup and DevTools panel are separate conflict scopes:
 * they never coexist on screen, so `keyboard.save`,
 * `keyboard.popup.editRow` and a panel chord (`keyboard.devpanel.*`) may
 * share a chord without colliding. Cross-surface bindings (subcategory
 * `global`, e.g. the Debug mode toggle) dispatch on every surface and
 * therefore count in ALL of them. Save is the one chord of every
 * surface that saves — the workbench's editors, the DevTools panel's
 * documents and popovers — so it counts in both. A filter box's chords
 * (`keyboard.filter.*`) are a scope of their own: the focused box takes
 * the press, so they collide with each other alone. An empty chord is
 * unbound and never conflicts.
 *
 * Kept free of React and the settings store — callers supply the live
 * values — so the index is unit-testable as data in, data out.
 */

import type { SettingDef, SettingKey } from '../../types';

export type KeymapScope = 'workbench' | 'popup' | 'devpanel' | 'filter';

const SCOPES: readonly KeymapScope[] = ['workbench', 'popup', 'devpanel', 'filter'];

/** The scopes a cross-surface (`global`) binding dispatches in — every
 *  surface's own; a focused filter box takes its chords before them. */
const SURFACE_SCOPES: readonly KeymapScope[] = ['workbench', 'popup', 'devpanel'];

/** The scopes Save dispatches in: every surface that mounts something to save. */
const SAVE_SCOPES: readonly KeymapScope[] = ['workbench', 'devpanel'];

/** The conflict scope(s) a binding dispatches in. */
export function scopesOf(def: SettingDef): readonly KeymapScope[] {
  if (def.subcategory === 'global') return SURFACE_SCOPES;
  if (def.key === 'keyboard.save') return SAVE_SCOPES;
  if (def.key.startsWith('keyboard.filter.')) return ['filter'];
  if (def.key.startsWith('keyboard.devpanel.')) return ['devpanel'];
  return def.key.startsWith('keyboard.popup.') ? ['popup'] : ['workbench'];
}

export type ChordValueReader = (key: SettingKey) => unknown;

/**
 * Pairs whose bindings deliberately share a chord: dispatch is
 * region-arbitrated (the first def matches only in a focus region the
 * second falls through from), so both never fire on one keypress and
 * the pane must not read the shared chord as a collision. Canonical
 * form: the two setting keys sorted and joined with `|`.
 */
const ARBITRATED_PAIRS: ReadonlySet<string> = new Set(['keyboard.newTab|keyboard.terminalNewTab']);

function isArbitratedPair(a: string, b: string): boolean {
  return ARBITRATED_PAIRS.has(a < b ? `${a}|${b}` : `${b}|${a}`);
}

function chordOf(def: SettingDef, getValue: ChordValueReader): string {
  const value = getValue(def.key);
  return typeof value === 'string' ? value : '';
}

/**
 * Index every duplicate assignment: setting key → the OTHER defs bound
 * to the same chord in a shared scope. Keys with no conflict are absent,
 * so `result.size` is the number of involved rows.
 */
export function buildKeymapConflicts(
  defs: readonly SettingDef[],
  getValue: ChordValueReader,
): ReadonlyMap<string, readonly SettingDef[]> {
  const byScope: Record<KeymapScope, Map<string, SettingDef[]>> = {
    workbench: new Map(),
    popup: new Map(),
    devpanel: new Map(),
    filter: new Map(),
  };
  for (const def of defs) {
    const chord = chordOf(def, getValue);
    if (chord.length === 0) continue;
    for (const scope of scopesOf(def)) {
      const group = byScope[scope].get(chord);
      if (group) group.push(def);
      else byScope[scope].set(chord, [def]);
    }
  }

  const conflicts = new Map<string, SettingDef[]>();
  for (const scope of SCOPES) {
    for (const group of byScope[scope].values()) {
      if (group.length < 2) continue;
      for (const def of group) {
        const fresh: SettingDef[] = [];
        const others = conflicts.get(def.key) ?? fresh;
        for (const other of group) {
          if (other.key === def.key || isArbitratedPair(def.key, other.key)) continue;
          if (!others.some((d) => d.key === other.key)) others.push(other);
        }
        // A row whose only same-chord partner is arbitrated isn't a
        // conflict — don't index an empty entry for it.
        if (others.length > 0) conflicts.set(def.key, others);
      }
    }
  }
  return conflicts;
}

/**
 * The defs (excluding `self`) currently bound to `chord` in a scope
 * shared with `self` — the record-time interception check. Empty for an
 * empty chord.
 */
export function findChordOwners(
  defs: readonly SettingDef[],
  self: SettingDef,
  chord: string,
  getValue: ChordValueReader,
): readonly SettingDef[] {
  if (chord.length === 0) return [];
  const selfScopes = scopesOf(self);
  const owners: SettingDef[] = [];
  for (const def of defs) {
    if (def.key === self.key || isArbitratedPair(def.key, self.key)) continue;
    if (!scopesOf(def).some((scope) => selfScopes.includes(scope))) continue;
    if (chordOf(def, getValue) === chord) owners.push(def);
  }
  return owners;
}
