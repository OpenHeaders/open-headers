/**
 * Host-neutral "should this workflow hold a refresh timer?" gate.
 *
 * Shared by both refresh schedulers (the extension's alarm-driven one
 * and the desktop's `setTimeout` one) and the definitional-freshness
 * detectors, which consult it before firing an immediate refresh. Pure
 * read over the active-workspace stores + the core effectiveness rules.
 */

import { callStepsOf, isWorkflowEffective, isWorkflowSchedulePaused } from '@openheaders/core/live';
import type { LiveWorkflow } from '@openheaders/core/types';
import { getRequest, isRequestStoreHydrated } from '../entity/request-store';

/**
 * A workflow is schedulable when it's effective, no person paused its
 * schedule, and every step's backing request still exists. When it runs
 * is the workflow's own setting (the workflow runs plan, Decisions log,
 * S86): what reads its captures is not asked, and neither are the kinds
 * of its steps — a host whose schedule cannot run a workflow whole says
 * so at its own scheduler. The pause is asked here and never in
 * `isWorkflowEffective`: a paused workflow's last value keeps feeding
 * rules. Returns `true` even for `manual` refresh policies —
 * `computeNextFireAt` declines the fire in that case, but the scheduler
 * still wants the entry so a stale timer gets cleared.
 *
 * The request-existence check is skipped until the request store has
 * hydrated (cold-wake window) so a transient empty store never strips
 * a live timer.
 */
export function canScheduleWorkflow(workflow: LiveWorkflow): boolean {
  if (!isWorkflowEffective(workflow)) return false;
  if (isWorkflowSchedulePaused(workflow)) return false;
  if (isRequestStoreHydrated()) {
    for (const step of callStepsOf(workflow)) {
      if (step.requestUid.length > 0 && !getRequest(step.requestUid)) return false;
    }
  }
  return true;
}
