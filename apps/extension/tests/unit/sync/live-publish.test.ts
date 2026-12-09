/**
 * Publication-gate behavior for live-workflow + live-variable write
 * clients. Mirrors the rule pattern from session 55:
 *
 *   - applyLive*Create forces `published: false` regardless of the
 *     caller's payload — drafts must not arrive published.
 *   - applyLive*Publish emits a single `setField('published', true)`
 *     mutation; the batch derives the resolver invalidation.
 *   - applyLive*Update auto-unpublishes a previously-published entity
 *     in the same batch as the user's edit, so the resolver /
 *     scheduler never observes a half-typed value still flagged
 *     published. A draft entity (published !== true) skips the
 *     augmentation.
 */

import type { MutationBatch, MutatorContext } from '@openheaders/core/sync';
import {
  advanceHlc,
  deriveSideEffectsForEnvelope,
  INVALIDATE_RESOLVER,
  initialHlc,
  LIVE_VARIABLE_ENTITY_TYPE,
  LIVE_WORKFLOW_ENTITY_TYPE,
} from '@openheaders/core/sync';
import type { LiveVariable, LiveWorkflow } from '@openheaders/core/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockCall } = vi.hoisted(() => ({ mockCall: vi.fn() }));

vi.mock('@openheaders/core/bridge', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/core/bridge')>()),
  hostBridge: {
    call: mockCall,
    subscribe: vi.fn(() => () => undefined),
    broadcast: vi.fn(),
    presence: vi.fn(),
  },
}));

