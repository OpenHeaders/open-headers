/**
 * The one-time steps a stored scope of settings goes through when the
 * app's own reading of it changes. A step is named by the version its
 * scope is at once it ran; the steps of a scope run in that order, each
 * once for a stored dict (`migrate.ts`).
 *
 * A step is for a change a new default alone cannot make: the store
 * saves a scope whole, so a stored dict holds every key at the value it
 * had at the last save — a default nobody chose among them.
 */

import type { SettingScope } from '../storage/adapter';

export type ScopeDict = Record<string, unknown>;

export interface ScopeStep {
  version: number;
  apply(dict: ScopeDict): ScopeDict;
}

/** Drops stored values, so each key reads its registered default again. */
function resetToDefault(keys: readonly string[]): ScopeStep['apply'] {
  return (dict) => {
    const next = { ...dict };
    for (const key of keys) delete next[key];
    return next;
  };
}

export const SCOPE_STEPS: Readonly<Partial<Record<SettingScope, readonly ScopeStep[]>>> = {
  user: [
    // The code editor's text went a size down with the request editors
    // around it (12px, the side tree's): every stored size is dropped
    // once, and a person who wants another sets it again.
    { version: 1, apply: resetToDefault(['editor.fontSize']) },
  ],
};
