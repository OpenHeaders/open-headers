/**
 * Renderer-side spec-rules sync mirror.
 *
 * Thin adapter over {@link createSingletonEntityMirror} for the
 * workspace's rules file: one text, or none. A removal is broadcast as
 * a post-state that holds no rules file, and clears the mirror like a
 * tombstone; the bootstrap row of a workspace with none seeds nothing.
 */

import { SPEC_RULES_ENTITY_TYPE } from '@openheaders/core/sync';
import { createWorkspaceMirrorRegistry } from './per-workspace-mirror-registry';
import { type CreateSingletonMirrorOptions, createSingletonEntityMirror } from './singleton-entity-mirror';
import { callSnapshotRpc } from './snapshot-rpc';

export interface SpecRulesMirrorEntry {
  /** The rules file's text as written. */
  text: string;
}

export type SpecRulesMirrorListener = () => void;

export interface SpecRulesSyncMirror {
  getMirror(): SpecRulesMirrorEntry | null;
  /** The rules file's text; `null` where the workspace has none, or none is known yet. */
  liveText(): string | null;
  subscribeMirror(listener: SpecRulesMirrorListener): () => void;
  hydrated: Promise<void>;
  dispose(): void;
}

export type CreateSpecRulesSyncMirrorOptions = CreateSingletonMirrorOptions;

export function createSpecRulesSyncMirror(
  workspaceId: string,
  options: CreateSpecRulesSyncMirrorOptions = {},
): SpecRulesSyncMirror {
  const core = createSingletonEntityMirror<SpecRulesMirrorEntry>(
    {
      loggerTag: 'SpecRulesSyncMirror',
      workspaceId,
      extractFromBroadcast: (event) => {
        const { envelope, specRulesPostState } = event;
        if (envelope.body.type !== SPEC_RULES_ENTITY_TYPE) return null;
        const specRules = specRulesPostState?.specRules ?? null;
        return specRules === null ? 'tombstone' : { text: specRules.text };
      },
      fetchSnapshot: async () => {
        const resp = await callSnapshotRpc('oh.sync.snapshotSpecRules', { workspaceId });
        const specRules = resp.entries[0]?.specRules ?? null;
        return specRules === null ? null : { text: specRules.text };
      },
    },
    options,
  );
  return {
    getMirror: core.get,
    liveText: () => core.get()?.text ?? null,
    subscribeMirror: core.subscribe,
    hydrated: core.hydrated,
    dispose: core.dispose,
  };
}

// ── Per-workspace registry ───────────────────────────────────────────

const specRulesSyncMirrorRegistry = createWorkspaceMirrorRegistry<SpecRulesSyncMirror>((workspaceId) =>
  createSpecRulesSyncMirror(workspaceId),
);

export function getSpecRulesSyncMirrorForWorkspace(workspaceId: string): SpecRulesSyncMirror {
  return specRulesSyncMirrorRegistry.getOrCreate(workspaceId);
}

export function disposeSpecRulesSyncMirrorForWorkspace(workspaceId: string): void {
  specRulesSyncMirrorRegistry.dispose(workspaceId);
}

export function disposeAllSpecRulesSyncMirrors(): void {
  specRulesSyncMirrorRegistry.disposeAll();
}