vi.mock('@utils/logger', () => ({
  logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import type { LiveVariableSyncMirror, LiveWorkflowSyncMirror, RendererContextHandle } from '@openheaders/ui/context';
import {
  applyLiveVariableCreate,
  applyLiveVariableDelete,
  applyLiveVariableOverride,
  applyLiveVariablePublish,
  applyLiveVariableUpdate,
} from '@openheaders/ui/shared/sync/live-variable-write-client';
import {
  applyLiveWorkflowCreate,
  applyLiveWorkflowDelete,
  applyLiveWorkflowPublish,
  applyLiveWorkflowSchedulePause,
  applyLiveWorkflowUpdate,
} from '@openheaders/ui/shared/sync/live-workflow-write-client';

function makeContextHandle(workspaceId = 'ws-1', surfaceId = 'workbench'): RendererContextHandle {
  let hlc = initialHlc(`${surfaceId}-test`, 0);
  return {
    nodeId: `${surfaceId}-test`,
    surfaceId,
    workspaceId,
    peekHlc: () => hlc,
    next: (opts = {}) => {
      hlc = advanceHlc(hlc, hlc.physicalMs + 1, opts.observed);
      const ctx: MutatorContext = {
        workspaceId,
        hlc,
        surfaceId: opts.surfaceId ?? surfaceId,
        deviceId: `${surfaceId}-test`,
        ...(opts.batchId ? { batchId: opts.batchId } : {}),
      };
      return ctx;
    },
  };
}

function makeWorkflowMirror(workflow: LiveWorkflow | null): LiveWorkflowSyncMirror {
  return {
    getLiveWorkflowMirror: (uid: string) => (workflow && workflow.uid === uid ? { workflow } : null),
    subscribeLiveWorkflowMirror: () => () => undefined,
    hydrated: Promise.resolve(),
    dispose: () => undefined,
  } as unknown as LiveWorkflowSyncMirror;
}

function makeVariableMirror(lv: LiveVariable | null): LiveVariableSyncMirror {
  return {
    getLiveVariableMirror: (uid: string) => (lv && lv.uid === uid ? { liveVariable: lv } : null),
    subscribeLiveVariableMirror: () => () => undefined,
    hydrated: Promise.resolve(),
    dispose: () => undefined,
  } as unknown as LiveVariableSyncMirror;
}

const baseWorkflow: LiveWorkflow = {
  schemaVersion: 5,
  uid: 'wflow001',
  path: 'live-workflows/demo',
  name: 'Demo',
  enabled: true,
  refresh: { kind: 'manual' },
  steps: [
    {
      uid: 'stpfetch',
      id: 'fetch',
      requestUid: 'reqfetch1',
      captures: [{ uid: 'capvxxxx', name: 'v', extractor: { kind: 'whole-body' } }],
    },
  ],
};

const baseLv: LiveVariable = {
  schemaVersion: 5,
  uid: 'lvxxxxx1',
  path: 'live-variables/demo',
  name: 'token',
  workflowUid: 'wflow001',
  stepId: 'fetch',
  captureName: 'v',
  enabled: true,
};

beforeEach(() => mockCall.mockReset());
afterEach(() => vi.restoreAllMocks());

describe('applyLiveWorkflowCreate', () => {
  it('mints uid + path and forces published: false regardless of payload', async () => {
    mockCall.mockResolvedValue({ ok: true, outcomes: [] });
    const result = await applyLiveWorkflowCreate(
      {
        workflow: { ...baseWorkflow, name: 'New', published: true } as Omit<
          LiveWorkflow,
          'uid' | 'path' | 'schemaVersion'
        >,
        parentPath: 'live-workflows',
      },
      { workspaceId: 'ws-1', surfaceId: 'workbench', context: makeContextHandle() },
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.workflow.published).toBe(false);
      expect(result.workflow.uid).toMatch(/^[a-z0-9]{8}$/);
      expect(result.workflow.path.startsWith('live-workflows/')).toBe(true);
    }
  });
});

describe('applyLiveWorkflowPublish', () => {
  it('emits one setField(published, true); the batch derives the resolver invalidation', async () => {
    mockCall.mockResolvedValue({ ok: true, outcomes: [] });
    const mirror = makeWorkflowMirror({ ...baseWorkflow, published: false });
    const result = await applyLiveWorkflowPublish('wflow001', {
      workspaceId: 'ws-1',
      surfaceId: 'workbench',
      mirror,
      context: makeContextHandle(),
    });
    expect(result.ok).toBe(true);
    expect(mockCall).toHaveBeenCalledTimes(1);
    const [type, payload] = mockCall.mock.calls[0];
    expect(type).toBe('oh.sync.apply');
    const batch = (payload as { batch: MutationBatch }).batch;
    expect(batch.mutations).toHaveLength(1);
    expect(batch.mutations[0].body).toMatchObject({
      kind: 'setField',
      type: LIVE_WORKFLOW_ENTITY_TYPE,
      id: 'wflow001',
      path: 'published',
      value: true,
    });
    expect(batch.mutations.flatMap(deriveSideEffectsForEnvelope).map((e) => e.kind)).toEqual([INVALIDATE_RESOLVER]);
  });

  it('returns not-found when the mirror has no entry', async () => {
    const mirror = makeWorkflowMirror(null);
    const result = await applyLiveWorkflowPublish('missing', {
      workspaceId: 'ws-1',
      surfaceId: 'workbench',
      mirror,
      context: makeContextHandle(),
    });
    expect(result).toEqual({ ok: false, reason: 'not-found' });
    expect(mockCall).not.toHaveBeenCalled();
  });
});

describe('applyLiveWorkflowSchedulePause', () => {
  const opts = (workflow: LiveWorkflow | null) => ({
    workspaceId: 'ws-1',
    surfaceId: 'workbench',
    mirror: makeWorkflowMirror(workflow),
    context: makeContextHandle(),
  });
  const sentBatch = (): MutationBatch => (mockCall.mock.calls[0][1] as { batch: MutationBatch }).batch;

  it('pauses by one setField of when, of its own: a published workflow is not unpublished', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(1_764_500_000_000);
    mockCall.mockResolvedValue({ ok: true, outcomes: [] });
    const result = await applyLiveWorkflowSchedulePause('wflow001', true, opts({ ...baseWorkflow, published: true }));
    expect(result).toEqual({ ok: true });
    expect(mockCall.mock.calls[0][0]).toBe('oh.sync.apply');
    expect(sentBatch().mutations.map((envelope) => envelope.body)).toEqual([
      {
        kind: 'setField',
        type: LIVE_WORKFLOW_ENTITY_TYPE,
        id: 'wflow001',
        path: 'schedulePausedAt',
        value: 1_764_500_000_000,
      },
    ]);
  });

  it('resumes by one unsetField of the same path', async () => {
    mockCall.mockResolvedValue({ ok: true, outcomes: [] });
    const paused = { ...baseWorkflow, published: true, schedulePausedAt: 1_764_500_000_000 };
    const result = await applyLiveWorkflowSchedulePause('wflow001', false, opts(paused));
    expect(result).toEqual({ ok: true });
    expect(sentBatch().mutations.map((envelope) => envelope.body)).toEqual([
      { kind: 'unsetField', type: LIVE_WORKFLOW_ENTITY_TYPE, id: 'wflow001', path: 'schedulePausedAt' },
    ]);
  });

  it('returns not-found when the mirror has no entry', async () => {
    expect(await applyLiveWorkflowSchedulePause('missing', true, opts(null))).toEqual({
      ok: false,
      reason: 'not-found',
    });
    expect(mockCall).not.toHaveBeenCalled();
  });
});

describe('applyLiveWorkflowUpdate auto-unpublish', () => {
  it('augments a published-workflow runtime edit with published: false in the same batch', async () => {
    mockCall.mockResolvedValue({ ok: true, outcomes: [] });
    const mirror = makeWorkflowMirror({ ...baseWorkflow, published: true });
    await applyLiveWorkflowUpdate(
      'wflow001',
      { enabled: false },
      { workspaceId: 'ws-1', surfaceId: 'workbench', mirror, context: makeContextHandle() },
    );
    const batch = (mockCall.mock.calls[0][1] as { batch: MutationBatch }).batch;
    const paths = batch.mutations.map((m) => (m.body as { path?: string }).path);
    expect(paths).toContain('enabled');
    expect(paths).toContain('published');
    const publishedSet = batch.mutations.find((m) => (m.body as { path?: string }).path === 'published');
    expect((publishedSet?.body as { value?: unknown }).value).toBe(false);
  });

  it('does NOT auto-unpublish on a metadata-only rename', async () => {
    // Regression: renaming a published workflow in the sidebar /
    // breadcrumb is cosmetic and must not drop it back to draft.
    mockCall.mockResolvedValue({ ok: true, outcomes: [] });
    const mirror = makeWorkflowMirror({ ...baseWorkflow, published: true });
    await applyLiveWorkflowUpdate(
      'wflow001',
      { name: 'Renamed' },
      { workspaceId: 'ws-1', surfaceId: 'workbench', mirror, context: makeContextHandle() },
    );
    const batch = (mockCall.mock.calls[0][1] as { batch: MutationBatch }).batch;
    const paths = batch.mutations.map((m) => (m.body as { path?: string }).path);
    expect(paths).toContain('name');
    expect(paths).not.toContain('published');
  });

  it('skips augmentation when the workflow is already a draft', async () => {
    mockCall.mockResolvedValue({ ok: true, outcomes: [] });
    const mirror = makeWorkflowMirror({ ...baseWorkflow, published: false });
    await applyLiveWorkflowUpdate(
      'wflow001',
      { enabled: false },
      { workspaceId: 'ws-1', surfaceId: 'workbench', mirror, context: makeContextHandle() },
    );
    const batch = (mockCall.mock.calls[0][1] as { batch: MutationBatch }).batch;
    expect(batch.mutations).toHaveLength(1);
  });

  it('respects an explicit published in updates (caller-controlled re-publish)', async () => {
    mockCall.mockResolvedValue({ ok: true, outcomes: [] });
    const mirror = makeWorkflowMirror({ ...baseWorkflow, published: true });
    await applyLiveWorkflowUpdate(
      'wflow001',
      { name: 'Renamed', published: true },
      { workspaceId: 'ws-1', surfaceId: 'workbench', mirror, context: makeContextHandle() },
    );
    const batch = (mockCall.mock.calls[0][1] as { batch: MutationBatch }).batch;
    const publishedSet = batch.mutations.find((m) => (m.body as { path?: string }).path === 'published');
    // Caller passed published: true, no auto-flip to false.
    expect((publishedSet?.body as { value?: unknown }).value).toBe(true);
  });
});

describe('applyLiveVariableCreate', () => {
  it('forces published: false regardless of payload', async () => {
    mockCall.mockResolvedValue({ ok: true, outcomes: [] });
    const result = await applyLiveVariableCreate(
      {
        liveVariable: { ...baseLv, published: true } as Omit<LiveVariable, 'uid' | 'path' | 'schemaVersion'>,
        parentPath: 'live-variables',
      },
      { workspaceId: 'ws-1', surfaceId: 'workbench', context: makeContextHandle() },
    );
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.liveVariable.published).toBe(false);
  });
});

