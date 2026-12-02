/**
 * Who paused a workflow's schedule, by name (the workflow runs plan,
 * Decisions log, S58, S62 and S84): the person the winning write of the
 * pause names, read as the workspace's people record names them.
 *
 * Undefined — the paused line then says when and no name — where the
 * pause names nobody: a workspace no server speaks for, the device the
 * pause was pressed on (its own write names nobody until the server
 * tells a device who it is), or a person the record holds no row for.
 */

import { useLiveWorkflowFieldAuthor } from '@openheaders/ui/shared/hooks/readers/useLiveWorkflowFieldAuthor';
import { usePersonName } from '@openheaders/ui/shared/hooks/readers/usePersonName';

export function useSchedulePausedBy(
  workspaceId: string | null | undefined,
  workflowUid: string | undefined,
): string | undefined {
  const author = useLiveWorkflowFieldAuthor(workspaceId, workflowUid, 'schedulePausedAt');
  return usePersonName(workspaceId, author);
}
