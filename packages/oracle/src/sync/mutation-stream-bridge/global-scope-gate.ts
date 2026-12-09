import { workspaceListed } from '@openheaders/core/arrival-trust';
import { emitAuditEntry, hasAct, hasCapability, type WorkspaceAct } from '@openheaders/core/identity';
import { resolveWorkspaceVisibility } from '@openheaders/core/schemas';
import {
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACES_SET_PATH,
  type MutationBatch,
  type MutationBody,
} from '@openheaders/core/sync';
import { logger } from '@openheaders/core/utils';

import { getWorkspace } from '../../workspace/extension-workspace-store';
import type { InboundMutationActor } from './actor';
import { type InboundAsk, type InboundRefusal, refusalOf } from './refusal';

/** What a peer is asked before a hub removes a workspace's row from the list. */
const REMOVED_BY_A_PEER: WorkspaceAct = 'workspace:delete';

/**
 * The workspace a `__global__`-scope body writes, when one is nameable.
 * The workspace-list singleton's set entries are keyed by workspace id,
 * so a slot replace (rename/recolor) or removal names its subject via
 * `itemId`. Scalar writes on the singleton (the `activeId` pointer) and
 * anything else in the global scope have no per-workspace subject.
 */
function globalScopeWriteSubject(body: MutationBody): string | null {
  if (body.type !== EXTENSION_WORKSPACE_ENTITY_TYPE) return null;
  if (body.kind !== 'addToSet' && body.kind !== 'removeFromSet' && body.kind !== 'moveBefore') return null;
  if (body.path !== EXTENSION_WORKSPACES_SET_PATH) return null;
  return body.itemId;
}

/**
 * True when a workspace-list slot write mints a workspace this host does
 * not yet hold — a CREATE, gated on `workspace.create` (org-scoped, no
 * WRA can exist yet) instead of `workspace.write` on the slotted id.
 */
function isGlobalScopeCreate(body: MutationBody, subject: string): boolean {
  return workspaceListed(body) === subject && getWorkspace(subject) === null;
}

export type GlobalScopeGateResult =
  | { readonly refusal: InboundRefusal }
  | {
      readonly refusal: null;
      /** Workspace ids this batch mints — the post-apply owner-WRA subjects. */
      readonly createdWorkspaceIds: readonly string[];
      /** Workspace ids whose visibility this batch flips — the post-apply hook subjects. */
      readonly visibilityChangedWorkspaceIds: readonly string[];
    };

/** The `visibility` string a workspace-list slot payload carries, if any. */
function slotVisibility(item: unknown): string | undefined {
  if (item === null || typeof item !== 'object') return undefined;
  const value = (item as Record<string, unknown>).visibility;
  return typeof value === 'string' ? value : undefined;
}

/**
 * Peer write gate for the `__global__` scope (Phase 5 slice 2). The
 * scope itself carries no WRA, so a batch-level `workspace.write` check
 * against `'__global__'` would deny every directory user — including an
 * editor renaming a workspace they hold a grant on. Instead each body
 * resolves to its real subject: a slot write minting an unknown
 * workspace gates on `workspace.create` (there is no WRA to judge yet);
 * a slot write on a known workspace gates on `workspace.write` for that
 * id; a row's removal is the workspace's delete and asks that act alone
 * (the Permissions plan, section 2 — an owner's, where every other write
 * of a held row is an editor's); subject-less bodies (the `activeId`
 * pointer, unknown global entities) stay operator-only via
 * `daemon.operator` — deliberately not
 * `daemon.admin`, which became a grantable role in the front-door plan
 * §4.4 / O6 and would have widened this without anyone asking. The
 * batch applies all-or-nothing, so one denied body refuses the batch.
 */
export function gateGlobalScopeBatch(batch: MutationBatch, actor: InboundMutationActor): GlobalScopeGateResult {
  const createdWorkspaceIds: string[] = [];
  const visibilityChangedWorkspaceIds: string[] = [];
  for (const env of batch.mutations) {
    const subject = globalScopeWriteSubject(env.body);
    const isCreate = subject !== null && isGlobalScopeCreate(env.body, subject);
    const isRemoval = env.body.kind === 'removeFromSet';
    const capability = subject ? (isCreate ? 'workspace.create' : 'workspace.write') : 'daemon.operator';
    const decision =
      subject && isRemoval
        ? hasAct(actor.snapshot, REMOVED_BY_A_PEER, { workspaceId: subject })
        : hasCapability(actor.snapshot, capability, subject ? { workspaceId: subject } : {});
    const asked: InboundAsk = {
      capability,
      ...(subject && isRemoval ? { act: REMOVED_BY_A_PEER } : {}),
      ...(subject ? { workspaceId: subject } : {}),
    };
    emitAuditEntry({ actorUserId: actor.userId, ...asked, decision });
    if (!decision.allow) {
      logger.info(
        'MutationStreamBridge',
        `inbound global-scope batch dropped: ${decision.reason ?? 'denied'} (subject=${subject ?? 'operator-only'})`,
      );
      return { refusal: refusalOf(asked, decision) };
    }
    // Visibility flips are OWNER-gated on top of the slot's ordinary
    // `workspace.write` (the access-foundation plan §8 F5, "owner-
    // flipped, audited"): an editor's rename must keep working while an
    // editor's crafted slot write cannot widen who reads the workspace.
    // Both sides narrow through `resolveWorkspaceVisibility`, so an
    // unknown future value neither slips a flip through unjudged nor
    // trips the gate when the resolved meaning is unchanged.
    if (!isCreate && subject && env.body.kind === 'addToSet') {
      const next = resolveWorkspaceVisibility(slotVisibility(env.body.item));
      const prev = resolveWorkspaceVisibility(getWorkspace(subject)?.visibility);
      if (next !== prev) {
        const flip = hasAct(actor.snapshot, 'workspace:visibility', { workspaceId: subject });
        const askedOfTheFlip: InboundAsk = {
          capability: 'daemon.workspace-visibility',
          act: 'workspace:visibility',
          workspaceId: subject,
        };
        emitAuditEntry({ actorUserId: actor.userId, ...askedOfTheFlip, decision: flip });
        if (!flip.allow) {
          logger.info(
            'MutationStreamBridge',
            `inbound global-scope batch dropped: visibility flip requires owner (subject=${subject})`,
          );
          return { refusal: refusalOf(askedOfTheFlip, flip) };
        }
        if (!visibilityChangedWorkspaceIds.includes(subject)) visibilityChangedWorkspaceIds.push(subject);
      }
    }
    if (isCreate && subject && !createdWorkspaceIds.includes(subject)) createdWorkspaceIds.push(subject);
  }
  return { refusal: null, createdWorkspaceIds, visibilityChangedWorkspaceIds };
}
