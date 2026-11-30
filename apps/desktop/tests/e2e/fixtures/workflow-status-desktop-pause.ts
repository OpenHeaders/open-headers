/**
 * The write that pauses, or resumes, the schedule of the
 * workflow-status-desktop spec's workflow — run under tsx, prints the
 * mutation batch as JSON to stdout. The spec hands it to the app through
 * the page's own sync door, as a control's press will.
 *
 * Minted by the REAL core mutators, so the batch is the one write of its
 * own a pause is: one set of when, or one removal.
 *
 * OH_E2E_SCHEDULE is `pause` or `resume`; the workspace id rides
 * OH_E2E_WORKSPACE_ID.
 */

import { initialHlc, type MutatorContext, setLiveWorkflowField, unsetLiveWorkflowField } from '@openheaders/core/sync';
import { generateUid } from '@openheaders/core/utils';

const workspaceId = process.env.OH_E2E_WORKSPACE_ID;
if (!workspaceId) throw new Error('OH_E2E_WORKSPACE_ID is required');
const act = process.env.OH_E2E_SCHEDULE;
if (act !== 'pause' && act !== 'resume') throw new Error('OH_E2E_SCHEDULE is pause or resume');

const WORKFLOW_UID = 'e2ewswf1';

const nodeId = `e2e-${generateUid()}`;
const now = Date.now();
const ctx: MutatorContext = { workspaceId, hlc: initialHlc(nodeId, now), surfaceId: 'workbench', deviceId: nodeId };
const target = { workflowUid: WORKFLOW_UID, path: 'schedulePausedAt' } as const;
const { batch } =
  act === 'pause' ? setLiveWorkflowField(ctx, { ...target, value: now }) : unsetLiveWorkflowField(ctx, target);

process.stdout.write(JSON.stringify(batch));
