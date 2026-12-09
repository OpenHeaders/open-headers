/**
 * Live Workflow codec (`workflow.yaml`).
 *
 * A workflow persists as a single file under
 * `live-workflows/<slug>-<uid>/workflow.yaml`. The directory layout
 * leaves room for future sibling files (e.g. per-step notes or
 * recorded fixtures) without forcing them on v1.
 *
 * Field order is {@link LIVE_WORKFLOW_FIELD_ORDER}; unknown keys
 * round-trip verbatim per Phase 0 invariant #4.
 *
 * `schedulePausedAt` is never file content (the workflow runs plan,
 * Decisions log, S62): a pause follows the hosts that sync, not whoever
 * pulls the repository. Serialize never emits it, and parse drops it
 * without capturing an unknown row.
 */

import * as v from 'valibot';
import * as YAML from 'yaml';
import { makeParsed, type ParsedDocument, type WriteableDocument } from '../../schemas/document';
import { hasUnknownStepAction, LiveWorkflowSchema, SESSION_STEP_ACTIONS } from '../../schemas/live';
import type { LiveWorkflow } from '../../types/live';
import { generateUid } from '../../utils/workspace';
import { emitCanonicalYaml } from './canonical-emit';
import { LIVE_WORKFLOW_FIELD_ORDER } from './ordering';
import { extractUnknownFields, unknownFieldsOf } from './unknown-fields';

export interface LiveWorkflowCodecContext {
  /** Workspace-relative folder path, e.g. "live-workflows/auth-a1b2c3d4". */
  path: string;
}

const SCHEDULE_PAUSED_AT_POINTER = '/schedulePausedAt';

export function parseLiveWorkflow(yaml: string, context: LiveWorkflowCodecContext): ParsedDocument<LiveWorkflow> {
  const doc = YAML.parseDocument(yaml);
  const raw = doc.toJS() as Record<string, unknown>;
  delete raw.schedulePausedAt;
  const merged = { ...raw, path: context.path };
  mintMissingUids(merged);
  const value = v.parse(LiveWorkflowSchema, merged);
  return makeParsed(value, extractUnknownFields(raw, LiveWorkflowSchema, LIVE_WORKFLOW_FIELD_ORDER));
}

/**
 * Stamp `uid` on any step / capture / gate-clause that's missing one
 * before validation runs. Mirrors `variables.ts` and `environment.ts`
 * — defensive against hand-authored YAML or pre-uid exports
 * (`schemas/live.ts` made these uids required after the Phase A
 * schema-add-uid commit). Mutates the parsed object in place because
 * the YAML.Document round-trip happens against the original `doc`,
 * not the merged JS object — minted uids only persist if a downstream
 * write goes through `serializeLiveWorkflow` with the validated
 * value, which is the existing contract. A step of an action this build
 * does not know gets its own `uid` and nothing beneath it is touched.
 */
function mintMissingUids(merged: Record<string, unknown>): void {
  const steps = merged.steps;
  if (!Array.isArray(steps)) return;
  for (const step of steps) {
    if (typeof step !== 'object' || step === null) continue;
    const s = step as Record<string, unknown>;
    if (typeof s.uid !== 'string') s.uid = generateUid();
    if (hasUnknownStepAction(s) && !SESSION_STEP_ACTIONS.some((action) => action === s.action)) continue;
    mintRowUids(s.captures);
    mintRowUids(s.successCriteria);
    mintRowUids(s.match);
    const runIf = s.runIf;
    if (runIf && typeof runIf === 'object') mintRowUids((runIf as Record<string, unknown>).all);
  }
}

function mintRowUids(rows: unknown): void {
  if (!Array.isArray(rows)) return;
  for (const row of rows) {
    if (typeof row !== 'object' || row === null) continue;
    const r = row as Record<string, unknown>;
    if (typeof r.uid !== 'string') r.uid = generateUid();
  }
}

export function serializeLiveWorkflow(write: WriteableDocument<LiveWorkflow>): string {
  const rows = unknownFieldsOf(write).filter((row) => row.path !== SCHEDULE_PAUSED_AT_POINTER);
  return emitCanonicalYaml(write.value, LiveWorkflowSchema, LIVE_WORKFLOW_FIELD_ORDER, rows);
}
