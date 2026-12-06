import { useSurface } from '@openheaders/ui/shared/surface';
import { openWorkspace, type WorkspaceIntent } from '@openheaders/ui/shared/workspace-intent';
import { useCallback } from 'react';

/** Send an intent to the workspace as the surface this is drawn on. */
export function useOpenIntent(): (intent: WorkspaceIntent) => void {
  const surface = useSurface();
  return useCallback(
    (intent: WorkspaceIntent) => {
      void openWorkspace(intent, surface.mode);
    },
    [surface.mode],
  );
}
