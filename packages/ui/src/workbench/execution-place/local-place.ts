/**
 * An execution place as a HOST-LOCAL value, one per request, mock or
 * workflow (the Execution Place plan, the user's rule: a place names
 * this device's topology, so it never syncs). It lives in the
 * `executionPlaces` slot of the editing scope's workspace
 * (`useRequestExecutionPlaces`) and is no part of the entity or of an
 * editor's draft: a pick — on the place button or on a request's Runs
 * on row — is kept in the slot at once (`useOwnExecutionPlace` for a
 * request's two doors), so it never makes an editor dirty and Save has
 * nothing of it to write.
 */

import { hostLogger as logger } from '@openheaders/core/logger';
import { getHostStorage, wsKeys } from '@openheaders/core/storage';
import type { ExecutionPlaceRole } from '@openheaders/core/types';
import { type ExecutionPlacesRecord, readExecutionPlace, withExecutionPlace } from '@openheaders/core/utils';
import { useCallback, useEffect, useMemo, useState } from 'react';

const SCOPE = 'useRequestExecutionPlaces';

export interface RequestExecutionPlaces {
  /** The saved place of a request on this device; undefined = Automatic. */
  placeOf: (requestUid: string) => ExecutionPlaceRole | undefined;
  /** Save a request's place on this device — undefined clears it to Automatic. */
  setPlace: (requestUid: string, role: ExecutionPlaceRole | undefined) => Promise<void>;
}

/**
 * The editing scope's `executionPlaces` slot, live: read once, then
 * followed through the host-storage subscription so a save in another
 * tab re-primes this one. `workspaceId` null (no scope yet) reads as
 * empty and refuses writes.
 */
export function useRequestExecutionPlaces(workspaceId: string | null): RequestExecutionPlaces {
  const [record, setRecord] = useState<ExecutionPlacesRecord | undefined>(undefined);

  useEffect(() => {
    setRecord(undefined);
    const storage = getHostStorage();
    if (!storage || workspaceId === null) return;
    const key = wsKeys(workspaceId).executionPlaces;
    let cancelled = false;
    storage
      .get(key)
      .then((value) => {
        if (!cancelled) setRecord(value);
      })
      .catch((err: Error) => {
        logger.warn(SCOPE, `read failed: ${err.message}`);
      });
    const unsubscribe = storage.subscribe(key, (next) => setRecord(next));
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [workspaceId]);

  const placeOf = useCallback((requestUid: string) => readExecutionPlace(record, requestUid), [record]);

  const setPlace = useCallback(
    async (requestUid: string, role: ExecutionPlaceRole | undefined) => {
      const storage = getHostStorage();
      if (!storage || workspaceId === null) return;
      const key = wsKeys(workspaceId).executionPlaces;
      // Read-then-write against the persisted record, not the mirror —
      // two editors saving different requests must not drop each other.
      const current = await storage.get(key).catch(() => undefined);
      if (readExecutionPlace(current, requestUid) === role) return;
      const next = withExecutionPlace(current, requestUid, role);
      setRecord(next);
      await storage.set(key, next).catch((err: Error) => {
        logger.warn(SCOPE, `write failed: ${err.message}`);
      });
    },
    [workspaceId],
  );

  return useMemo(() => ({ placeOf, setPlace }), [placeOf, setPlace]);
}

export interface OwnExecutionPlace {
  /** The request's own place on this device; undefined = Automatic. */
  own: ExecutionPlaceRole | undefined;
  /** Keep a pick; undefined clears it back to Automatic. */
  pick: (role: ExecutionPlaceRole | undefined) => void;
}

/**
 * One request's own place on this device, as its editor's two doors —
 * the place button and the Settings tab's Runs on row — read and write
 * it: kept in the slot at once under the request's uid, so it is no
 * edit of the request and Save has nothing of it to write. A request
 * never saved has no uid to key it: its pick stays with the editor,
 * which hands it to the first Save.
 */
export function useOwnExecutionPlace(workspaceId: string | null, requestUid: string | null): OwnExecutionPlace {
  const { placeOf, setPlace } = useRequestExecutionPlaces(workspaceId);
  const [unkeyed, setUnkeyed] = useState<ExecutionPlaceRole | undefined>(undefined);
  const own = requestUid === null ? unkeyed : placeOf(requestUid);
  const pick = useCallback(
    (role: ExecutionPlaceRole | undefined) => {
      if (requestUid === null) setUnkeyed(role);
      else void setPlace(requestUid, role);
    },
    [requestUid, setPlace],
  );
  return useMemo(() => ({ own, pick }), [own, pick]);
}
