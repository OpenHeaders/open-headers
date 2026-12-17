/**
 * How many lines each Paired devices list holds, for the nav's rows.
 * While one of those lists is the page in front, the page says what its
 * own reads found; over any other page the nav reads the ledger once, as
 * that page comes to the front. So the two never disagree, and only an
 * open list polls. Null until either has answered.
 */

import { hostBridge } from '@openheaders/core/bridge';
import { useEffect, useSyncExternalStore } from 'react';
import type { TokenRow } from '../../../settings/components/backend-tokens/use-token-ledger';
import type { AdministrationSection, PairedDevicesSection } from '../../../types';
import { isPairedDevicesSection } from '../sections';
import { entriesOf } from './device-entry';
import { countEntries } from './devices-view';

export type LedgerCounts = Readonly<Record<PairedDevicesSection, number>>;

let held: LedgerCounts | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** What a read of the ledger found. Which list a line stands in asks neither its user nor its peer. */
export function publishLedger(tokens: readonly TokenRow[]): void {
  const counts = countEntries(entriesOf(tokens, new Set(), new Map(), Date.now()));
  if (
    held !== null &&
    held.devices === counts.devices &&
    held.sessions === counts.sessions &&
    held.ended === counts.ended
  ) {
    return;
  }
  held = counts;
  for (const listener of listeners) listener();
}

/** The counts, as the page in front says them or as read beside it. A refused read leaves what was known. */
export function useLedgerCounts(activeSection: AdministrationSection | null): LedgerCounts | null {
  useEffect(() => {
    if (activeSection !== null && isPairedDevicesSection(activeSection)) return;
    let cancelled = false;
    hostBridge
      .call('oh.daemon.tokens.list')
      .then((resp) => {
        if (!cancelled) publishLedger(resp.tokens);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [activeSection]);
  return useSyncExternalStore(subscribe, () => held);
}

export function __resetLedgerCountsForTests(): void {
  held = null;
}
