/**
 * Write-tier MCP tools — Phase 2 of the catalog. Every mutation is
 * minted with the same core batch builders the Workbench write clients
 * use, validated against the canonical valibot schemas (one vocabulary,
 * no MCP-flavored dialect), and routed through `applySyncRequest` — so
 * an agent-driven change is HLC-stamped, persisted, and broadcast live
 * to every open Workbench window and connected extension.
 *
 * `published` semantics (publication-gate contract):
 *   - New rules start `published: false` (draft) unless the agent
 *     explicitly passes `published: true`.
 *   - An update of a published rule carries `published: true` in the
 *     same batch — an MCP call is an ATOMIC gesture like a quick-edit
 *     popover, not a keystroke stream, so the edit takes effect live
 *     instead of silently dropping the rule to draft.
 *   - A toggle writes the switch alone, as a page's switch does, and
 *     leaves `published` as it stands.
 *
 * Entity-managed fields (`uid`, `path`, `schemaVersion`) are minted
 * host-side on create and rejected in update patches.
 */

import {
  isKnownStep,
  isSessionStep,
  isUnknownStep,
  unknownStepMessage,
  validateSessionRequests,
  validateSessionSteps,
  validateStepRequestsExist,
  validateWorkflowShape,
  WORKFLOW_NEEDS_UPDATE_MESSAGE,
} from '@openheaders/core/live';
import {
  EnvironmentSchema,
  LiveVariableSchema,
  LiveWorkflowSchema,
  RequestSchema,
  RuleSchema,
} from '@openheaders/core/schemas';
import {
  type ChildPlacement,
  ENV_VARS_PATH,
  ENVIRONMENT_ENTITY_TYPE,
  FOLDER_ITEMS_PATH,
  FOLDER_TREE_KINDS,
  type FolderParentRef,
  type MutationBody,
  mintBatch,
  REQUEST_ENTITY_TYPE,
  REQUEST_FOLDER_ITEMS_PATH,
  REQUEST_FOLDER_TREE_KINDS,
  type RequestFolderParentRef,
  RULE_ENTITY_TYPE,
  resolveTreeParent,
  WORKSPACE_ROOTS_REQUEST_COLLECTIONS_PATH,
  WORKSPACE_ROOTS_RULE_COLLECTIONS_PATH,
} from '@openheaders/core/sync';
import { buildSetCollectionVarBatch } from '@openheaders/core/sync-builders/mutations/collection-mutations';
import { buildAddEnvironmentBatch } from '@openheaders/core/sync-builders/mutations/env-mutations';
import { buildAddLiveVariableBatch } from '@openheaders/core/sync-builders/mutations/live-variable-mutations';
import {
  buildAddLiveWorkflowBatch,
  buildUpdateLiveWorkflowBatch,
} from '@openheaders/core/sync-builders/mutations/live-workflow-mutations';
import { buildSetRequestCollectionVarBatch } from '@openheaders/core/sync-builders/mutations/request-collection-mutations';
import {
  buildAddBatch as buildAddRequestBatch,
  buildUpdateBatch as buildUpdateRequestBatch,
} from '@openheaders/core/sync-builders/mutations/request-mutations';
import {
  buildAddBatch as buildAddRuleBatch,
  buildDeleteBatch as buildDeleteRuleBatch,
  buildDeleteEntityBatch as buildDeleteRuleEntityBatch,
  buildToggleBatch as buildToggleRuleBatch,
  buildUpdateBatch as buildUpdateRuleBatch,
  type LiveSetEntries,
} from '@openheaders/core/sync-builders/mutations/rule-mutations';
import { buildSetWorkspaceVarBatch } from '@openheaders/core/sync-builders/mutations/workspace-variables-mutations';
import { seedCollection } from '@openheaders/core/sync-builders/projections/collection-projection';
import { seedRequestCollection } from '@openheaders/core/sync-builders/projections/request-collection-projection';
import type {
  Collection,
  Environment,
  LiveVariable,
  LiveWorkflow,
  MqttRequest,
  Request,
  Rule,
  Variable,
} from '@openheaders/core/types';
import { generateUid, parentPathOf, toFolderName } from '@openheaders/core/utils';
import { holdCollections } from '@openheaders/oracle/entity/arrival-trust-store';
import { childPlacement, rootsPlacement } from '@openheaders/oracle/entity/tree-placement';
import type { EntityOracle } from '@openheaders/oracle/sync/oracle';
import {
  getOracleForWorkspace,
  snapshotCollectionPostStates,
  snapshotEnvironmentPostStates,
  snapshotFolderPostStates,
  snapshotLiveVariablePostStates,
  snapshotMqttRequestPostStates,
  snapshotRequestCollectionPostStates,
  snapshotRequestFolderPostStates,
  snapshotRequestPostStates,
  snapshotRulePostStates,
  snapshotWorkspaceVariablesPostStates,
} from '@openheaders/oracle/sync/service';
import { type McpToolCallContext, type McpToolDefinition, McpToolInputError } from '../registry';
import { writes } from '../tool-asks';
import {
  applyMcpMutation,
  findRequest,
  findWorkflow,
  mintMcpContext,
  parseOrThrow,
  requireStringArg,
  requireWorkspace,
  resolveWorkspaceIdArg,
  WORKSPACE_ID_PROPERTY,
} from './common';

// ── Shared helpers ──────────────────────────────────────────────────

function requireObjectArg(args: Record<string, unknown>, name: string): Record<string, unknown> {
  const raw = args[name];
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new McpToolInputError(`'${name}' is required and must be an object`);
  }
  return raw as Record<string, unknown>;
}

function rejectEntityManagedFields(patch: Record<string, unknown>): void {
  for (const field of ['uid', 'path', 'pathSegment', 'schemaVersion'] as const) {
    if (field in patch) {
      throw new McpToolInputError(`'${field}' is entity-managed and cannot appear in an update patch`);
    }
  }
}

function oracleFor(workspaceId: string): EntityOracle {
  const oracle = getOracleForWorkspace(workspaceId);
  if (!oracle) {
    throw new McpToolInputError(`workspace '${workspaceId}' is not loaded on this host`);
  }
  return oracle;
}

/**
 * Adapt the oracle's live-set reader to the `(itemId, orderKey, item)`
 * triplet shape the set-diff synthesizer consumes. Same adapter the
 * SW request-store uses (`entry.key` → `orderKey` rename).
 */
