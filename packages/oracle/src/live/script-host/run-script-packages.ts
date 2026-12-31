/**
 * A run's script packages, as `oh.require` resolves them — the Package
 * Library of the workspace the run stands in, the same workspace its
 * host RPCs are held to (`./host-rpc`). A run dispatched without a
 * ground reads this host's active workspace. Read off the in-memory
 * sync cache at the moment a script is started; an unhydrated or
 * missing service yields no packages rather than holding the run up.
 */

import type { ScriptPackageModule } from '@openheaders/core/scripts';
import type { ScriptPackageCache } from '../../sync/caches/script-package-cache';
import { SCRIPT_PACKAGE_REGISTRATION } from '../../sync/entity-registry';
import { getActiveCacheForRegistration, getCacheForWorkspace } from '../../sync/service';

export function listRunScriptPackages(workspaceId: string | null): ScriptPackageModule[] {
  const cache =
    workspaceId === null
      ? getActiveCacheForRegistration<ScriptPackageCache>(SCRIPT_PACKAGE_REGISTRATION)
      : getCacheForWorkspace<ScriptPackageCache>(SCRIPT_PACKAGE_REGISTRATION, workspaceId);
  if (!cache) return [];
  return cache.getScriptPackages().map((p) => ({ name: p.name, source: p.source }));
}
