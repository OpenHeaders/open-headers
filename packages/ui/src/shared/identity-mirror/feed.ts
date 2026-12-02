/**
 * A page's copy of the identity mirror, kept by one feed.
 *
 * The registry's mirror is one a realm, and a page's realm fills its own
 * from host storage. One feed does that for every reader on the page: the
 * first reader starts it and the last one ends it. It refreshes at its
 * start and whenever a persisted identity slot changes —
 * `OH.syntheticIdentity` (a rename, a promotion) or `OH.joinedOrgs` (a
 * join adding an Org; a removed back end prunes its rows there too).
 * Where the page keeps a realm of its own it also lays that realm's two
 * wires (`own-realm`), ahead of the first fill.
 *
 * A reader follows the mirror itself, so it also sees a replace made by
 * a host that shares the page's realm.
 */

import { refreshIdentitySnapshotFromHostStorage, subscribeIdentitySnapshot } from '@openheaders/core/identity';
import { getHostStorage, OH } from '@openheaders/core/storage';
import { followOwnIdentityRealm } from './own-realm';

let readers = 0;
let stopFeed: (() => void) | null = null;

/** Fill the page's mirror from host storage. A storage not wired yet leaves the mirror as it stands. */
export function refreshPageIdentityMirror(): void {
  refreshIdentitySnapshotFromHostStorage().catch(() => undefined);
}

function startFeed(): () => void {
  const stopOwnRealm = followOwnIdentityRealm(refreshPageIdentityMirror);
  refreshPageIdentityMirror();
  const storage = getHostStorage();
  const stops = [
    stopOwnRealm,
    storage?.subscribe(OH.syntheticIdentity, refreshPageIdentityMirror),
    storage?.subscribe(OH.joinedOrgs, refreshPageIdentityMirror),
  ];
  return () => {
    for (const stop of stops) stop?.();
  };
}

/**
 * Follow the page's mirror: `onReplaced` runs at every replace, whether
 * or not the snapshot reads differently. The returned function stops
 * following.
 */
export function subscribePageIdentityMirror(onReplaced: () => void): () => void {
  const unfollow = subscribeIdentitySnapshot(onReplaced);
  readers += 1;
  if (readers === 1) stopFeed = startFeed();
  let following = true;
  return () => {
    if (!following) return;
    following = false;
    unfollow();
    readers -= 1;
    if (readers > 0) return;
    stopFeed?.();
    stopFeed = null;
  };
}