function liveSetEntriesFor(oracle: EntityOracle, entityType: string): LiveSetEntries {
  return (id, setPath) =>
    oracle
      .liveOrderedSetItems(entityType, id, setPath)
      .map((entry) => ({ itemId: entry.itemId, orderKey: entry.key, item: entry.item }));
}

/**
 * Mint row uids on the set-modeled arrays of an inbound rule/request
 * payload. Row uids double as the sync engine's set-member itemIds —
 * agents supply row content, the host supplies identity. Rows that
 * already carry a uid (an agent round-tripping a `*_get` result) keep it.
 */
function withRowUids(record: Record<string, unknown>): Record<string, unknown> {
  const mintRows = (rows: unknown): unknown =>
    Array.isArray(rows)
      ? rows.map((row) =>
          typeof row === 'object' && row !== null && !Array.isArray(row)
            ? { uid: generateUid(), ...(row as Record<string, unknown>) }
            : row,
        )
      : rows;

  const next: Record<string, unknown> = { ...record };
  for (const key of ['conditions', 'headers', 'params']) {
    if (key in next) next[key] = mintRows(next[key]);
  }
  const action = next.action;
  if (typeof action === 'object' && action !== null && !Array.isArray(action)) {
    const actionNext: Record<string, unknown> = { ...(action as Record<string, unknown>) };
    for (const key of ['requestHeaders', 'responseHeaders', 'params']) {
      if (key in actionNext) actionNext[key] = mintRows(actionNext[key]);
    }
    next.action = actionNext;
  }
  return next;
}

// ── Rules ───────────────────────────────────────────────────────────

function findRule(workspaceId: string, uid: string): Rule {
  const match = snapshotRulePostStates(workspaceId).find((ps) => ps.rule.uid === uid);
  if (!match) {
    throw new McpToolInputError(`no rule with uid '${uid}' in workspace '${workspaceId}' — see rules_list`);
  }
  return match.rule;
}

/**
 * Apply a partial Rule patch: published carry for atomic gestures,
 * merged-shape validation against the canonical schema, then the
 * minimum-diff batch through the oracle.
 */
async function applyRulePatch(
  workspaceId: string,
  rule: Rule,
  patch: Record<string, unknown>,
  caller: McpToolCallContext,
): Promise<Rule> {
  const augmented: Record<string, unknown> =
    rule.published === true && !('published' in patch) ? { ...patch, published: true } : patch;
  const merged = parseOrThrow(RuleSchema, { ...rule, ...augmented }, 'rule');
  const oracle = oracleFor(workspaceId);
  const payload = buildUpdateRuleBatch(
    rule.uid,
    rule.type,
    augmented as Partial<Omit<Rule, 'uid' | 'path'>>,
    mintMcpContext(workspaceId, caller),
    liveSetEntriesFor(oracle, RULE_ENTITY_TYPE),
    (uid, path) => (path === 'action' ? findRule(workspaceId, uid).action : undefined),
  );
  await applyMcpMutation(payload, caller);
  return merged;
}

/**
 * The parent a rule lives under, resolved from its path over the
 * workspace's live collections + folders (the shared resolver's uid-tail
 * fallback covers a parent the snapshot hasn't caught up with).
 */
function resolveRuleParent(workspaceId: string, rulePath: string): FolderParentRef | null {
  const parentPath = parentPathOf(rulePath);
  if (parentPath === null) return null;
  return resolveTreeParent(
    parentPath,
    {
      collections: snapshotCollectionPostStates(workspaceId).map((ps) => ps.collection),
      folders: snapshotFolderPostStates(workspaceId).map((ps) => ps.folder),
    },
    FOLDER_TREE_KINDS,
  );
}

/**
 * Containment for a rule minted at `rulePath`: its parent's `items`
 * slot, appended after the live tail. Shared with `traffic_to_rule`.
 */
export function placeRule(workspaceId: string, rulePath: string): ChildPlacement<FolderParentRef> | null {
  return childPlacement(oracleFor(workspaceId), resolveRuleParent(workspaceId, rulePath), FOLDER_ITEMS_PATH);
}

/**
 * Resolve the parent collection for a new rule, minting the default
 * "My Rules" collection when the workspace has none yet — the same
 * ensure-on-demand shape the rule store applies at hydration. Shared
 * with `traffic_to_rule`, which mints its draft through the same
 * create path.
 */
export async function resolveRuleParentPath(
  workspaceId: string,
  collectionUid: string | undefined,
  caller: McpToolCallContext,
): Promise<string> {
  const collections = snapshotCollectionPostStates(workspaceId).map((ps) => ps.collection);
  if (collectionUid !== undefined) {
    const match = collections.find((c) => c.uid === collectionUid);
    if (!match) {
      throw new McpToolInputError(`no rule collection with uid '${collectionUid}' in workspace '${workspaceId}'`);
    }
    return match.path;
  }
  const first = collections[0];
  if (first) return first.path;

  const uid = generateUid();
  const collection: Collection = {
    schemaVersion: 5,
    uid,
    path: `rules/${toFolderName('My Rules', uid)}`,
    name: 'My Rules',
    variables: [],
    pinnedEnvironmentIds: [],
    defaultEnvironmentId: null,
  };
  await applyMcpMutation(
    {
      batch: seedCollection(
        collection,
        mintMcpContext(workspaceId, caller),
        rootsPlacement(oracleFor(workspaceId), WORKSPACE_ROOTS_RULE_COLLECTIONS_PATH),
      ),
    },
    caller,
  );
  return collection.path;
}

// ── Requests ────────────────────────────────────────────────────────

/**
 * Resolve the parent collection for a new request, minting the default
 * "My Requests" collection when the workspace has none yet — the same
 * ensure-on-demand shape the request store applies. Shared with
 * `requests_import`, which commits parsed requests through the same
 * create path.
 *
 * Where this device keeps trust at arrival (`WriteToolOptions`) the
 * collection minted here is held before its seed: a mark that cannot be
 * kept fails the call with nothing written.
 */
