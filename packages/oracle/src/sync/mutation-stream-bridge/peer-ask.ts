/**
 * What a hub asks of a peer for one write (the Permissions plan, section
 * 8, slice 10): the mapping from a write to its act, with the answer a
 * hub adds where the table does not judge a write by acts.
 *
 * A batch is applied by one engine, picked by the kind of its writes.
 * It reaches the gate only once every write names the scope its kind
 * lives in (`./apply`), and the apply rejects a batch that names two —
 * so each write is judged as a write to the batch's scope.
 */

import { type ActAsked, actsOfWrite, type PriorOfWrite, type WorkspaceAct } from '@openheaders/core/identity';
import { EXTENSION_WORKSPACE_GLOBAL_SCOPE, type MutationBody } from '@openheaders/core/sync';

import type { InboundAsk } from './refusal';

export type ListWriteAsk =
  | { readonly of: 'acts'; readonly asked: readonly ActAsked[] }
  /** Names nothing a role is held on: the host's own operator alone. */
  | { readonly of: 'the-operator' };

const THE_OPERATOR: ListWriteAsk = { of: 'the-operator' };

/** A write to the workspace list: judged on the workspace its slot names, the operator's alone where it names none. */
export function whatAListWriteAsks(body: MutationBody, prior: PriorOfWrite): ListWriteAsk {
  const judgement = actsOfWrite({ workspaceId: EXTENSION_WORKSPACE_GLOBAL_SCOPE, body }, prior);
  return judgement.judged === 'by-acts' ? { of: 'acts', asked: judgement.asked } : THE_OPERATOR;
}

/**
 * What a peer is asked for a write to a workspace that the table does not
 * judge by acts — the vault, state of a person's own machine. On that
 * person's host it asks nothing; sent to a hub it changes what the hub
 * holds for the workspace, so it asks what any write to it asks. A hub
 * hands the vault back by the same act (`../vault-holder`).
 */
export const A_WRITE_TO_THE_WORKSPACE: WorkspaceAct = 'workspace:update';

/** A write to a workspace: every act it asks, each judged on that workspace. */
export function whatAWorkspaceWriteAsks(
  workspaceId: string,
  body: MutationBody,
  prior: PriorOfWrite,
): readonly ActAsked[] {
  const judgement = actsOfWrite({ workspaceId, body }, prior);
  return judgement.judged === 'by-acts' ? judgement.asked : [{ act: A_WRITE_TO_THE_WORKSPACE, workspaceId }];
}

export const ASKED_OF_THE_OPERATOR: InboundAsk = { capability: 'daemon.operator' };

function capabilityOf(act: ActAsked['act']): InboundAsk['capability'] {
  if (act === 'workspace:create') return 'workspace.create';
  if (act === 'workspace:visibility') return 'daemon.workspace-visibility';
  return 'workspace.write';
}

/** How one ask of a write to the workspace list is audited and, when not held, refused: a row an act, named. */
export function listAskOf({ act, workspaceId }: ActAsked): InboundAsk {
  return { capability: capabilityOf(act), act, workspaceId };
}

/**
 * How a workspace's batch is audited and refused: one decision, under the
 * write's capability. A yes stands for every act the batch asked and names
 * none; a no names the act not held.
 */
export function workspaceBatchAskOf(workspaceId: string, notHeld?: ActAsked): InboundAsk {
  return { capability: 'workspace.write', ...(notHeld ? { act: notHeld.act } : {}), workspaceId };
}
