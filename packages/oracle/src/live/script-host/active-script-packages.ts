/**
 * The active workspace's script packages, as `oh.require` resolves
 * them — the same workspace posture as the host RPCs (variables,
 * vault). Read off the in-memory sync cache at the moment a script is
 * started; an unhydrated or missing service yields no packages rather
 * than holding the run up.
 */

import type { ScriptPackageModule } from '@openheaders/core/scripts';
import type { ScriptPackageCache } from '../../sync/caches/script-package-cache';
import { SCRIPT_PACKAGE_REGISTRATION } from '../../sync/entity-registry';
import { getActiveCacheForRegistration } from '../../sync/service';

export function listActiveScriptPackages(): ScriptPackageModule[] {
  const cache = getActiveCacheForRegistration<ScriptPackageCache>(SCRIPT_PACKAGE_REGISTRATION);
  if (!cache) return [];
  return cache.getScriptPackages().map((p) => ({ name: p.name, source: p.source }));
}
