/**
 * The settings store as one plain dict — every persisted definition's
 * current value, the rows that hold none left out. The shape "Export
 * Settings" writes and "Import Settings" reads back, and the
 * `settings.json` the diagnostic bundle carries.
 */

import { allDefs } from './registry';
import { get as getStoreValue } from './store';
import type { SettingKey } from './types';

/** Row kinds that hold no value of their own: buttons, facts, the workspace's files. */
const VALUELESS_TYPES: ReadonlySet<string> = new Set(['action', 'info', 'files-browser']);

export function isPersistedSetting(type: string): boolean {
  return !VALUELESS_TYPES.has(type);
}

export function snapshotSettings(): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const def of allDefs()) {
    if (!isPersistedSetting(def.type)) continue;
    out[def.key] = getStoreValue(def.key as SettingKey);
  }
  return out;
}
