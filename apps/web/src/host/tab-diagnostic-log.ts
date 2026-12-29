/**
 * The tab's diagnostic log — the last 500 events of this tab's own
 * engine, the same entries the extension's worker and a Node host keep.
 *
 * Kept in the tab's memory for the page's life: every tab of an address
 * runs an engine of its own over one shared storage, so a stored log
 * would be each tab writing over the others'. A reload starts it empty.
 * The engine's log hook and the lock observer record here; the Data
 * page's Log row and the diagnostic bundle read it through the two
 * channels. Nothing of it goes up the wire.
 */

import type { LogEntry } from '@openheaders/core/types';
import { LogRing } from '@openheaders/oracle-host-browser/observability/log-ring';
import { getBuildInfo } from '@openheaders/ui/shared/build-info';
import { broadcastLocal } from './web-broadcast';

const ring = new LogRing();

/** Append one entry, stamped with the time and this build's version. */
export function recordTabLog(entry: Omit<LogEntry, 'timestamp'>): void {
  ring.record({
    ...entry,
    timestamp: Date.now(),
    context: { ...entry.context, extensionVersion: entry.context.extensionVersion ?? getBuildInfo().version },
  });
  broadcastLocal('observabilityLogUpdated', { size: ring.size() });
}

const DIAGNOSTIC_LOG_CHANNELS = ['getObservabilityLog', 'clearObservabilityLog'] as const;

export function isDiagnosticLogChannel(type: unknown): type is (typeof DIAGNOSTIC_LOG_CHANNELS)[number] {
  return typeof type === 'string' && (DIAGNOSTIC_LOG_CHANNELS as readonly string[]).includes(type);
}

export function dispatchDiagnosticLogRpc(type: (typeof DIAGNOSTIC_LOG_CHANNELS)[number]): unknown {
  if (type === 'getObservabilityLog') {
    return { entries: ring.snapshot() };
  }
  ring.clear();
  broadcastLocal('observabilityLogUpdated', { size: 0 });
  return { success: true };
}