export async function resolveRequestParentPath(
  workspaceId: string,
  collectionUid: string | undefined,
  caller: McpToolCallContext,
  keepsArrivalTrust: boolean,
): Promise<string> {
  const collections = snapshotRequestCollectionPostStates(workspaceId).map((ps) => ps.collection);
  if (collectionUid !== undefined) {
    const match = collections.find((c) => c.uid === collectionUid);
    if (!match) {
      throw new McpToolInputError(`no request collection with uid '${collectionUid}' in workspace '${workspaceId}'`);
    }
    return match.path;
  }
  const first = collections[0];
  if (first) return first.path;

  const uid = generateUid();
  const collection: Collection = {
    schemaVersion: 5,
    uid,
    path: `requests/${toFolderName('My Requests', uid)}`,
    name: 'My Requests',
    variables: [],
    pinnedEnvironmentIds: [],
    defaultEnvironmentId: null,
  };
  if (keepsArrivalTrust) await holdCollections(workspaceId, [uid]);
  await applyMcpMutation(
    {
      batch: seedRequestCollection(
        collection,
        mintMcpContext(workspaceId, caller),
        rootsPlacement(oracleFor(workspaceId), WORKSPACE_ROOTS_REQUEST_COLLECTIONS_PATH),
      ),
    },
    caller,
  );
  return collection.path;
}

/** The parent a request lives under — see {@link resolveRuleParent}. */
function resolveRequestParent(workspaceId: string, requestPath: string): RequestFolderParentRef | null {
  const parentPath = parentPathOf(requestPath);
  if (parentPath === null) return null;
  return resolveTreeParent(
    parentPath,
    {
      collections: snapshotRequestCollectionPostStates(workspaceId).map((ps) => ps.collection),
      folders: snapshotRequestFolderPostStates(workspaceId).map((ps) => ps.folder),
    },
    REQUEST_FOLDER_TREE_KINDS,
  );
}

/**
 * Containment for a request minted at `requestPath`: its parent's
 * `items` slot, appended after the live tail. Shared with
 * `requests_import`.
 */
export function placeRequest(workspaceId: string, requestPath: string): ChildPlacement<RequestFolderParentRef> | null {
  return childPlacement(
    oracleFor(workspaceId),
    resolveRequestParent(workspaceId, requestPath),
    REQUEST_FOLDER_ITEMS_PATH,
  );
}

// ── Environments / variables ────────────────────────────────────────

function findEnvironment(workspaceId: string, uid: string): Environment {
  const match = snapshotEnvironmentPostStates(workspaceId).find((ps) => ps.environment.uid === uid);
  if (!match) {
    throw new McpToolInputError(
      `no environment with uid '${uid}' in workspace '${workspaceId}' — see environments_list`,
    );
  }
  return match.environment;
}

interface VariableInput {
  name: string;
  value: string;
  type?: Variable['type'];
}

function readVariableInputs(raw: unknown, argName: string): VariableInput[] {
  if (!Array.isArray(raw)) {
    throw new McpToolInputError(`'${argName}' must be an array of { name, value, type? } records`);
  }
  return raw.map((entry, index) => {
    if (typeof entry !== 'object' || entry === null) {
      throw new McpToolInputError(`'${argName}[${index}]' must be an object`);
    }
    const record = entry as Record<string, unknown>;
    if (typeof record.name !== 'string' || record.name.trim().length === 0) {
      throw new McpToolInputError(`'${argName}[${index}].name' is required`);
    }
    if (typeof record.value !== 'string') {
      throw new McpToolInputError(`'${argName}[${index}].value' is required and must be a string`);
    }
    if (record.type !== undefined && record.type !== 'default' && record.type !== 'secret') {
      throw new McpToolInputError(`'${argName}[${index}].type' must be 'default' or 'secret'`);
    }
    return {
      name: record.name.trim(),
      value: record.value,
      ...(record.type !== undefined ? { type: record.type as Variable['type'] } : {}),
    };
  });
}

// ── Live workflows ──────────────────────────────────────────────────

/**
 * Mint row uids across a workflow payload's nested set-modeled arrays:
 * steps, each step's captures, its success criteria, an expect's match
 * rows, and its `runIf.all` gate clauses. Same identity discipline as
 * {@link withRowUids} — agents supply content, the host supplies
 * identity; rows that already carry a uid keep it.
 */
function withWorkflowRowUids(record: Record<string, unknown>): Record<string, unknown> {
  const mintRow = (row: unknown): unknown =>
    typeof row === 'object' && row !== null && !Array.isArray(row)
      ? { uid: generateUid(), ...(row as Record<string, unknown>) }
      : row;

  if (!Array.isArray(record.steps)) return record;
  const steps = record.steps.map((raw) => {
    const step = mintRow(raw);
    if (typeof step !== 'object' || step === null) return step;
    const next = step as Record<string, unknown>;
    if (Array.isArray(next.captures)) next.captures = next.captures.map(mintRow);
    if (Array.isArray(next.successCriteria)) next.successCriteria = next.successCriteria.map(mintRow);
    if (Array.isArray(next.match)) next.match = next.match.map(mintRow);
    const runIf = next.runIf;
    if (typeof runIf === 'object' && runIf !== null && !Array.isArray(runIf)) {
      const gate = runIf as Record<string, unknown>;
      if (Array.isArray(gate.all)) next.runIf = { ...gate, all: gate.all.map(mintRow) };
    }
    return next;
  });
  return { ...record, steps };
}

/**
 * Canonical structural validation, shared by create and update. A call
 * that writes `steps` authors them, and a step this build does not know
 * is refused by name; a patch that leaves `steps` alone renames or
 * switches off a workflow a newer build wrote, and rides past that one
 * issue. Where the build authors session steps they are held to the
 * model's own checks, the editor's and the run's; elsewhere this tool
 * authors calls alone and a session step is refused as a step it does
 * not know.
 */
