/**
 * The workspace list's cases (the Permissions plan, section 5). The
 * list sits above every workspace, so each write is judged on the
 * workspace its slot names, never on the list itself.
 */

import { resolveWorkspaceVisibility } from '../../../schemas/workspace';
import type { MutationBody } from '../../../sync/envelope/types';
import {
  EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  EXTENSION_WORKSPACES_SET_PATH,
} from '../../../sync/mutators/extension-workspace/types';
import { asking, OPERATOR_ALONE, type PriorOfWrite, type WriteJudgement } from './judgement';
import { isSetWrite } from './set-write';

function visibilityOf(slot: unknown): string | undefined {
  if (slot === null || typeof slot !== 'object' || !('visibility' in slot)) return undefined;
  return typeof slot.visibility === 'string' ? slot.visibility : undefined;
}

export function judgeWorkspaceListWrite(body: MutationBody, prior: PriorOfWrite): WriteJudgement {
  if (!isSetWrite(body) || body.path !== EXTENSION_WORKSPACES_SET_PATH) return OPERATOR_ALONE;
  const workspaceId = body.itemId;
  if (body.kind === 'removeFromSet') return asking(workspaceId, 'workspace:delete');
  if (body.kind === 'moveBefore') return asking(workspaceId, 'workspace:update');

  const held = prior.setMember({
    workspaceId: EXTENSION_WORKSPACE_GLOBAL_SCOPE,
    type: body.type,
    id: body.id,
    path: body.path,
    itemId: workspaceId,
  });
  if (held === undefined) return asking(workspaceId, 'workspace:create');
  // Both sides are narrowed, so a value this build does not know is a flip only when its meaning changes.
  const flips = resolveWorkspaceVisibility(visibilityOf(body.item)) !== resolveWorkspaceVisibility(visibilityOf(held));
  return flips
    ? asking(workspaceId, 'workspace:update', 'workspace:visibility')
    : asking(workspaceId, 'workspace:update');
}
