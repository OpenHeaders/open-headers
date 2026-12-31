/**
 * runEntityAtPath — the Jump to Source read: the entity a tree path
 * belongs to, resolved from the WORKING tree. Core classifies the
 * path; this half reads the manifest it names — the file itself, or
 * for a sibling each candidate manifest of its directory in turn —
 * and hands core's parse the YAML. Pure read, no git involved. A
 * manifest is a file of the tree: the folder's boundary places it
 * (`git/tree-boundary.ts`) and it is read at its own name, so one that
 * lies through a link, or is one, names no entity.
 */

import { classifyTreePath, entityRefOfManifest } from '@openheaders/core/workspace-tree';
import { isSafeTreePath, readRegularFile, TreeBoundary } from '../../git';
import type { RuntimeCtx } from './core';
import type { WorkspaceTreeEntityAtPathRpcResult } from './types';

export async function runEntityAtPath(
  ctx: RuntimeCtx,
  workspaceId: string,
  filePath: string,
): Promise<WorkspaceTreeEntityAtPathRpcResult> {
  const binding = ctx.open.get(workspaceId);
  if (!binding) return { ok: false, reason: 'not-bound' };
  if (!isSafeTreePath(filePath)) return { ok: false, reason: 'unknown-path' };
  const classified = classifyTreePath(filePath);
  if (classified.kind === 'none') return { ok: false, reason: 'not-an-entity' };
  const candidates = classified.kind === 'manifest' ? [classified.candidate] : classified.candidates;
  const boundary = new TreeBoundary(binding.record.rootDir);
  for (const candidate of candidates) {
    const placed = await boundary.locate(candidate.manifestPath).catch(() => null);
    if (placed === null || !placed.ok) continue;
    const manifest = await readRegularFile(placed.place.file);
    if (manifest.kind !== 'text') continue;
    const entity = entityRefOfManifest(candidate, manifest.text);
    if (entity !== null) return { ok: true, entity };
  }
  return { ok: false, reason: 'not-an-entity' };
}
