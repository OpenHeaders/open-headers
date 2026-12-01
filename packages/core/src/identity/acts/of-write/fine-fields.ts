/**
 * The fine fields — the fields of a thing whose write is a finer act
 * than its update (the Permissions plan, section 5). One law: a thing's
 * on/off switch and its pause are its `pause`.
 */

import type { LiveVariableScalarPath } from '../../../sync/mutators/live-variable/scalar';
import { LIVE_VARIABLE_ENTITY_TYPE } from '../../../sync/mutators/live-variable/types';
import type { LiveWorkflowScalarPath } from '../../../sync/mutators/live-workflow/scalar';
import { LIVE_WORKFLOW_ENTITY_TYPE } from '../../../sync/mutators/live-workflow/types';
import { RULE_ENTITY_TYPE } from '../../../sync/mutators/rule/types';
import type { WorkspaceAct } from '../names';

const A_WORKFLOWS_SWITCHES: readonly LiveWorkflowScalarPath[] = ['enabled', 'schedulePausedAt'];
const A_LIVE_VARIABLES_SWITCHES: readonly LiveVariableScalarPath[] = ['enabled'];

function switches(paths: readonly string[], act: WorkspaceAct): ReadonlyMap<string, WorkspaceAct> {
  return new Map(paths.map((path) => [path, act]));
}

const FINE_ACT_BY_FIELD: ReadonlyMap<string, ReadonlyMap<string, WorkspaceAct>> = new Map([
  [RULE_ENTITY_TYPE, switches(['enabled'], 'rule:pause')],
  [LIVE_WORKFLOW_ENTITY_TYPE, switches(A_WORKFLOWS_SWITCHES, 'workflow:pause')],
  [LIVE_VARIABLE_ENTITY_TYPE, switches(A_LIVE_VARIABLES_SWITCHES, 'workflow:pause')],
]);

/** The finer act a write to this field of this kind asks; `undefined` for a field its thing's update covers. */
export function fineActOfField(kind: string, path: string): WorkspaceAct | undefined {
  return FINE_ACT_BY_FIELD.get(kind)?.get(path);
}
