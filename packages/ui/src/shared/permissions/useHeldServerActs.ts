/**
 * useHeldServerActs — the acts of a server the person holds on every
 * place a workspace can live, read off the page's identity mirror and
 * kept current with it. What a surface asks before it offers a thing a
 * server alone grants: a new workspace on it.
 *
 * The reader follows the answers' key and hands back the same object
 * until an answer changes, as `useHeldActs` does.
 */

import { getIdentitySnapshot } from '@openheaders/core/identity';
import { subscribePageIdentityMirror } from '@openheaders/ui/shared/identity-mirror/feed';
import { pageKeepsOwnIdentityRealm } from '@openheaders/ui/shared/identity-mirror/own-realm';
import { useMemo, useSyncExternalStore } from 'react';
import { type HeldServerActs, heldServerActsKey, heldServerActsOfKey } from './held-server-acts';

function readKey(): string {
  return heldServerActsKey({ snapshot: getIdentitySnapshot(), ownRealm: pageKeepsOwnIdentityRealm() });
}

export function useHeldServerActs(): HeldServerActs {
  const key = useSyncExternalStore(subscribePageIdentityMirror, readKey);
  return useMemo(() => heldServerActsOfKey(key), [key]);
}
