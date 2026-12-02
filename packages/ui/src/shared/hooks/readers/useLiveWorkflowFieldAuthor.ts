/**
 * useLiveWorkflowFieldAuthor — the user id behind one field of a
 * workflow, in the workspace a surface shows.
 *
 * Reads the per-workspace live-workflow sync mirror directly (the
 * `useTrustedRoots` shape — no context provider stack). Undefined where
 * the field names nobody, the workflow is not known or not asked, or no
 * workspace is shown.
 */

import { type LiveWorkflowScalarPath, rowFieldAuthor } from '@openheaders/core/sync';
import { useCallback, useSyncExternalStore } from 'react';
import { getLiveWorkflowSyncMirrorForWorkspace } from '../../../context/mirrors/live-workflow-sync-mirror';

const NOT_SUBSCRIBED = () => {};

export function useLiveWorkflowFieldAuthor(
  workspaceId: string | null | undefined,
  workflowUid: string | undefined,
  path: LiveWorkflowScalarPath,
): string | undefined {
  const mirror = workspaceId && workflowUid !== undefined ? getLiveWorkflowSyncMirrorForWorkspace(workspaceId) : null;
  const subscribe = useCallback(
    (onChange: () => void) =>
      mirror && workflowUid !== undefined ? mirror.subscribeLiveWorkflowMirror(workflowUid, onChange) : NOT_SUBSCRIBED,
    [mirror, workflowUid],
  );
  return useSyncExternalStore(subscribe, () =>
    mirror && workflowUid !== undefined
      ? rowFieldAuthor(mirror.getLiveWorkflowMirror(workflowUid)?.authors, path)
      : undefined,
  );
}
