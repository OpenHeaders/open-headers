/**
 * Storage quota data plane — ONE plane, TWO transports, same arbitration
 * shape as the Cache Storage reads (`caches.ts`): the CDP tier
 * (`Storage.getUsageAndQuota`, probe-verified) answers with the per-type
 * usage breakdown when the tab is attached; any failure degrades to an
 * injected `navigator.storage.estimate()`, which reports totals only.
 * The origin is derived SW-side through `frame-origin.ts` — never
 * trusted from the panel. The CDP tier names an origin's OWN store, so a
 * store embedded by another site is always read in its frame.
 *
 * Quota simulation (`Storage.overrideQuotaForOrigin`) is CDP-tier-only
 * and binds an origin's own store alone — the page-side API has no such
 * control and nothing names an embedded store, so a detached tab and an
 * embedded store both read a failed override, never a silent no-op.
 *
 * A call names the store it is for (`origin`): a frame whose origin of
 * the moment is no longer the store's is not read by the CDP tier and
 * gets no simulation.
 */

import type { StorageQuotaBreakdownWire, StorageQuotaWire } from '@openheaders/core/bridge';
import type { CdpSend } from './cdp-plane-caches';
import { getAttachedStorageCdpSend } from './cdp-tier';
import { storeSecurityOrigin } from './frame-origin';
import { storeOriginArg } from './standard-plane';
import { getStorageQuotaInjected } from './standard-plane-quota';

interface RawUsageBreakdownRow {
  storageType?: string;
  usage?: number;
}

async function getQuotaViaCdp(send: CdpSend, origin: string): Promise<StorageQuotaWire | null> {
  try {
    const res = (await send('Storage.getUsageAndQuota', { origin })) as
      | { usage?: number; quota?: number; usageBreakdown?: RawUsageBreakdownRow[]; overrideActive?: boolean }
      | undefined;
    if (typeof res?.usage !== 'number' || typeof res.quota !== 'number') return null;
    const breakdown: StorageQuotaBreakdownWire[] = (res.usageBreakdown ?? []).flatMap((row) =>
      typeof row.storageType === 'string' && typeof row.usage === 'number'
        ? [{ storageType: row.storageType, usage: row.usage }]
        : [],
    );
    return {
      usage: res.usage,
      quota: res.quota,
      ...(breakdown.length > 0 ? { breakdown } : {}),
      ...(res.overrideActive === true ? { overrideActive: true } : {}),
    };
  } catch {
    return null;
  }
}

export async function setQuotaOverride(
  tabId: number,
  frameId: number,
  quotaBytes?: number,
  origin?: string,
): Promise<{ ok: boolean }> {
  if (quotaBytes !== undefined && !(Number.isFinite(quotaBytes) && quotaBytes >= 0)) return { ok: false };
  const send = getAttachedStorageCdpSend(tabId);
  if (!send) return { ok: false };
  const frameOrigin = await storeSecurityOrigin(tabId, frameId, storeOriginArg(origin));
  if (frameOrigin === null) return { ok: false };
  try {
    await send(
      'Storage.overrideQuotaForOrigin',
      quotaBytes === undefined ? { origin: frameOrigin } : { origin: frameOrigin, quotaSize: quotaBytes },
    );
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export async function getStorageQuota(
  tabId: number,
  frameId: number,
  origin?: string,
): Promise<{ quota: StorageQuotaWire | null }> {
  const storeOrigin = storeOriginArg(origin);
  const send = getAttachedStorageCdpSend(tabId);
  if (send) {
    const frameOrigin = await storeSecurityOrigin(tabId, frameId, storeOrigin);
    if (frameOrigin !== null) {
      const viaCdp = await getQuotaViaCdp(send, frameOrigin);
      if (viaCdp !== null) return { quota: viaCdp };
    }
  }
  return getStorageQuotaInjected(tabId, frameId, storeOrigin);
}