function assertWorkflowStructure(
  workspaceId: string,
  workflow: LiveWorkflow,
  stepsAuthored: boolean,
  sessionAuthoring: boolean,
): void {
  const knownRequestUids = new Set(snapshotRequestPostStates(workspaceId).map((ps) => ps.request.uid));
  const findMqttRequest = (uid: string): MqttRequest | null =>
    snapshotMqttRequestPostStates(workspaceId).find((ps) => ps.mqttRequest.uid === uid)?.mqttRequest ?? null;
  const structural = [
    ...validateWorkflowShape(workflow),
    ...validateStepRequestsExist(workflow, knownRequestUids),
    ...(sessionAuthoring ? validateSessionSteps(workflow) : []),
    ...(sessionAuthoring ? validateSessionRequests(workflow, findMqttRequest) : []),
  ]
    .filter((error) => stepsAuthored || error.issue !== 'step-needs-update')
    .map((error) => error.message);
  const unauthored =
    stepsAuthored && !sessionAuthoring ? workflow.steps.filter(isSessionStep).map(unknownStepMessage) : [];
  const refused = [...structural, ...unauthored];
  if (refused.length > 0) {
    throw new McpToolInputError(`invalid workflow: ${refused.slice(0, 5).join('; ')}`);
  }
}

/**
 * Update guard: a workflow with a step this tool does not author — one
 * of an action the model does not know, and a session step where the
 * build authors calls alone — is read-only here: a patch may rename it
 * or switch it on or off, and change nothing else.
 */
const READ_ONLY_PATCH_KEYS: ReadonlySet<string> = new Set(['name', 'enabled']);

function assertPatchAllowed(existing: LiveWorkflow, patch: Record<string, unknown>, sessionAuthoring: boolean): void {
  const readOnly = existing.steps.some((step) => (sessionAuthoring ? !isKnownStep(step) : isUnknownStep(step)));
  if (!readOnly) return;
  const refused = Object.keys(patch).filter((key) => !READ_ONLY_PATCH_KEYS.has(key));
  if (refused.length === 0) return;
  throw new McpToolInputError(
    `${WORKFLOW_NEEDS_UPDATE_MESSAGE} This host can rename it or switch it on or off; it cannot change ${refused.join(', ')}.`,
  );
}

/**
 * A pause is no part of a workflow's definition: `workflows_pause` sets
 * it and `workflows_resume` lifts it, so a save that carried one would
 * leave a pause no save can take off.
 */
function rejectSchedulePause(input: Record<string, unknown>): void {
  if ('schedulePausedAt' in input) {
    throw new McpToolInputError(
      "'schedulePausedAt' is not part of a workflow's definition — pause its schedule with workflows_pause and " +
        'resume it with workflows_resume',
    );
  }
}

/**
 * Update guard: a patch may not remove a step or capture that an
 * existing live variable is bound to — that restructuring re-points
 * bindings, which is Workbench territory.
 */
function assertBoundLiveVariablesIntact(workspaceId: string, merged: LiveWorkflow): void {
  const orphaned = snapshotLiveVariablePostStates(workspaceId)
    .map((ps) => ps.liveVariable)
    .filter((lv) => lv.workflowUid === merged.uid)
    .filter((lv) => {
      const step = merged.steps.find((s) => s.id === lv.stepId);
      if (!step) return true;
      return isKnownStep(step) && !step.captures.some((c) => c.name === lv.captureName);
    });
  if (orphaned.length > 0) {
    throw new McpToolInputError(
      `this patch removes the step/capture behind ${orphaned
        .map((lv) => `{{live.${lv.name}}}`)
        .join(', ')} — restructure the workflow in Open Headers, where bindings can be re-pointed`,
    );
  }
}

interface ExposeInput {
  name: string;
  stepId: string;
  captureName: string;
  description?: string;
}

/**
 * Validate the `exposes` bindings against the workflow they attach to:
 * each must reference a declared step + capture, and names must be
 * unique within the call and against the workspace's existing live
 * variables (`{{live.<name>}}` is a workspace-wide namespace). A capture
 * binds on any step this build authors — a session step's as a call's
 * where it authors session steps (the workflow runs plan, Decisions log,
 * S86).
 */
function readExposeInputs(
  raw: unknown,
  workflow: LiveWorkflow,
  workspaceId: string,
  sessionAuthoring: boolean,
): ExposeInput[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) {
    throw new McpToolInputError("'exposes' must be an array of { name, stepId, captureName } records");
  }
  const existingNames = new Set(snapshotLiveVariablePostStates(workspaceId).map((ps) => ps.liveVariable.name));
  const seen = new Set<string>();
  return raw.map((entry, index) => {
    if (typeof entry !== 'object' || entry === null) {
      throw new McpToolInputError(`'exposes[${index}]' must be an object`);
    }
    const record = entry as Record<string, unknown>;
    for (const field of ['name', 'stepId', 'captureName'] as const) {
      if (typeof record[field] !== 'string' || record[field].length === 0) {
        throw new McpToolInputError(`'exposes[${index}].${field}' is required`);
      }
    }
    const name = record.name as string;
    const stepId = record.stepId as string;
    const captureName = record.captureName as string;
    if (existingNames.has(name) || seen.has(name)) {
      throw new McpToolInputError(`live variable name '${name}' is already taken — names are workspace-unique`);
    }
    seen.add(name);
    const step = workflow.steps.find((s) => s.id === stepId);
    if (!step) {
      throw new McpToolInputError(`'exposes[${index}]' references unknown step '${stepId}'`);
    }
    if (!isKnownStep(step) || (!sessionAuthoring && isSessionStep(step))) {
      throw new McpToolInputError(`'exposes[${index}]' cannot bind — ${unknownStepMessage(step)}`);
    }
    if (!step.captures.some((c) => c.name === captureName)) {
      throw new McpToolInputError(
        `'exposes[${index}]' references unknown capture '${captureName}' on step '${stepId}'`,
      );
    }
    return {
      name,
      stepId,
      captureName,
      ...(typeof record.description === 'string' && record.description ? { description: record.description } : {}),
    };
  });
}

/** Mint the {{live.*}} draft bindings a save call's `exposes[]` declares. */
async function mintExposedLiveVariables(
  workspaceId: string,
  workflowUid: string,
  exposes: ExposeInput[],
  caller: McpToolCallContext,
): Promise<Array<{ name: string; reference: string }>> {
  const liveVariables: Array<{ name: string; reference: string }> = [];
  for (const expose of exposes) {
    const lvUid = generateUid();
    const liveVariable: LiveVariable = parseOrThrow(
      LiveVariableSchema,
      {
        schemaVersion: 5,
        uid: lvUid,
        path: `live-variables/${toFolderName(expose.name, lvUid)}`,
        name: expose.name,
        ...(expose.description ? { description: expose.description } : {}),
        workflowUid,
        stepId: expose.stepId,
        captureName: expose.captureName,
        enabled: true,
      },
      'live variable',
    );
    await applyMcpMutation(buildAddLiveVariableBatch(liveVariable, mintMcpContext(workspaceId, caller)), caller);
    liveVariables.push({ name: liveVariable.name, reference: `{{live.${liveVariable.name}}}` });
  }
  return liveVariables;
}