describe('applyLiveVariablePublish', () => {
  it('emits one setField(published, true); the batch derives the resolver invalidation', async () => {
    mockCall.mockResolvedValue({ ok: true, outcomes: [] });
    const mirror = makeVariableMirror({ ...baseLv, published: false });
    const result = await applyLiveVariablePublish('lvxxxxx1', {
      workspaceId: 'ws-1',
      surfaceId: 'workbench',
      mirror,
      context: makeContextHandle(),
    });
    expect(result.ok).toBe(true);
    const [, payload] = mockCall.mock.calls[0];
    const batch = (payload as { batch: MutationBatch }).batch;
    expect(batch.mutations).toHaveLength(1);
    expect(batch.mutations[0].body).toMatchObject({
      kind: 'setField',
      type: LIVE_VARIABLE_ENTITY_TYPE,
      path: 'published',
      value: true,
    });
  });
});

describe('applyLiveVariableUpdate auto-unpublish', () => {
  it('augments a published-LV runtime edit with published: false', async () => {
    mockCall.mockResolvedValue({ ok: true, outcomes: [] });
    const mirror = makeVariableMirror({ ...baseLv, published: true });
    await applyLiveVariableUpdate(
      'lvxxxxx1',
      { enabled: false },
      { workspaceId: 'ws-1', surfaceId: 'workbench', mirror, context: makeContextHandle() },
    );
    const batch = (mockCall.mock.calls[0][1] as { batch: MutationBatch }).batch;
    const paths = batch.mutations.map((m) => (m.body as { path?: string }).path);
    expect(paths).toContain('enabled');
    expect(paths).toContain('published');
    const publishedSet = batch.mutations.find((m) => (m.body as { path?: string }).path === 'published');
    expect((publishedSet?.body as { value?: unknown }).value).toBe(false);
  });

  it('does NOT auto-unpublish on a metadata-only rename', async () => {
    // Regression: renaming a published LV is cosmetic and must not
    // drop it back to draft state.
    mockCall.mockResolvedValue({ ok: true, outcomes: [] });
    const mirror = makeVariableMirror({ ...baseLv, published: true });
    await applyLiveVariableUpdate(
      'lvxxxxx1',
      { name: 'newname' },
      { workspaceId: 'ws-1', surfaceId: 'workbench', mirror, context: makeContextHandle() },
    );
    const batch = (mockCall.mock.calls[0][1] as { batch: MutationBatch }).batch;
    const paths = batch.mutations.map((m) => (m.body as { path?: string }).path);
    expect(paths).toContain('name');
    expect(paths).not.toContain('published');
  });

  it('skips augmentation when the LV is already a draft', async () => {
    mockCall.mockResolvedValue({ ok: true, outcomes: [] });
    const mirror = makeVariableMirror({ ...baseLv, published: false });
    await applyLiveVariableUpdate(
      'lvxxxxx1',
      { enabled: false },
      { workspaceId: 'ws-1', surfaceId: 'workbench', mirror, context: makeContextHandle() },
    );
    const batch = (mockCall.mock.calls[0][1] as { batch: MutationBatch }).batch;
    expect(batch.mutations).toHaveLength(1);
  });
});

