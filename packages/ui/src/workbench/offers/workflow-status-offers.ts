/**
 * What the Workflow Status window offers the person looking at it — one
 * answer a control of a row, and the empty window's road to a new
 * workflow, worked out once from the acts they hold on the shown
 * workspace.
 *
 * A row's Reset is not here: it clears this device's own count of a
 * workflow's failures, which no role is asked for.
 *
 * Each answer is one press of the table: nothing here names an act.
 */

import type { HeldActs } from '@openheaders/ui/shared/permissions/held-acts';
import { type Press, pressOffered } from '@openheaders/ui/shared/permissions/press-acts';

export interface WorkflowStatusOffers {
  /** A row's Run now. */
  readonly run: boolean;
  /** A row's Stop of a run that goes. */
  readonly stop: boolean;
  /** A row's Pause and Resume, which are its workflow's schedule's. */
  readonly pauseSchedule: boolean;
  /** Create workflow, where the window lists none. */
  readonly createWorkflow: boolean;
}

export function workflowStatusOffersOf(held: HeldActs): WorkflowStatusOffers {
  const offered = (press: Press): boolean => pressOffered(held, press);
  return {
    run: offered('workflow.run'),
    stop: offered('workflow.stop'),
    pauseSchedule: offered('workflow.pause-schedule'),
    createWorkflow: offered('workflow.create'),
  };
}