function projectWorkflowResult(workflow: LiveWorkflow): Record<string, unknown> {
  return {
    uid: workflow.uid,
    name: workflow.name,
    path: workflow.path,
    stepCount: workflow.steps.length,
    enabled: workflow.enabled,
    published: workflow.published === true,
    refresh: workflow.refresh,
    ...(workflow.waitBetweenCallsMs ? { waitBetweenCallsMs: workflow.waitBetweenCallsMs } : {}),
  };
}

const VARIABLE_INPUT_SCHEMA = {
  type: 'array',
  description: 'Variable records to upsert, keyed by name.',
  items: {
    type: 'object',
    properties: {
      name: { type: 'string' },
      value: { type: 'string' },
      type: {
        type: 'string',
        enum: ['default', 'secret'],
        description: "Defaults to 'default'; 'secret' values are masked in reads.",
      },
    },
    required: ['name', 'value'],
    additionalProperties: false,
  },
} as const;

/** What `workflows_save` says of session steps, where the build authors them. */
const WORKFLOW_SESSION_STEPS_DESCRIPTION =
  ' A step with an action works on an MQTT session instead of sending a request: listen opens a saved MQTT ' +
  "request and completes when its subscriptions are granted; send publishes one of that request's saved " +
  "messages on a listen step's session; expect waits on that session for a message that lands after the " +
  'step named by after starts, and passes when every match row holds. A send and an expect capture from ' +
  "their message, and exposes binds such a capture as it binds a call's. A workflow with a session step " +
  'runs when asked (workflows_run) and on its refresh policy like any other workflow.';

const WORKFLOW_SESSION_STEPS_SHAPE =
  ' Session steps: { id, action: listen, sessionRequestUid, timeoutMs, runScripts?, captures: [] }, ' +
  '{ id, action: send, on, messageUid, captures[] }, { id, action: expect, on, after, address?, ' +
  'match[{ kind: exists | equals | matches, extractor, value | pattern }], timeoutMs, includeStored?, ' +
  'captures[] } — on names a listen step, after the step whose start opens the wait.';

export interface WriteToolOptions {
  /**
   * This build authors a workflow's session steps (the workflow runs
   * plan, Decisions log, S16 and S88) — the build's own answer, handed
   * over by its host. Absent = off: `workflows_save` authors calls alone.
   */
  workflowSessionAuthoring?: boolean;
  /**
   * This device keeps trust at arrival
   * (`@openheaders/core/arrival-trust`): a request collection the tools
   * make is held until the person at this device trusts it. A host says
   * so where a person is at the device. Absent = off: a server by itself
   * keeps no trust, and marks nothing.
   */
  keepsArrivalTrust?: boolean;
}

// ── Tool definitions ────────────────────────────────────────────────

