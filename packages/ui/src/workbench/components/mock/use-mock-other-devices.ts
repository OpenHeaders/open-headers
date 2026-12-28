/**
 * Whether THIS device starts a mock for the devices on its network too
 * (the mocks plan — ruling 6), as the mock's Settings tab turns it and a
 * Start reads it. It is kept in the `mockOtherDevices` slot of the
 * mock's workspace at once: no edit of the mock, nothing for Save to
 * write, and nothing another device is told.
 */

import { hostLogger as logger } from '@openheaders/core/logger';
import { getHostStorage, wsKeys } from '@openheaders/core/storage';
import { type MockOtherDevicesRecord, readMockOtherDevices, withMockOtherDevices } from '@openheaders/core/utils';
import { useCallback, useEffect, useMemo, useState } from 'react';

const SCOPE = 'useMockOtherDevices';

export interface MockOtherDevices {
  /** Whether a Start from this device asks the place to answer the network too. */
  on: boolean;
  turn: (on: boolean) => void;
}

/**
 * One mock's entry of the slot, live: read once, then followed through
 * the host-storage subscription, so the mock's tab and a request that
 * lands on it read one value. `workspaceId` null reads as off and takes
 * no write.
 */
export function useMockOtherDevices(workspaceId: string | null, mockUid: string): MockOtherDevices {
  const [record, setRecord] = useState<MockOtherDevicesRecord | undefined>(undefined);

  useEffect(() => {
    setRecord(undefined);
    const storage = getHostStorage();
    if (!storage || workspaceId === null) return;
    const key = wsKeys(workspaceId).mockOtherDevices;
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

  const turn = useCallback(
    (on: boolean) => {
      const storage = getHostStorage();
      if (!storage || workspaceId === null) return;
      const key = wsKeys(workspaceId).mockOtherDevices;
      // Held against the stored record, not this mirror: two mocks' tabs must not drop each other's entry.
      void storage
        .get(key)
        .catch(() => undefined)
        .then((current) => {
          if (readMockOtherDevices(current, mockUid) === on) return;
          const next = withMockOtherDevices(current, mockUid, on);
          setRecord(next);
          return storage.set(key, next);
        })
        .catch((err: Error) => {
          logger.warn(SCOPE, `write failed: ${err.message}`);
        });
    },
    [workspaceId, mockUid],
  );

  const on = readMockOtherDevices(record, mockUid);
  return useMemo(() => ({ on, turn }), [on, turn]);
}