describe('applyLiveVariableOverride', () => {
  const opts = (lv: LiveVariable | null) => ({
    workspaceId: 'ws-1',
    surfaceId: 'workbench',
    mirror: makeVariableMirror(lv),
    context: makeContextHandle(),
  });
  const sentBatch = (): MutationBatch => (mockCall.mock.calls[0][1] as { batch: MutationBatch }).batch;

  it('sets by one setField of the whole override, of its own: a published LV is not unpublished', async () => {
    mockCall.mockResolvedValue({ ok: true, outcomes: [] });
    const published = { ...baseLv, published: true };
    const result = await applyLiveVariableOverride('lvxxxxx1', { value: 'typed' }, opts(published));
    expect(result).toEqual({ ok: true, liveVariable: { ...published, manualOverride: { value: 'typed' } } });
    expect(mockCall.mock.calls[0][0]).toBe('oh.sync.apply');
    expect(sentBatch().mutations.map((envelope) => envelope.body)).toEqual([
      {
        kind: 'setField',
        type: LIVE_VARIABLE_ENTITY_TYPE,
        id: 'lvxxxxx1',
        path: 'manualOverride',
        value: { value: 'typed' },
      },
    ]);
  });

  it('clears by one unsetField of the same path, and the LV stays published', async () => {
    mockCall.mockResolvedValue({ ok: true, outcomes: [] });
    const overridden = { ...baseLv, published: true, manualOverride: { value: 'typed' } };
    const result = await applyLiveVariableOverride('lvxxxxx1', null, opts(overridden));
    expect(result).toMatchObject({ ok: true, liveVariable: { published: true, manualOverride: undefined } });
    expect(sentBatch().mutations.map((envelope) => envelope.body)).toEqual([
      { kind: 'unsetField', type: LIVE_VARIABLE_ENTITY_TYPE, id: 'lvxxxxx1', path: 'manualOverride' },
    ]);
  });

  it('writes nothing where there is no override to clear', async () => {
    const published = { ...baseLv, published: true };
    expect(await applyLiveVariableOverride('lvxxxxx1', null, opts(published))).toEqual({
      ok: true,
      liveVariable: published,
    });
    expect(mockCall).not.toHaveBeenCalled();
  });

  it('returns not-found when the mirror has no entry', async () => {
    expect(await applyLiveVariableOverride('missing', { value: 'typed' }, opts(null))).toEqual({
      ok: false,
      reason: 'not-found',
    });
    expect(mockCall).not.toHaveBeenCalled();
  });
});