export function createWriteToolDefinitions(options: WriteToolOptions = {}): McpToolDefinition[] {
  const sessionAuthoring = options.workflowSessionAuthoring === true;
  const keepsArrivalTrust = options.keepsArrivalTrust === true;
  const workspaceScoped: Pick<McpToolDefinition, 'tier' | 'resolveWorkspaceId'> = {
    tier: 'write',
    // Arg-or-active — the same resolution the handler's `requireWorkspace`
    // applies, so the gate always sees the workspace the write lands on.
    resolveWorkspaceId: resolveWorkspaceIdArg,
  };

  // Each tool lists every act its batches may ask. Most ask more than their
  // own verb: a thing made or removed in a tree takes or frees a slot in its
  // parent's order, which is the tree's `update`, and a switch is its thing's
  // `pause`.
  return [
    {
      name: 'rules_toggle',
      title: 'Toggle rule',
      description:
        "Flip a rule's enabled flag. A published rule stays published (the flip takes effect on live " +
        'traffic immediately); a draft stays draft. Rules are executed by connected browser extensions.',
      inputSchema: {
        type: 'object',
        properties: {
          uid: { type: 'string', description: 'Rule uid from rules_list.' },
          enabled: { type: 'boolean' },
          ...WORKSPACE_ID_PROPERTY,
        },
        required: ['uid', 'enabled'],
        additionalProperties: false,
      },
      ...workspaceScoped,
      asks: writes('rule:pause'),
      handler: async (args, caller) => {
        const workspaceId = requireWorkspace(args);
        if (typeof args.enabled !== 'boolean') {
          throw new McpToolInputError("'enabled' is required and must be a boolean");
        }
        const rule = findRule(workspaceId, requireStringArg(args, 'uid'));
        await applyMcpMutation(
          buildToggleRuleBatch(rule.uid, args.enabled, mintMcpContext(workspaceId, caller)),
          caller,
        );
        return {
          workspaceId,
          uid: rule.uid,
          enabled: args.enabled,
          published: rule.published === true,
        };
      },
    },
    {
      name: 'rules_create',
      title: 'Create rule',
      description:
        'Create a traffic rule from the canonical Rule shape (same structure rules_get returns, minus ' +
        'uid/path/schemaVersion — those are minted here). Row uids on conditions and header/param rows ' +
        'are minted when absent. New rules start as drafts (published: false) unless published: true is ' +
        'passed explicitly; drafts never affect live traffic. Rules are executed by connected browser ' +
        'extensions, not the desktop app.',
      inputSchema: {
        type: 'object',
        properties: {
          rule: {
            type: 'object',
            description:
              'Rule definition: name, type (header | redirect | request-body | inject | block | delay | ' +
              'response | query-param | ws | sse | auth), enabled, conditions[], and the type-specific action.',
          },
          collectionUid: {
            type: 'string',
            description: 'Target rule collection. Omit to use the first collection in the workspace.',
          },
          ...WORKSPACE_ID_PROPERTY,
        },
        required: ['rule'],
        additionalProperties: false,
      },
      ...workspaceScoped,
      asks: writes('rule:create', 'rule:update'),
      handler: async (args, caller) => {
        const workspaceId = requireWorkspace(args);
        const input = withRowUids(requireObjectArg(args, 'rule'));
        rejectEntityManagedFields(input);
        const parentPath = await resolveRuleParentPath(
          workspaceId,
          typeof args.collectionUid === 'string' ? args.collectionUid : undefined,
          caller,
        );
        const uid = generateUid();
        const name = typeof input.name === 'string' && input.name.trim() ? input.name.trim() : 'Untitled Rule';
        const segment = toFolderName(name, uid);
        const created = parseOrThrow(
          RuleSchema,
          {
            ...input,
            name,
            schemaVersion: 5,
            uid,
            path: `${parentPath}/${segment}`,
            pathSegment: segment,
            published: input.published === true,
          },
          'rule',
        );
        await applyMcpMutation(
          buildAddRuleBatch(created, mintMcpContext(workspaceId, caller), placeRule(workspaceId, created.path)),
          caller,
        );
        return { workspaceId, rule: created, appliedBy: 'connected browser extension' };
      },
    },
    {
      name: 'rules_update',
      title: 'Update rule',
      description:
        'Apply a partial patch to a rule (same field shapes rules_get returns; uid/path/schemaVersion are ' +
        'immutable). The call is one atomic gesture: a published rule stays published and the change takes ' +
        'effect on live traffic immediately — pass published: false to drop it back to draft instead.',
      inputSchema: {
        type: 'object',
        properties: {
          uid: { type: 'string', description: 'Rule uid from rules_list.' },
          updates: {
            type: 'object',
            description: 'Fields to change: name, enabled, published, conditions[], action, …',
          },
          ...WORKSPACE_ID_PROPERTY,
        },
        required: ['uid', 'updates'],
        additionalProperties: false,
      },
      ...workspaceScoped,
      asks: writes('rule:update', 'rule:pause'),
      handler: async (args, caller) => {
        const workspaceId = requireWorkspace(args);
        const rule = findRule(workspaceId, requireStringArg(args, 'uid'));
        const patch = withRowUids(requireObjectArg(args, 'updates'));
        rejectEntityManagedFields(patch);
        const updated = await applyRulePatch(workspaceId, rule, patch, caller);
        return { workspaceId, rule: updated };
      },
    },
    {
      name: 'rules_delete',
      title: 'Delete rule',
      description: 'Delete a rule permanently. Deletes cannot be reverted — the tombstone wins over any edit.',
      inputSchema: {
        type: 'object',
        properties: {
          uid: { type: 'string', description: 'Rule uid from rules_list.' },
          ...WORKSPACE_ID_PROPERTY,
        },
        required: ['uid'],
        additionalProperties: false,
      },
      ...workspaceScoped,
      asks: writes('rule:delete', 'rule:update'),
      handler: async (args, caller) => {
        const workspaceId = requireWorkspace(args);
        const rule = findRule(workspaceId, requireStringArg(args, 'uid'));
        const parent = resolveRuleParent(workspaceId, rule.path);
        const ctx = mintMcpContext(workspaceId, caller);
        await applyMcpMutation(
          parent ? buildDeleteRuleBatch(rule.uid, parent, ctx) : buildDeleteRuleEntityBatch(rule.uid, ctx),
          caller,
        );
        return { workspaceId, uid: rule.uid, deleted: true };
      },
    },
    {
      name: 'environments_create',
      title: 'Create environment',
      description:
        'Create an environment with an optional starting variable set. Variable row identity is minted ' +
        'here; upsert later edits by name via environments_edit.',
      inputSchema: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          variables: VARIABLE_INPUT_SCHEMA,
          ...WORKSPACE_ID_PROPERTY,
        },
        required: ['name'],
        additionalProperties: false,
      },
      ...workspaceScoped,
      // Its starting variables are written as its `update`.
      asks: writes('environment:create', 'environment:update'),
      handler: async (args, caller) => {
        const workspaceId = requireWorkspace(args);
        const name = requireStringArg(args, 'name').trim() || 'Untitled Environment';
        const variables: Variable[] =
          args.variables === undefined
            ? []
            : readVariableInputs(args.variables, 'variables').map((entry) => ({
                uid: generateUid(),
                name: entry.name,
                value: entry.value,
                type: entry.type ?? 'default',
              }));
        const environment = parseOrThrow(
          EnvironmentSchema,
          { schemaVersion: 5, uid: generateUid(), name, variables },
          'environment',
        );
        await applyMcpMutation(buildAddEnvironmentBatch({ environment }, mintMcpContext(workspaceId, caller)), caller);
        return {
          workspaceId,
          environment: { uid: environment.uid, name: environment.name, variableCount: variables.length },
        };
      },
    },
    {
      name: 'environments_edit',
      title: 'Edit environment',
      description:
        'Rename an environment and/or upsert + remove its variables by name, all in one atomic batch. ' +
        'Upserts reuse the existing row when the name matches (value/type edits) and add a row otherwise.',
      inputSchema: {
        type: 'object',
        properties: {
          uid: { type: 'string', description: 'Environment uid from environments_list.' },
          name: { type: 'string', description: 'New environment name.' },
          setVariables: VARIABLE_INPUT_SCHEMA,
          removeVariables: {
            type: 'array',
            items: { type: 'string' },
            description: 'Variable names to remove.',
          },
          ...WORKSPACE_ID_PROPERTY,
        },
        required: ['uid'],
        additionalProperties: false,
      },
      ...workspaceScoped,
      asks: writes('environment:update'),
      handler: async (args, caller) => {
        const workspaceId = requireWorkspace(args);
        const environment = findEnvironment(workspaceId, requireStringArg(args, 'uid'));
        const byName = new Map(environment.variables.map((row) => [row.name, row]));

        const bodies: MutationBody[] = [];
        if (args.name !== undefined) {
          const name = typeof args.name === 'string' ? args.name.trim() : '';
          if (!name) throw new McpToolInputError("'name' must be a non-empty string");
          bodies.push({
            kind: 'setField',
            type: ENVIRONMENT_ENTITY_TYPE,
            id: environment.uid,
            path: 'name',
            value: name,
          });
        }
        if (args.removeVariables !== undefined) {
          if (!Array.isArray(args.removeVariables) || args.removeVariables.some((n) => typeof n !== 'string')) {
            throw new McpToolInputError("'removeVariables' must be an array of variable names");
          }
          for (const varName of args.removeVariables as string[]) {
            const existing = byName.get(varName);
            if (!existing) {
              throw new McpToolInputError(`no variable named '${varName}' in environment '${environment.name}'`);
            }
            bodies.push({
              kind: 'removeFromSet',
              type: ENVIRONMENT_ENTITY_TYPE,
              id: environment.uid,
              path: ENV_VARS_PATH,
              itemId: existing.uid,
            });
          }
        }
        if (args.setVariables !== undefined) {
          for (const entry of readVariableInputs(args.setVariables, 'setVariables')) {
            const existing = byName.get(entry.name);
            const variable: Variable = {
              uid: existing?.uid ?? generateUid(),
              name: entry.name,
              value: entry.value,
              type: entry.type ?? existing?.type ?? 'default',
            };
            bodies.push({
              kind: 'addToSet',
              type: ENVIRONMENT_ENTITY_TYPE,
              id: environment.uid,
              path: ENV_VARS_PATH,
              itemId: variable.uid,
              item: variable,
            });
          }
        }
        if (bodies.length === 0) {
          throw new McpToolInputError("nothing to change — pass 'name', 'setVariables', and/or 'removeVariables'");
        }

        const ctx = mintMcpContext(workspaceId, caller);
        await applyMcpMutation({ batch: mintBatch(ctx, bodies) }, caller);
        return { workspaceId, environment: { uid: environment.uid }, changes: bodies.length };
      },
    },
    {
      name: 'variables_set',
      title: 'Set workspace or collection variable',
      description:
        'Upsert a variable by name in the workspace scope (the lowest-priority scope: Vault > Environment > ' +
        'Collection > Workspace), or pass collectionId (a collection uid from variables_list) to upsert it ' +
        "in that collection's scope instead. type: 'secret' masks the value in every read projection.",
      inputSchema: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          value: { type: 'string' },
          type: { type: 'string', enum: ['default', 'secret'] },
          collectionId: {
            type: 'string',
            description: 'Collection uid from variables_list — targets that collection scope instead of workspace.',
          },
          ...WORKSPACE_ID_PROPERTY,
        },
        required: ['name', 'value'],
        additionalProperties: false,
      },
      ...workspaceScoped,
      // A variable of the workspace, of a rule collection or of a request collection.
      asks: writes('environment:update', 'rule:update', 'request:update'),
      handler: async (args, caller) => {
        const workspaceId = requireWorkspace(args);
        const [entry] = readVariableInputs([{ name: args.name, value: args.value, type: args.type }], 'variable');
        const collectionId =
          typeof args.collectionId === 'string' && args.collectionId.length > 0 ? args.collectionId : undefined;

        if (collectionId !== undefined) {
          const ruleCollection = snapshotCollectionPostStates(workspaceId).find(
            (ps) => ps.collection.uid === collectionId,
          )?.collection;
          const requestCollection = ruleCollection
            ? undefined
            : snapshotRequestCollectionPostStates(workspaceId).find((ps) => ps.collection.uid === collectionId)
                ?.collection;
          const target = ruleCollection ?? requestCollection;
          if (!target) {
            throw new McpToolInputError(
              `no collection with uid '${collectionId}' in workspace '${workspaceId}' — see variables_list`,
            );
          }
          const existing = target.variables.find((row) => row.name === entry.name);
          const variable: Variable = {
            uid: existing?.uid ?? generateUid(),
            name: entry.name,
            value: entry.value,
            type: entry.type ?? existing?.type ?? 'default',
          };
          const ctx = mintMcpContext(workspaceId, caller);
          await applyMcpMutation(
            ruleCollection
              ? buildSetCollectionVarBatch({ collectionUid: collectionId, variable }, ctx)
              : buildSetRequestCollectionVarBatch({ requestCollectionUid: collectionId, variable }, ctx),
            caller,
          );
          return {
            workspaceId,
            scope: ruleCollection ? 'collection:rules' : 'collection:requests',
            collection: { uid: target.uid, name: target.name },
            variable: { name: variable.name, type: variable.type, updated: existing !== undefined },
          };
        }

        const existing = snapshotWorkspaceVariablesPostStates(workspaceId)
          .flatMap((ps) => ps.workspaceVariables.variables)
          .find((row) => row.name === entry.name);
        const variable: Variable = {
          uid: existing?.uid ?? generateUid(),
          name: entry.name,
          value: entry.value,
          type: entry.type ?? existing?.type ?? 'default',
        };
        await applyMcpMutation(buildSetWorkspaceVarBatch({ variable }, mintMcpContext(workspaceId, caller)), caller);
        return {
          workspaceId,
          scope: 'workspace',
          variable: { name: variable.name, type: variable.type, updated: existing !== undefined },
        };
      },
    },
    {
      name: 'requests_save',
      title: 'Save API request',
      description:
        'Create or update a saved API request. Omit uid to create (name/method/url plus optional headers, ' +
        'params, auth, body, scripts — same shapes requests_get returns); pass uid to patch an existing ' +
        'request. uid/path/schemaVersion are entity-managed. Saving never sends traffic.',
      inputSchema: {
        type: 'object',
        properties: {
          uid: {
            type: 'string',
            description: 'Request uid from requests_list — update when present, create when absent.',
          },
          request: {
            type: 'object',
            description: 'Request fields: name, method, url, headers[], params[], auth, body, description, scripts.',
          },
          collectionUid: {
            type: 'string',
            description: 'Create only: target request collection. Omit to use (or mint) the default collection.',
          },
          ...WORKSPACE_ID_PROPERTY,
        },
        required: ['request'],
        additionalProperties: false,
      },
      ...workspaceScoped,
      asks: writes('request:create', 'request:update'),
      handler: async (args, caller) => {
        const workspaceId = requireWorkspace(args);
        const input = withRowUids(requireObjectArg(args, 'request'));
        rejectEntityManagedFields(input);

        if (typeof args.uid === 'string' && args.uid.length > 0) {
          const existing = findRequest(workspaceId, args.uid);
          const merged = parseOrThrow(RequestSchema, { ...existing, ...input }, 'request');
          const oracle = oracleFor(workspaceId);
          const payload = buildUpdateRequestBatch(
            existing.uid,
            input as Partial<Omit<Request, 'uid' | 'path'>>,
            mintMcpContext(workspaceId, caller),
            liveSetEntriesFor(oracle, REQUEST_ENTITY_TYPE),
            (uid, path) => findRequest(workspaceId, uid)[path as keyof Request],
          );
          await applyMcpMutation(payload, caller);
          return {
            workspaceId,
            request: { uid: merged.uid, name: merged.name, method: merged.method, url: merged.url, path: merged.path },
          };
        }

        const parentPath = await resolveRequestParentPath(
          workspaceId,
          typeof args.collectionUid === 'string' ? args.collectionUid : undefined,
          caller,
          keepsArrivalTrust,
        );
        const uid = generateUid();
        const name = typeof input.name === 'string' && input.name.trim() ? input.name.trim() : 'Untitled Request';
        const segment = toFolderName(name, uid);
        const created = parseOrThrow(
          RequestSchema,
          {
            method: 'GET',
            url: '',
            headers: [],
            params: [],
            auth: { type: 'inherit' },
            body: { type: 'none' },
            ...input,
            name,
            schemaVersion: 5,
            uid,
            path: `${parentPath}/${segment}`,
            pathSegment: segment,
          },
          'request',
        );
        await applyMcpMutation(
          buildAddRequestBatch(created, mintMcpContext(workspaceId, caller), placeRequest(workspaceId, created.path)),
          caller,
        );
        return {
          workspaceId,
          request: {
            uid: created.uid,
            name: created.name,
            method: created.method,
            url: created.url,
            path: created.path,
          },
        };
      },
    },
    {
      name: 'workflows_save',
      title: 'Save live workflow',
      description:
        'Create or update a live workflow — a chained run of saved API requests that feeds {{live.*}} ' +
        'variables. Each step references a saved request by requestUid and declares named captures ' +
        '(json-path, header, body-regex, whole-body, or status-code extractors); later steps reference ' +
        'earlier captures as {{step.<stepId>.<captureName>}}. exposes[] binds captures to {{live.<name>}} ' +
        'variables; a binding goes live after its first successful run (workflows_run). New workflows start ' +
        'as drafts unless published: true is passed — only published workflows are scheduled and resolvable. ' +
        'Pass uid to patch an existing workflow: the call is one atomic gesture (a published workflow stays ' +
        'published), and a patch may not remove a step or capture an existing {{live.*}} variable is bound ' +
        "to — re-point those bindings in Open Headers. A workflow holding steps this host's version does not " +
        'know can only be renamed or switched on or off. Saving never sends traffic.' +
        (sessionAuthoring ? WORKFLOW_SESSION_STEPS_DESCRIPTION : ''),
      inputSchema: {
        type: 'object',
        properties: {
          uid: {
            type: 'string',
            description: 'Workflow uid from workflows_list — update when present, create when absent.',
          },
          workflow: {
            type: 'object',
            description:
              'Workflow definition: name, steps[] ({ id, requestUid, captures[{ name, extractor }], ' +
              'dependsOn?, runIf? }), refresh ({ kind: manual } default, { kind: interval, seconds ≥ 30 }, ' +
              'or expires-in / expires-at reading a capture), waitBetweenCallsMs (0 to 60000, default none: ' +
              'each call leaves no sooner than that long after the call before it ended), enabled, ' +
              'published. On update, a partial patch of these fields.' +
              (sessionAuthoring ? WORKFLOW_SESSION_STEPS_SHAPE : ''),
          },
          exposes: {
            type: 'array',
            description: 'Captures to expose as {{live.<name>}} variables.',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string', description: 'Workspace-unique identifier used as {{live.<name>}}.' },
                stepId: { type: 'string' },
                captureName: { type: 'string' },
                description: { type: 'string' },
              },
              required: ['name', 'stepId', 'captureName'],
              additionalProperties: false,
            },
          },
          ...WORKSPACE_ID_PROPERTY,
        },
        required: ['workflow'],
        additionalProperties: false,
      },
      ...workspaceScoped,
      asks: writes('workflow:create', 'workflow:update', 'workflow:pause'),
      handler: async (args, caller) => {
        const workspaceId = requireWorkspace(args);
        const input = withWorkflowRowUids(requireObjectArg(args, 'workflow'));
        rejectEntityManagedFields(input);
        rejectSchedulePause(input);

        if (typeof args.uid === 'string' && args.uid.length > 0) {
          const existing = findWorkflow(workspaceId, args.uid);
          assertPatchAllowed(existing, input, sessionAuthoring);
          const augmented: Record<string, unknown> =
            existing.published === true && !('published' in input) ? { ...input, published: true } : input;
          const merged = parseOrThrow(LiveWorkflowSchema, { ...existing, ...augmented }, 'workflow');
          assertWorkflowStructure(workspaceId, merged, 'steps' in input, sessionAuthoring);
          assertBoundLiveVariablesIntact(workspaceId, merged);
          const exposes = readExposeInputs(args.exposes, merged, workspaceId, sessionAuthoring);

          await applyMcpMutation(
            buildUpdateLiveWorkflowBatch(
              existing.uid,
              augmented as Partial<Omit<LiveWorkflow, 'uid' | 'path'>>,
              mintMcpContext(workspaceId, caller),
            ),
            caller,
          );
          const liveVariables = await mintExposedLiveVariables(workspaceId, merged.uid, exposes, caller);
          return { workspaceId, workflow: projectWorkflowResult(merged), liveVariables };
        }

        const uid = generateUid();
        const name = typeof input.name === 'string' && input.name.trim() ? input.name.trim() : 'Untitled Workflow';
        const created = parseOrThrow(
          LiveWorkflowSchema,
          {
            refresh: { kind: 'manual' },
            enabled: true,
            ...input,
            name,
            schemaVersion: 5,
            uid,
            path: `live-workflows/${toFolderName(name, uid)}`,
            published: input.published === true,
          },
          'workflow',
        );
        assertWorkflowStructure(workspaceId, created, true, sessionAuthoring);
        const exposes = readExposeInputs(args.exposes, created, workspaceId, sessionAuthoring);

        await applyMcpMutation(buildAddLiveWorkflowBatch(created, mintMcpContext(workspaceId, caller)), caller);
        const liveVariables = await mintExposedLiveVariables(workspaceId, created.uid, exposes, caller);
        return { workspaceId, workflow: projectWorkflowResult(created), liveVariables };
      },
    },
  ];
}
