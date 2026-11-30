/**
 * useMocks — live mock list for a workspace.
 *
 * Subscribes to the per-workspace mock sync mirror directly (same
 * posture as `useSpecs`): the sidebar's MOCKS section and the mock's
 * tab both receive an explicit workspaceId.
 */

import type { Mock } from '@openheaders/core/types';
import { useEffect, useState } from 'react';
import { getMockSyncMirrorForWorkspace } from '../../../context/mirrors/mock-sync-mirror';

export function useMocks(workspaceId: string | null): Mock[] {
  const [mocks, setMocks] = useState<Mock[]>([]);
  useEffect(() => {
    if (!workspaceId) {
      setMocks([]);
      return;
    }
    const mirror = getMockSyncMirrorForWorkspace(workspaceId);
    let alive = true;
    const refresh = () => {
      if (alive) setMocks(mirror.listMocks());
    };
    void mirror.hydrated.then(refresh);
    const unsubscribe = mirror.subscribeAny(refresh);
    return () => {
      alive = false;
      unsubscribe();
    };
  }, [workspaceId]);
  return mocks;
}
