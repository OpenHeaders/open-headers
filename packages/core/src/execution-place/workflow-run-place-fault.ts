/**
 * What a run is told when its workflow's place is not ready — the one
 * sentence every host that reads a workflow's place refuses the run by,
 * before its first step. The place asked for is named, never replaced.
 */

import type { WorkflowRunPlace } from './execution-place-facts';

export function workflowRunPlaceFault(place: Pick<WorkflowRunPlace, 'state' | 'reason'>): string | null {
  if (place.state === 'ready') return null;
  const { reason } = place;
  if (reason.kind === 'server-off') {
    return "This workflow is set to run on the workspace's server, which this device's settings keep requests off.";
  }
  if (reason.kind === 'preference-unavailable' && reason.preferred === 'workspace-server') {
    return "This workflow is set to run on the workspace's server, and none is connected.";
  }
  if (reason.kind === 'preference-unavailable' && reason.preferred === 'desktop-app') {
    return 'This workflow is set to run on the desktop app, and it is not connected.';
  }
  return 'This workflow holds a step that no place connected to this device can run.';
}
