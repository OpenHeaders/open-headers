/**
 * Non-React settings bootstrap.
 *
 * The settings store is a plain module — it works in every extension
 * context (background service worker, rules renderer, popup renderer).
 * This file is the entry point of a context with no page: it imports
 * the schema barrel, kicks off store init and has the logger follow
 * `data.logLevel`. A page does the same through `SettingsProvider`, so
 * every context converges on the same store.
 */

import '@openheaders/ui/workbench/settings/schema';
import { followLogLevelSetting } from '@openheaders/ui/workbench/settings/logger-level';
import { initSettingsStore } from '@openheaders/ui/workbench/settings/store';

let bootstrapPromise: Promise<void> | null = null;

export function bootstrapSettings(): Promise<void> {
  if (bootstrapPromise) return bootstrapPromise;
  bootstrapPromise = (async () => {
    await initSettingsStore();
    followLogLevelSetting();
  })();
  return bootstrapPromise;
}
