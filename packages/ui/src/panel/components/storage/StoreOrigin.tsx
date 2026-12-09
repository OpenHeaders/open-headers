/**
 * Which store a row came from — its origin, marked when the browser
 * keeps that store apart from the origin's own. Shown by every joined
 * list of the Storage tool window once more than one store is listed.
 */

import type { Translate } from '@openheaders/ui/context/LocaleContext';
import type { StorageStore } from '../../data/storage/storage-stores';

/** The mark's copy, resolved once per locale by the list that renders
 *  the rows (per-row law: a row never calls `t()`). */
export interface StoreOriginLabels {
  partitioned: string;
  partitionedTitle: (site: string) => string;
}

export function buildStoreOriginLabels(t: Translate): StoreOriginLabels {
  return {
    partitioned: t('panel.storage.partitionedChip'),
    partitionedTitle: (site: string) => t('panel.storage.partitionedTitle', { site }),
  };
}

/** The mark itself — for a surface that says a store without a
 *  `StorageStore` in hand (a search result's group). */
export function PartitionMark({ site, labels }: { site: string; labels: StoreOriginLabels }) {
  return (
    <span className="dt-storage-partition-chip" title={labels.partitionedTitle(site)}>
      {labels.partitioned}
    </span>
  );
}

interface StoreOriginProps {
  store: StorageStore;
  labels: StoreOriginLabels;
  /** The cell's role inside a grid row; a plain list passes none. */
  role?: 'gridcell';
}

export function StoreOrigin({ store, labels, role }: StoreOriginProps) {
  return (
    <span className="dt-storage-origin" role={role} title={store.label}>
      <span className="dt-storage-origin-name">{store.label}</span>
      {store.partitioned && <PartitionMark site={store.scope.partition?.topLevelSite ?? ''} labels={labels} />}
    </span>
  );
}
