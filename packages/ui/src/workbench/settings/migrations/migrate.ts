/**
 * A stored scope brought through the steps it has not been through.
 * Pure: a dict in, a dict out. The version rides in the dict itself, so
 * a step and its mark are one save and no storage needs a second place
 * for it; no setting's key can take the mark's name.
 */

import type { SettingScope } from '../storage/adapter';
import { SCOPE_STEPS, type ScopeDict, type ScopeStep } from './steps';

export const SCOPE_VERSION_KEY = '$version';

function stepsOf(scope: SettingScope): readonly ScopeStep[] {
  return SCOPE_STEPS[scope] ?? [];
}

/** The version a scope's dict is at once every step ran; 0 for a scope with none. */
export function latestScopeVersion(scope: SettingScope): number {
  const steps = stepsOf(scope);
  return steps[steps.length - 1]?.version ?? 0;
}

function storedVersion(dict: ScopeDict): number {
  const version = dict[SCOPE_VERSION_KEY];
  return typeof version === 'number' && Number.isInteger(version) && version > 0 ? version : 0;
}

/** `changed` says a step ran: the dict handed back is then a new one, at the scope's latest version. */
export function migrateScopeDict(scope: SettingScope, stored: ScopeDict): { dict: ScopeDict; changed: boolean } {
  const from = storedVersion(stored);
  const pending = stepsOf(scope).filter((step) => step.version > from);
  if (pending.length === 0) return { dict: stored, changed: false };
  let dict = stored;
  for (const step of pending) dict = step.apply(dict);
  return { dict: { ...dict, [SCOPE_VERSION_KEY]: latestScopeVersion(scope) }, changed: true };
}

/** A dict about to be saved, at its scope's latest version. A scope with no step carries no mark. */
export function stampScopeVersion(scope: SettingScope, dict: ScopeDict): ScopeDict {
  const latest = latestScopeVersion(scope);
  return latest === 0 ? dict : { ...dict, [SCOPE_VERSION_KEY]: latest };
}