describe('applyLiveVariableDelete', () => {
  it('emits a delete envelope on the live-variable entity when the mirror has the entry', async () => {
    mockCall.mockResolvedValue({ ok: true, outcomes: [] });
    const mirror = makeVariableMirror({ ...baseLv, published: false });
    const result = await applyLiveVariableDelete('lvxxxxx1', {
      workspaceId: 'ws-1',
      surfaceId: 'workbench',
      mirror,
      context: makeContextHandle(),
    });
    expect(result).toEqual({ ok: true });
    const batch = (mockCall.mock.calls[0][1] as { batch: MutationBatch }).batch;
    expect(batch.mutations).toHaveLength(1);
    expect(batch.mutations[0].body).toMatchObject({
      kind: 'delete',
      type: LIVE_VARIABLE_ENTITY_TYPE,
      id: 'lvxxxxx1',
    });
  });

  it('returns not-found and does not fire the bridge when the mirror has no entry', async () => {
    const mirror = makeVariableMirror(null);
    const result = await applyLiveVariableDelete('missing', {
      workspaceId: 'ws-1',
      surfaceId: 'workbench',
      mirror,
      context: makeContextHandle(),
    });
    expect(result).toEqual({ ok: false, reason: 'not-found' });
    expect(mockCall).not.toHaveBeenCalled();
  });
});

describe('applyLiveWorkflowDelete', () => {
  it('emits a delete envelope on the live-workflow entity when the mirror has the entry', async () => {
    mockCall.mockResolvedValue({ ok: true, outcomes: [] });
    const mirror = makeWorkflowMirror({ ...baseWorkflow, published: false });
    const result = await applyLiveWorkflowDelete('wflow001', {
      workspaceId: 'ws-1',
      surfaceId: 'workbench',
      mirror,
      context: makeContextHandle(),
    });
    expect(result).toEqual({ ok: true });
    const batch = (mockCall.mock.calls[0][1] as { batch: MutationBatch }).batch;
    expect(batch.mutations).toHaveLength(1);
    expect(batch.mutations[0].body).toMatchObject({
      kind: 'delete',
      type: LIVE_WORKFLOW_ENTITY_TYPE,
      id: 'wflow001',
    });
  });

  it('returns not-found and does not fire the bridge when the mirror has no entry', async () => {
    const mirror = makeWorkflowMirror(null);
    const result = await applyLiveWorkflowDelete('missing', {
      workspaceId: 'ws-1',
      surfaceId: 'workbench',
      mirror,
      context: makeContextHandle(),
    });
    expect(result).toEqual({ ok: false, reason: 'not-found' });
    expect(mockCall).not.toHaveBeenCalled();
  });
});
