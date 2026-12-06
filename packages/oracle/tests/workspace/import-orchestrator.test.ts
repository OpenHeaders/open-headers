/**
 * Coverage for the host-neutral workspace-export import orchestrator
 * (`src/workspace/import-orchestrator/`).
 *
 * Drives an end-to-end import (target = current / new) against a
 * Map-backed `hostStorage` mock + a deterministic FIFO lock
 * runtime, then asserts:
 *   • Force-disable on Rule / LiveWorkflow / LiveVariable
 *   • Workspace metadata behavior (target=new uses export's name)
 *   • ImportReport persisted into the target's per-workspace ring
 *   • Same-workspace concurrent imports serialize on the lock
 *   • Different-workspace concurrent imports run in parallel
 *   • A request collection the import makes is held on the device
 *     before it lands (trust at arrival)
 */

import type { Mock } from '@openheaders/core/types';
import type { ImportPlan, WorkspaceExport } from '@openheaders/core/workspace-export';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { requestCollectionsPlanMakes } from '../../src/workspace/import-orchestrator/plan-helpers';

const { blobs } = vi.hoisted(() => ({ blobs: new Map<string, unknown>() }));

vi.mock('@openheaders/core/utils', async () => {
  const actual = await vi.importActual<typeof import('@openheaders/core/utils')>('@openheaders/core/utils');
  return {
    ...actual,
    logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
  };
});

vi.mock('@openheaders/oracle/workspace/extension-workspace-store', () => ({
  getActiveWorkspaceId: vi.fn(() => 'ws-active'),
  listWorkspaces: vi.fn(() => [{ id: 'ws-active', name: 'Active' }]),
  getWorkspace: vi.fn((id: string) =>
    id === 'ws-active'
      ? { id: 'ws-active', name: 'Active' }
      : id === 'ws-other'
        ? { id: 'ws-other', name: 'Other' }
        : null,
  ),
  createWorkspace: vi.fn(async (input: { name: string }) => ({
    id: `ws-new-${Math.random().toString(36).slice(2, 8)}`,
    name: input.name,
  })),
}));

vi.mock('@openheaders/oracle/entity/rule-store', () => ({
  hydrateFromStorage: vi.fn(async () => []),
  bridgeToSyncEngine: vi.fn(async () => undefined),
  bridgeCollectionSyncEngine: vi.fn(async () => undefined),
  bridgeFolderSyncEngine: vi.fn(async () => undefined),
}));
vi.mock('@openheaders/oracle/entity/request-store', () => ({
  hydrateFromStorage: vi.fn(async () => []),
  bridgeRequestSyncEngine: vi.fn(async () => undefined),
  bridgeRequestCollectionSyncEngine: vi.fn(async () => undefined),
  bridgeRequestFolderSyncEngine: vi.fn(async () => undefined),
}));
vi.mock('@openheaders/oracle/entity/template-store', () => ({
  hydrateTemplatesFromStorage: vi.fn(async () => []),
  bridgeTemplateSyncEngine: vi.fn(async () => undefined),
  bridgeTemplateCollectionSyncEngine: vi.fn(async () => undefined),
  bridgeTemplateFolderSyncEngine: vi.fn(async () => undefined),
}));
vi.mock('@openheaders/oracle/entity/environment-store', () => ({
  hydrateEnvironmentsFromStorage: vi.fn(async () => []),
  bridgeEnvironmentSyncEngine: vi.fn(async () => {}),
  bridgeVaultSyncEngine: vi.fn(async () => {}),
  bridgeWorkspaceVariablesSyncEngine: vi.fn(async () => {}),
}));
vi.mock('@openheaders/oracle/live/live-workflow-store', () => ({
  hydrateFromStorage: vi.fn(async () => []),
  bridgeLiveWorkflowSyncEngine: vi.fn(async () => {}),
}));
vi.mock('@openheaders/oracle/live/live-variable-store', () => ({
  hydrateFromStorage: vi.fn(async () => []),
  bridgeLiveVariableSyncEngine: vi.fn(async () => {}),
}));
vi.mock('@openheaders/oracle/entity/oauth-token-store', () => ({
  bridgeOAuthSyncEngine: vi.fn(async () => {}),
}));
vi.mock('@openheaders/oracle/entity/pause-markers-store', () => ({
  bridgePauseMarkersSyncEngine: vi.fn(async () => {}),
}));
vi.mock('@openheaders/oracle/entity/files-store', () => ({
  bridgeFilesSyncEngine: vi.fn(async () => {}),
}));
vi.mock('@openheaders/oracle/entity/import-reports-store', () => ({
  recordImportReport: vi.fn(async (report: unknown) => {
    const current = (blobs.get('oh.ws.ws-active.importReports') as unknown[]) ?? [];
    blobs.set('oh.ws.ws-active.importReports', [...current, report]);
  }),
}));
vi.mock('@openheaders/oracle/entity/request-scripts-review-store', () => ({
  markPendingScriptsReview: vi.fn(async (uids: readonly string[]) => {
    const key = 'oh.ws.ws-active.requestScriptsReviewPending';
    const current = ((blobs.get(key) as string[] | undefined) ?? []).slice();
    for (const uid of uids) if (!current.includes(uid)) current.push(uid);
    blobs.set(key, current);
  }),
  markPendingScriptsReviewForWorkspace: vi.fn(async (workspaceId: string, uids: readonly string[]) => {
    const key = `oh.ws.${workspaceId}.requestScriptsReviewPending`;
    const current = ((blobs.get(key) as string[] | undefined) ?? []).slice();
    for (const uid of uids) if (!current.includes(uid)) current.push(uid);
    blobs.set(key, current);
  }),
}));

vi.mock('@openheaders/oracle/storage', async () => {
  const actual = await vi.importActual<typeof import('@openheaders/oracle/storage')>('@openheaders/oracle/storage');
  return {
    ...actual,
    hostStorage: {
      get: vi.fn(async (key: { key: string }) => blobs.get(key.key)),
      getValidatedArray: vi.fn(async (key: { key: string }) => (blobs.get(key.key) as unknown[] | undefined) ?? []),
      getMany: vi.fn(async (specs: Record<string, { key: string }>) => {
        const out: Record<string, unknown> = {};
        for (const [name, spec] of Object.entries(specs)) out[name] = blobs.get(spec.key);
        return out;
      }),
      set: vi.fn(async (key: { key: string }, value: unknown) => {
        blobs.set(key.key, value);
      }),
      setMany: vi.fn(async (writes: ReadonlyArray<readonly [{ key: string }, unknown]>) => {
        for (const [spec, value] of writes) blobs.set(spec.key, value);
      }),
      remove: vi.fn(async (key: { key: string }) => {
        blobs.delete(key.key);
      }),
    },
  };
});

import { setLockRuntime } from '@openheaders/oracle/coordination';

class FifoLockRuntime {
  private queues = new Map<string, Array<() => void>>();
  private holders = new Set<string>();
  async request<T>(name: string, _options: unknown, callback: () => Promise<T> | T): Promise<T> {
    if (this.holders.has(name)) {
      await new Promise<void>((resolve) => {
        const q = this.queues.get(name) ?? [];
        q.push(resolve);
        this.queues.set(name, q);
      });
    }
    this.holders.add(name);
    try {
      return await callback();
    } finally {
      this.holders.delete(name);
      const q = this.queues.get(name);
      if (q && q.length > 0) q.shift()!();
    }
  }
}

let orchestrator: typeof import('../../src/workspace/import-orchestrator/index');

beforeEach(async () => {
  blobs.clear();
  setLockRuntime(new FifoLockRuntime());
  vi.resetModules();
  const { setOracleHostHooks } = await import('@openheaders/oracle/sync');
  setOracleHostHooks({
    getActiveWorkspaceId: () => 'ws-active',
    scheduleRuleEngineUpdate: vi.fn(),
    recordLog: vi.fn(),
  });
  orchestrator = await import('../../src/workspace/import-orchestrator/index');
});

afterEach(() => {
  vi.clearAllMocks();
});

// ── Fixtures ──────────────────────────────────────────────────────

function makeExport(overrides: Partial<WorkspaceExport> = {}): WorkspaceExport {
  return {
    schemaVersion: 5,
    kind: 'workspace-export',
    exportFormatVersion: 1,
    exportId: 'e8a1b2c3',
    exportedAt: '2026-04-27T18:30:00.000Z',
    source: { app: 'extension', appVersion: '5.0.4', platform: 'chrome', workspaceLabel: 'My WS' },
    scope: 'workspace',
    workspace: { uid: 'wuid0001', name: 'Imported WS' },
    entities: {
      collections: [],
      folders: [],
      rules: [
        {
          schemaVersion: 5,
          uid: 'rul00001',
          path: 'rules/auth-col/auth-rul00001',
          name: 'Auth',
          type: 'header',
          enabled: true,
          conditions: [],
          action: { requestHeaders: [], responseHeaders: [] },
        },
      ],
      requests: [],
      templates: [],
      environments: [],
      workspaceVars: { schemaVersion: 5, variables: [] },
      liveWorkflows: [],
      liveVariables: [],
      specs: [],
    },
    meta: {
      redactions: { vault: 'omitted', liveCache: 'omitted', oauthTokens: 'omitted', totpCooldowns: 'omitted' },
      counts: {
        rules: 1,
        requests: 0,
        environments: 0,
        liveWorkflows: 0,
        liveVariables: 0,
        templates: 0,
        secrets: 0,
        specs: 0,
      },
    },
    ...overrides,
  } as WorkspaceExport;
}

// ── Tests ─────────────────────────────────────────────────────────

describe('importWorkspace', () => {
  it('forces Rule.enabled = false on import (no trustExport)', async () => {
    const result = await orchestrator.importWorkspace({
      incoming: makeExport(),
      strategies: {},
      target: { mode: 'current' },
      sourceHash: 'sha256:deadbeef',
    });

    expect(result.targetWorkspaceId).toBe('ws-active');
    const stored = blobs.get('oh.ws.ws-active.rules') as Array<{ enabled: boolean }>;
    expect(stored).toHaveLength(1);
    expect(stored[0].enabled).toBe(false);
  });

  it('preserves Rule.enabled when trustExport=true', async () => {
    await orchestrator.importWorkspace({
      incoming: makeExport(),
      strategies: {},
      trustExport: true,
      target: { mode: 'current' },
      sourceHash: 'sha256:deadbeef',
    });
    const stored = blobs.get('oh.ws.ws-active.rules') as Array<{ enabled: boolean }>;
    expect(stored[0].enabled).toBe(true);
  });

  it('persists a workspace-export ImportReport with the required arm fields', async () => {
    await orchestrator.importWorkspace({
      incoming: makeExport(),
      strategies: {},
      target: { mode: 'current' },
      sourceHash: 'sha256:deadbeef',
    });
    const ring = blobs.get('oh.ws.ws-active.importReports') as Array<{
      source: string;
      exportId: string;
      sourceWorkspaceLabel: string;
      sourceAppVersion: string;
      targetMode: string;
    }>;
    expect(ring).toHaveLength(1);
    expect(ring[0].source).toBe('workspace-export');
    expect(ring[0].exportId).toBe('e8a1b2c3');
    expect(ring[0].sourceWorkspaceLabel).toBe('My WS');
    expect(ring[0].sourceAppVersion).toBe('5.0.4');
    expect(ring[0].targetMode).toBe('current');
  });

  it('does not leak into other workspaces under target=current', async () => {
    blobs.set('oh.ws.ws-other.rules', [
      {
        schemaVersion: 5,
        uid: 'rul99999',
        path: 'rules/other/r-rul99999',
        name: 'Other',
        type: 'header',
        enabled: true,
        conditions: [],
        action: { requestHeaders: [], responseHeaders: [] },
      },
    ]);
    await orchestrator.importWorkspace({
      incoming: makeExport(),
      strategies: {},
      target: { mode: 'current' },
      sourceHash: 'sha256:abc',
    });
    const otherRules = blobs.get('oh.ws.ws-other.rules') as Array<{ uid: string; enabled: boolean }>;
    expect(otherRules).toHaveLength(1);
    expect(otherRules[0].uid).toBe('rul99999');
    expect(otherRules[0].enabled).toBe(true);
  });

  it('creates a fresh workspace under target=new and writes there', async () => {
    const result = await orchestrator.importWorkspace({
      incoming: makeExport(),
      strategies: {},
      target: { mode: 'new' },
      sourceHash: 'sha256:fresh',
    });
    expect(result.targetWorkspaceId).toMatch(/^ws-new-/);
    const newKey = `oh.ws.${result.targetWorkspaceId}.rules`;
    expect(blobs.has(newKey)).toBe(true);
    expect(blobs.has('oh.ws.ws-active.rules')).toBe(false);
  });
});

describe('importWorkspace — locking', () => {
  it('serializes concurrent imports into the same workspace', async () => {
    const order: string[] = [];
    const a = orchestrator
      .importWorkspace({
        incoming: makeExport({ exportId: 'aaaaaaaa' }),
        strategies: {},
        target: { mode: 'current' },
        sourceHash: 'sha256:a',
      })
      .then(() => order.push('a'));
    const b = orchestrator
      .importWorkspace({
        incoming: makeExport({ exportId: 'bbbbbbbb' }),
        strategies: {},
        target: { mode: 'current' },
        sourceHash: 'sha256:b',
      })
      .then(() => order.push('b'));
    await Promise.all([a, b]);
    // Both completed; the two-import sequence ran via the same lock (FIFO).
    expect(order).toHaveLength(2);
    const ring = blobs.get('oh.ws.ws-active.importReports') as unknown[];
    expect(ring).toHaveLength(2);
  });

  it('runs concurrent imports into different workspaces in parallel', async () => {
    const a = orchestrator.importWorkspace({
      incoming: makeExport(),
      strategies: {},
      target: { mode: 'current' },
      sourceHash: 'sha256:a',
    });
    const b = orchestrator.importWorkspace({
      incoming: makeExport(),
      strategies: {},
      target: { mode: 'picked', workspaceId: 'ws-other' },
      sourceHash: 'sha256:b',
    });
    const [ra, rb] = await Promise.all([a, b]);
    expect(ra.targetWorkspaceId).toBe('ws-active');
    expect(rb.targetWorkspaceId).toBe('ws-other');
    expect(blobs.get('oh.ws.ws-active.rules')).toBeDefined();
    expect(blobs.get('oh.ws.ws-other.rules')).toBeDefined();
  });
});

describe('importWorkspace — scripts review pending set', () => {
  function makeRequest(uid: string, opts: { pre?: string; post?: string } = {}) {
    return {
      schemaVersion: 5 as const,
      uid,
      path: `requests/api-col/req-${uid}`,
      name: `Request ${uid}`,
      method: 'GET' as const,
      url: 'https://api.openheaders.io/ping',
      headers: [],
      params: [],
      auth: { type: 'none' as const },
      body: { type: 'none' as const },
      ...(opts.pre !== undefined ? { preRequestScript: opts.pre } : {}),
      ...(opts.post !== undefined ? { postResponseScript: opts.post } : {}),
    };
  }

  function makeExportWithRequests(requests: ReturnType<typeof makeRequest>[]): WorkspaceExport {
    return makeExport({
      entities: {
        collections: [],
        folders: [],
        rules: [],
        requests,
        templates: [],
        environments: [],
        workspaceVars: { schemaVersion: 5, variables: [] },
        liveWorkflows: [],
        liveVariables: [],
        specs: [],
      },
      meta: {
        redactions: { vault: 'omitted', liveCache: 'omitted', oauthTokens: 'omitted', totpCooldowns: 'omitted' },
        counts: {
          rules: 0,
          requests: requests.length,
          environments: 0,
          liveWorkflows: 0,
          liveVariables: 0,
          templates: 0,
          secrets: 0,
          specs: 0,
        },
      },
    } as Partial<WorkspaceExport>);
  }

  it('marks imported requests with scripts; ignores requests without scripts', async () => {
    await orchestrator.importWorkspace({
      incoming: makeExportWithRequests([
        makeRequest('req00001', { pre: 'console.log("hi")' }),
        makeRequest('req00002', { post: 'return ctx;' }),
        makeRequest('req00003'),
      ]),
      strategies: {},
      target: { mode: 'current' },
      sourceHash: 'sha256:scripts',
    });
    // No-collision creates regenerate uids via the importer's tree-aware
    // new-uid path, so the persisted set carries the *new* uids — which
    // is correct, since those are what the renderer references too.
    const pending = blobs.get('oh.ws.ws-active.requestScriptsReviewPending') as string[];
    const persisted = blobs.get('oh.ws.ws-active.requests') as Array<{
      uid: string;
      preRequestScript?: string;
      postResponseScript?: string;
    }>;
    const expectedPending = persisted
      .filter(
        (r) =>
          (r.preRequestScript && r.preRequestScript.length > 0) ||
          (r.postResponseScript && r.postResponseScript.length > 0),
      )
      .map((r) => r.uid);
    expect(pending.sort()).toEqual(expectedPending.sort());
    expect(pending).toHaveLength(2);
  });

  it('does not mark anything when stripScripts removes the source', async () => {
    await orchestrator.importWorkspace({
      incoming: makeExportWithRequests([makeRequest('req00010', { pre: 'console.log("x")' })]),
      strategies: {},
      stripScripts: true,
      target: { mode: 'current' },
      sourceHash: 'sha256:strip',
    });
    expect(blobs.get('oh.ws.ws-active.requestScriptsReviewPending')).toBeUndefined();
  });

  it('writes the pending set to the target workspace key when target ≠ active', async () => {
    await orchestrator.importWorkspace({
      incoming: makeExportWithRequests([makeRequest('req00020', { pre: 'noop()' })]),
      strategies: {},
      target: { mode: 'picked', workspaceId: 'ws-other' },
      sourceHash: 'sha256:other',
    });
    const persisted = blobs.get('oh.ws.ws-other.requests') as Array<{ uid: string }>;
    expect(persisted).toHaveLength(1);
    expect(blobs.get('oh.ws.ws-other.requestScriptsReviewPending')).toEqual([persisted[0].uid]);
    expect(blobs.get('oh.ws.ws-active.requestScriptsReviewPending')).toBeUndefined();
  });
});

describe('importWorkspace — quota pre-check (best-effort, warn-only)', () => {
  it('logs a warning and continues when the estimated plan exceeds the quota headroom', async () => {
    const { logger } = await import('@openheaders/core/utils');
    // A 4 MB inline script in one request blows past the 4.5 MB headroom
    // when combined with any envelope overhead. The orchestrator should
    // warn but still write — pre-check is a UX hint, not a guard
    // (design §5.3 step 2).
    const huge = 'x'.repeat(5 * 1024 * 1024);
    const incoming = makeExport({
      entities: {
        collections: [],
        folders: [],
        rules: [],
        requests: [
          {
            schemaVersion: 5,
            uid: 'req99999',
            path: 'requests/api-col/req99999',
            name: 'Big',
            method: 'POST',
            url: 'https://api.openheaders.io/upload',
            headers: [],
            params: [],
            auth: { type: 'none' },
            body: { type: 'text', content: huge },
          },
        ],
        templates: [],
        environments: [],
        workspaceVars: { schemaVersion: 5, variables: [] },
        liveWorkflows: [],
        liveVariables: [],
        specs: [],
      },
      meta: {
        redactions: { vault: 'omitted', liveCache: 'omitted', oauthTokens: 'omitted', totpCooldowns: 'omitted' },
        counts: {
          rules: 0,
          requests: 1,
          environments: 0,
          liveWorkflows: 0,
          liveVariables: 0,
          templates: 0,
          secrets: 0,
          specs: 0,
        },
      },
    } as Partial<WorkspaceExport>);

    const result = await orchestrator.importWorkspace({
      incoming,
      strategies: {},
      target: { mode: 'current' },
      sourceHash: 'sha256:huge',
    });

    expect(result.targetWorkspaceId).toBe('ws-active');
    // Write still succeeded — the partial-success contract says we never
    // roll back, and the pre-check doesn't block writes.
    expect(blobs.get('oh.ws.ws-active.requests')).toBeDefined();
    // Warning surfaced for the operator log.
    const warned = (logger.warn as ReturnType<typeof vi.fn>).mock.calls.some((call) =>
      String(call[1] ?? '').includes('exceeds best-effort quota headroom'),
    );
    expect(warned).toBe(true);
  });

  it('does not warn when the plan fits comfortably under the headroom', async () => {
    const { logger } = await import('@openheaders/core/utils');
    await orchestrator.importWorkspace({
      incoming: makeExport(),
      strategies: {},
      target: { mode: 'current' },
      sourceHash: 'sha256:tiny',
    });
    const warned = (logger.warn as ReturnType<typeof vi.fn>).mock.calls.some((call) =>
      String(call[1] ?? '').includes('exceeds best-effort quota headroom'),
    );
    expect(warned).toBe(false);
  });
});

describe('previewWorkspaceImport', () => {
  it('returns a diff + missing-deps + snapshot hash for target=current', async () => {
    const res = await orchestrator.previewWorkspaceImport({
      incoming: makeExport(),
      target: { mode: 'current' },
    });
    expect(res.targetWorkspaceId).toBe('ws-active');
    expect(res.diff.rules).toHaveLength(1);
    expect(res.diff.rules[0]?.state).toBe('no-collision');
    expect(res.snapshotHash).toMatch(/^[0-9a-f]{64}$/);
    // Empty target means no missing-deps walk for the trivial export.
    expect(res.missingDeps).toEqual([]);
  });

  it('returns null targetWorkspaceId for target=new (everything is new)', async () => {
    const res = await orchestrator.previewWorkspaceImport({
      incoming: makeExport(),
      target: { mode: 'new' },
    });
    expect(res.targetWorkspaceId).toBeNull();
    expect(res.diff.rules[0]?.state).toBe('no-collision');
  });

  it('snapshot hash changes when target storage changes (concurrent-edit signal)', async () => {
    const before = await orchestrator.previewWorkspaceImport({
      incoming: makeExport(),
      target: { mode: 'current' },
    });
    // Simulate a concurrent edit landing the same uid.
    blobs.set('oh.ws.ws-active.rules', [
      {
        schemaVersion: 5,
        uid: 'rul00001',
        path: 'rules/auth-col/auth-rul00001',
        name: 'Auth (local)',
        type: 'header',
        enabled: true,
        conditions: [],
        action: { requestHeaders: [], responseHeaders: [] },
      },
    ]);
    const after = await orchestrator.previewWorkspaceImport({
      incoming: makeExport(),
      target: { mode: 'current' },
    });
    expect(after.snapshotHash).not.toBe(before.snapshotHash);
    expect(after.diff.rules[0]?.state).toBe('collision-uid');
  });

  it('does not write to storage during preview', async () => {
    await orchestrator.previewWorkspaceImport({
      incoming: makeExport(),
      target: { mode: 'current' },
    });
    expect(blobs.get('oh.ws.ws-active.rules')).toBeUndefined();
    expect(blobs.get('oh.ws.ws-active.importReports')).toBeUndefined();
  });
});

describe('importWorkspace — local-mutation emission (resident sync service)', () => {
  async function initService(): Promise<{
    events: Array<{ applyOrigin?: string; envelope: { body: { kind: string; type: string } } }>;
  }> {
    const events: Array<{ applyOrigin?: string; envelope: { body: { kind: string; type: string } } }> = [];
    const { setOracleHostHooks } = await import('@openheaders/oracle/sync');
    setOracleHostHooks({
      getActiveWorkspaceId: () => 'ws-active',
      scheduleRuleEngineUpdate: vi.fn(),
      recordLog: vi.fn(),
      broadcastSyncEvent: (event) => events.push(event as unknown as (typeof events)[number]),
    });
    const service = await import('@openheaders/oracle/sync/service');
    service.__initSyncServiceForTests('ws-active');
    const svc = service.getOrCreateWorkspaceService('ws-active');
    await svc.hydrated;
    service.releaseWorkspaceService('ws-active');
    return { events };
  }

  it('applies the plan as LOCAL batches through the oracle instead of setMany', async () => {
    const { events } = await initService();
    await orchestrator.importWorkspace({
      incoming: makeExport(),
      strategies: {},
      target: { mode: 'current' },
      sourceHash: 'sha256:emit',
    });

    const { hostStorage } = await import('@openheaders/oracle/storage');
    expect((hostStorage.setMany as ReturnType<typeof vi.fn>).mock.calls).toHaveLength(0);

    // The imported rule materialized through the oracle, force-disabled.
    const service = await import('@openheaders/oracle/sync/service');
    const oracle = service.getOracleForCurrentWorkspace();
    const rules = oracle!.materializeAll().filter((m) => m.type === 'rule');
    expect(rules).toHaveLength(1);
    expect((rules[0].data as { enabled: boolean }).enabled).toBe(false);

    // Every emission envelope crossed the broadcast as a LOCAL apply —
    // the property the outbound mutation plane forwards on.
    const localEvents = events.filter((e) => e.applyOrigin === 'local');
    expect(localEvents.length).toBeGreaterThan(0);
    expect(events.some((e) => e.envelope.body.kind === 'create' && e.applyOrigin === 'local')).toBe(true);

    // The rule cache's broadcast-driven projection persisted the array.
    const stored = blobs.get('oh.ws.ws-active.rules') as Array<{ enabled: boolean }>;
    expect(stored).toHaveLength(1);
    expect(stored[0].enabled).toBe(false);
  });

  it('update collisions converge set members without duplicates', async () => {
    const targetRule = {
      schemaVersion: 5,
      uid: 'rul00001',
      path: 'rules/auth-col/auth-rul00001',
      name: 'Auth',
      type: 'header' as const,
      enabled: true,
      conditions: [
        { uid: 'cond0001', type: 'url-filter', values: ['openheaders.io'] },
        { uid: 'cond0002', type: 'url-filter', values: ['app.openheaders.io'] },
      ],
      action: { requestHeaders: [], responseHeaders: [] },
    };
    blobs.set('oh.ws.ws-active.rules', [targetRule]);
    await initService();

    const incomingRule = {
      ...targetRule,
      name: 'Auth (imported)',
      conditions: [
        { uid: 'cond0001', type: 'url-filter', values: ['api.openheaders.io'] },
        { uid: 'cond0003', type: 'url-regex', values: ['https://openheaders\\.io/x'] },
      ],
    };
    await orchestrator.importWorkspace({
      incoming: makeExport({
        entities: { ...makeExport().entities, rules: [incomingRule] },
      } as Partial<WorkspaceExport>),
      strategies: { rules: { rul00001: 'update' } },
      target: { mode: 'current' },
      sourceHash: 'sha256:emit-update',
    });

    const service = await import('@openheaders/oracle/sync/service');
    const oracle = service.getOracleForCurrentWorkspace();
    const rule = oracle!.materializeAll().find((m) => m.type === 'rule' && m.id === 'rul00001');
    const data = rule!.data as { name: string; enabled: boolean; conditions: Array<{ uid: string; values: string[] }> };
    expect(data.name).toBe('Auth (imported)');
    expect(data.enabled).toBe(false);
    expect(data.conditions.map((c) => c.uid).sort()).toEqual(['cond0001', 'cond0003']);
    expect(data.conditions.find((c) => c.uid === 'cond0001')?.values).toEqual(['api.openheaders.io']);

    // Cache persistence carries the converged view back to storage.
    const stored = blobs.get('oh.ws.ws-active.rules') as Array<{
      uid: string;
      conditions: Array<{ uid: string }>;
    }>;
    expect(stored).toHaveLength(1);
    expect(stored[0].conditions.map((c) => c.uid).sort()).toEqual(['cond0001', 'cond0003']);
  });

  it('mode=new materializes the fresh workspace service and EMITS (S25 — content must reach the wire)', async () => {
    const { events } = await initService();
    const result = await orchestrator.importWorkspace({
      incoming: makeExport(),
      strategies: {},
      target: { mode: 'new' },
      sourceHash: 'sha256:emit-new',
    });
    expect(result.targetWorkspaceId).toMatch(/^ws-new-/);

    // Emission replaced the wholesale storage write — the fresh
    // workspace's content is real LOCAL mutations the outbound plane
    // can forward, not sync-invisible storage blobs.
    const { hostStorage } = await import('@openheaders/oracle/storage');
    expect((hostStorage.setMany as ReturnType<typeof vi.fn>).mock.calls).toHaveLength(0);
    expect(events.some((e) => e.envelope.body.kind === 'create' && e.applyOrigin === 'local')).toBe(true);

    // The per-family cache projection persisted the new workspace's key.
    const stored = blobs.get(`oh.ws.${result.targetWorkspaceId}.rules`) as Array<{ enabled: boolean }>;
    expect(stored).toHaveLength(1);
    expect(stored[0].enabled).toBe(false);
  });

  it('mode=new passes the org choice through to the workspace mint', async () => {
    await initService();
    const { createWorkspace } = await import('@openheaders/oracle/workspace/extension-workspace-store');
    await orchestrator.importWorkspace({
      incoming: makeExport(),
      strategies: {},
      target: { mode: 'new', orgId: '01900000-0000-7000-8000-00000000c0de' },
      sourceHash: 'sha256:emit-new-org',
    });
    const calls = (createWorkspace as ReturnType<typeof vi.fn>).mock.calls;
    expect(calls.at(-1)?.[0]).toMatchObject({ orgId: '01900000-0000-7000-8000-00000000c0de' });

    // Absent orgId keeps the store's own default (home Org) — the input
    // simply omits the key.
    await orchestrator.importWorkspace({
      incoming: makeExport(),
      strategies: {},
      target: { mode: 'new' },
      sourceHash: 'sha256:emit-new-home',
    });
    expect(calls.at(-1)?.[0]).not.toHaveProperty('orgId');
  });
});

describe('importWorkspace — mocks', () => {
  const mock: Mock = {
    schemaVersion: 5,
    uid: 'mock0001',
    path: 'mocks/notes-mock0001',
    name: 'Notes',
    key: 'notes',
    port: 8141,
    allowedOrigins: ['https://openheaders.io'],
    routes: [
      { uid: 'list0001', kind: 'list', path: '/notes', seedRows: '[{"id":"1","title":"Buy milk"}]' },
      {
        uid: 'route001',
        kind: 'answers',
        method: 'GET',
        path: '/notes/:id',
        answers: [{ uid: 'answer01', name: 'Otherwise', when: [], status: 200, headers: [], body: '{}' }],
      },
    ],
  };
  const withMocks = (mocks: Mock[]): WorkspaceExport =>
    makeExport({ entities: { ...makeExport().entities, rules: [], mocks } } as Partial<WorkspaceExport>);

  async function initService(): Promise<void> {
    const service = await import('@openheaders/oracle/sync/service');
    service.__initSyncServiceForTests('ws-active');
    const svc = service.getOrCreateWorkspaceService('ws-active');
    await svc.hydrated;
    service.releaseWorkspaceService('ws-active');
  }

  it('the preview names a mock, and one held under the same uid as a collision', async () => {
    const fresh = await orchestrator.previewWorkspaceImport({
      incoming: withMocks([mock]),
      target: { mode: 'current' },
    });
    expect(fresh.diff.mocks.map((e) => [e.entity.uid, e.state])).toEqual([['mock0001', 'no-collision']]);

    blobs.set('oh.ws.ws-active.mocks', [{ ...mock, name: 'Notes (local)' }]);
    const held = await orchestrator.previewWorkspaceImport({
      incoming: withMocks([mock]),
      target: { mode: 'current' },
    });
    expect(held.diff.mocks[0]?.state).toBe('collision-uid');
    expect(held.snapshotHash).not.toBe(fresh.snapshotHash);
  });

  it('with no sync service, a mock is written beside the ones held, under a fresh uid', async () => {
    const held: Mock = { ...mock, uid: 'mock0009', name: 'Tasks', path: 'mocks/tasks-mock0009', key: 'tasks' };
    blobs.set('oh.ws.ws-active.mocks', [held]);
    const result = await orchestrator.importWorkspace({
      incoming: withMocks([mock]),
      strategies: {},
      target: { mode: 'current' },
      sourceHash: 'sha256:mock',
    });

    const stored = blobs.get('oh.ws.ws-active.mocks') as Mock[];
    expect(stored).toHaveLength(2);
    expect(stored[0]).toEqual(held);
    const landed = stored[1];
    expect(landed.uid).not.toBe('mock0001');
    expect(landed).toEqual({ ...mock, uid: landed.uid, path: `mocks/notes-${landed.uid}` });
    expect(result.report.summary.imported).toBe(1);
    expect(result.report.perEntityStrategies).toEqual({ [`mocks:${landed.uid}`]: 'new-uid' });
  });

  it('a file with no mocks key leaves the mocks held as they are', async () => {
    blobs.set('oh.ws.ws-active.mocks', [mock]);
    await orchestrator.importWorkspace({
      incoming: makeExport(),
      strategies: {},
      target: { mode: 'current' },
      sourceHash: 'sha256:no-mocks',
    });
    expect(blobs.get('oh.ws.ws-active.mocks')).toEqual([mock]);
  });

  it('through the sync service a mock lands whole as a local write and its cache stores it', async () => {
    await initService();
    await orchestrator.importWorkspace({
      incoming: withMocks([mock]),
      strategies: {},
      target: { mode: 'current' },
      sourceHash: 'sha256:mock-emit',
    });

    const { hostStorage } = await import('@openheaders/oracle/storage');
    expect((hostStorage.setMany as ReturnType<typeof vi.fn>).mock.calls).toHaveLength(0);
    const service = await import('@openheaders/oracle/sync/service');
    const held = service
      .getOracleForCurrentWorkspace()!
      .materializeAll()
      .filter((m) => m.type === 'mock');
    expect(held).toHaveLength(1);
    const landed = held[0].data as Mock;
    expect(landed).toEqual({ ...mock, uid: landed.uid, path: `mocks/notes-${landed.uid}` });
    expect(blobs.get('oh.ws.ws-active.mocks')).toEqual([landed]);
  });

  it('an update of a held mock replaces the changed route and adds the new one, none twice', async () => {
    blobs.set('oh.ws.ws-active.mocks', [mock]);
    await initService();
    const incoming: Mock = {
      ...mock,
      name: 'Notes v2',
      routes: [
        mock.routes[0],
        {
          uid: 'route001',
          kind: 'answers',
          method: 'GET',
          path: '/notes/:id',
          answers: [{ uid: 'answer01', name: 'Otherwise', when: [], status: 404, headers: [], body: '' }],
        },
        { uid: 'route002', kind: 'answers', method: 'DELETE', path: '/notes/:id', answers: [] },
      ],
    };
    await orchestrator.importWorkspace({
      incoming: withMocks([incoming]),
      strategies: { mocks: { mock0001: 'update' } },
      target: { mode: 'current' },
      sourceHash: 'sha256:mock-update',
    });

    const service = await import('@openheaders/oracle/sync/service');
    const held = service
      .getOracleForCurrentWorkspace()!
      .materializeAll()
      .filter((m) => m.type === 'mock');
    expect(held.map((m) => m.data)).toEqual([incoming]);
    expect(blobs.get('oh.ws.ws-active.mocks')).toEqual([incoming]);
  });
});

describe('importWorkspace — the rules file', () => {
  const HOUSE = 'extends: spectral:oas\nrules:\n  info-contact: off\n';
  const STRICTER = 'extends: spectral:oas\nrules:\n  info-contact: error\n';
  const KEY = 'oh.ws.ws-active.specRules';
  const withRules = (text: string): WorkspaceExport =>
    makeExport({ entities: { ...makeExport().entities, rules: [], specRules: { text } } } as Partial<WorkspaceExport>);
  const importInto = (incoming: WorkspaceExport, strategies: { specRules?: 'replace' | 'skip' } = {}) =>
    orchestrator.importWorkspace({ incoming, strategies, target: { mode: 'current' }, sourceHash: 'sha256:rules' });

  async function initService(): Promise<void> {
    const service = await import('@openheaders/oracle/sync/service');
    service.__initSyncServiceForTests('ws-active');
    const svc = service.getOrCreateWorkspaceService('ws-active');
    await svc.hydrated;
    service.releaseWorkspaceService('ws-active');
  }

  async function heldText(): Promise<unknown> {
    const service = await import('@openheaders/oracle/sync/service');
    const held = service
      .getOracleForCurrentWorkspace()!
      .materializeAll()
      .filter((m) => m.type === 'spec-rules');
    return held.map((m) => m.data);
  }

  it('the preview says whether the workspace has one, and its hash follows', async () => {
    const fresh = await orchestrator.previewWorkspaceImport({
      incoming: withRules(HOUSE),
      target: { mode: 'current' },
    });
    expect(fresh.diff.specRules).toMatchObject({ state: 'no-collision', defaultStrategy: 'replace' });

    blobs.set(KEY, { text: STRICTER });
    const held = await orchestrator.previewWorkspaceImport({ incoming: withRules(HOUSE), target: { mode: 'current' } });
    expect(held.diff.specRules).toMatchObject({
      state: 'collision-name',
      defaultStrategy: 'skip',
      target: { text: STRICTER },
    });
    expect(held.snapshotHash).not.toBe(fresh.snapshotHash);
  });

  it('with no sync service, it is written into a workspace that has none, and kept as the next import’s ancestor', async () => {
    await importInto(withRules(HOUSE));
    expect(blobs.get(KEY)).toEqual({ text: HOUSE });
    const snaps = blobs.get('oh.ws.ws-active.lastImportedSnapshots') as Record<string, string>;
    expect(snaps['__singleton.specRules__']).toBe(HOUSE);
  });

  it("with no sync service, a workspace's own stays unless the person takes the incoming one", async () => {
    blobs.set(KEY, { text: HOUSE });
    await importInto(withRules(STRICTER));
    expect(blobs.get(KEY)).toEqual({ text: HOUSE });
    const snaps = blobs.get('oh.ws.ws-active.lastImportedSnapshots') as Record<string, string>;
    expect(snaps).not.toHaveProperty('__singleton.specRules__');

    await importInto(withRules(STRICTER), { specRules: 'replace' });
    expect(blobs.get(KEY)).toEqual({ text: STRICTER });
  });

  it('a file with no rules file leaves the one held as it is', async () => {
    blobs.set(KEY, { text: HOUSE });
    await importInto(makeExport());
    expect(blobs.get(KEY)).toEqual({ text: HOUSE });
  });

  it('through the sync service it lands as a local write and its cache stores it', async () => {
    await initService();
    await importInto(withRules(HOUSE));

    const { hostStorage } = await import('@openheaders/oracle/storage');
    expect((hostStorage.setMany as ReturnType<typeof vi.fn>).mock.calls).toHaveLength(0);
    expect(await heldText()).toEqual([{ text: HOUSE }]);
    expect(blobs.get(KEY)).toEqual({ text: HOUSE });
  });

  it('through the sync service a taken text replaces the one held', async () => {
    await initService();
    await importInto(withRules(HOUSE));

    await importInto(withRules(STRICTER));
    expect(await heldText()).toEqual([{ text: HOUSE }]);

    await importInto(withRules(STRICTER), { specRules: 'replace' });
    expect(await heldText()).toEqual([{ text: STRICTER }]);
    expect(blobs.get(KEY)).toEqual({ text: STRICTER });
  });
});

describe('importWorkspace — lastImportedSnapshots', () => {
  it('persists per-uid snapshots after a successful import', async () => {
    await orchestrator.importWorkspace({
      incoming: makeExport(),
      strategies: {},
      target: { mode: 'current' },
      sourceHash: 'sha256:snap-1',
    });
    const snaps = blobs.get('oh.ws.ws-active.lastImportedSnapshots') as Record<string, string>;
    expect(snaps).toBeDefined();
    // new-uid is the default for no-collision creates (importer.ts:281),
    // so the imported rule lands at a fresh uid — find it by inspecting
    // the persisted rules array.
    const stored = blobs.get('oh.ws.ws-active.rules') as Array<{ uid: string }>;
    expect(stored).toHaveLength(1);
    const uid = stored[0].uid;
    expect(typeof snaps[uid]).toBe('string');
    expect(snaps[uid]).toContain(`uid: ${uid}`);
    expect(snaps[uid]).toContain('name: Auth');
  });

  it('records a workspaceVars singleton snapshot under the synthetic uid', async () => {
    await orchestrator.importWorkspace({
      incoming: makeExport({
        entities: {
          ...makeExport().entities,
          workspaceVars: {
            schemaVersion: 5,
            variables: [{ uid: 'var00001', name: 'API_BASE', value: 'https://api.openheaders.io', type: 'default' }],
          },
        },
      }),
      strategies: {},
      target: { mode: 'current' },
      sourceHash: 'sha256:snap-singleton',
    });
    const snaps = blobs.get('oh.ws.ws-active.lastImportedSnapshots') as Record<string, string>;
    const ws = snaps['__singleton.workspaceVars__'];
    expect(typeof ws).toBe('string');
    expect(ws).toContain('API_BASE');
  });

  it('preserves prior snapshots for uids not touched by the new import', async () => {
    blobs.set('oh.ws.ws-active.lastImportedSnapshots', { 'old-uid-1234': 'prior:yaml\n' });
    await orchestrator.importWorkspace({
      incoming: makeExport(),
      strategies: {},
      target: { mode: 'current' },
      sourceHash: 'sha256:snap-merge',
    });
    const snaps = blobs.get('oh.ws.ws-active.lastImportedSnapshots') as Record<string, string>;
    expect(snaps['old-uid-1234']).toBe('prior:yaml\n');
    const stored = blobs.get('oh.ws.ws-active.rules') as Array<{ uid: string }>;
    expect(snaps[stored[0].uid]).toBeDefined();
  });
});

// A request collection an import MAKES is held on this device until the
// person trusts it; the mark is written before anything of it lands.
describe('importWorkspace — trust at arrival', () => {
  const aCollection = (uid: string, tree: 'requests' | 'rules', name = 'API') => ({
    schemaVersion: 5 as const,
    uid,
    path: `${tree}/api-${uid}`,
    name,
    variables: [],
    pinnedEnvironmentIds: [],
    defaultEnvironmentId: null,
  });

  function exportWith(collections: ReturnType<typeof aCollection>[]): WorkspaceExport {
    return makeExport({
      entities: { ...makeExport().entities, rules: [], collections },
    } as Partial<WorkspaceExport>);
  }

  const trustKey = (workspaceId: string): string => `oh.ws.${workspaceId}.arrivalTrust`;
  const held = (workspaceId = 'ws-active'): unknown => blobs.get(trustKey(workspaceId));
  const landed = (workspaceId = 'ws-active'): Array<{ uid: string; name: string }> =>
    (blobs.get(`oh.ws.${workspaceId}.requestCollections`) as Array<{ uid: string; name: string }> | undefined) ?? [];

  it('holds the request collection the import makes and no rule collection, before the write', async () => {
    await orchestrator.importWorkspace({
      incoming: exportWith([aCollection('col00001', 'requests'), aCollection('col00002', 'rules')]),
      strategies: {},
      target: { mode: 'current' },
      sourceHash: 'sha256:arrival',
    });

    expect(landed()).toHaveLength(1);
    expect(held()).toEqual({ workspaceHeld: false, heldCollections: [landed()[0].uid] });

    const { hostStorage } = await import('@openheaders/oracle/storage');
    const set = hostStorage.set as ReturnType<typeof vi.fn>;
    const setMany = hostStorage.setMany as ReturnType<typeof vi.fn>;
    const marked = set.mock.calls.findIndex(([spec]) => (spec as { key: string }).key === trustKey('ws-active'));
    expect(marked).toBeGreaterThanOrEqual(0);
    expect(set.mock.invocationCallOrder[marked]).toBeLessThan(setMany.mock.invocationCallOrder[0]);
  });

  it('writes no record where the import makes no request collection', async () => {
    await orchestrator.importWorkspace({
      incoming: makeExport(),
      strategies: {},
      target: { mode: 'current' },
      sourceHash: 'sha256:arrival-none',
    });

    expect(blobs.get('oh.ws.ws-active.rules')).toHaveLength(1);
    expect(held()).toBeUndefined();
  });

  it('marks nothing where it updates a collection that stands', async () => {
    blobs.set('oh.ws.ws-active.requestCollections', [aCollection('col00001', 'requests')]);

    await orchestrator.importWorkspace({
      incoming: exportWith([aCollection('col00001', 'requests', 'API (imported)')]),
      strategies: { collections: { col00001: 'update' } },
      target: { mode: 'current' },
      sourceHash: 'sha256:arrival-update',
    });

    expect(landed()).toEqual([expect.objectContaining({ uid: 'col00001', name: 'API (imported)' })]);
    expect(held()).toBeUndefined();
  });

  it('holds it in the workspace the import makes, and in no other', async () => {
    const result = await orchestrator.importWorkspace({
      incoming: exportWith([aCollection('col00001', 'requests')]),
      strategies: {},
      target: { mode: 'new' },
      sourceHash: 'sha256:arrival-new',
    });

    expect(landed(result.targetWorkspaceId)).toHaveLength(1);
    expect(held(result.targetWorkspaceId)).toEqual({
      workspaceHeld: false,
      heldCollections: [landed(result.targetWorkspaceId)[0].uid],
    });
    expect(held()).toBeUndefined();
  });

  it('through the sync service the mark stands by the time the create lands', async () => {
    const heldAtCreate: unknown[] = [];
    const { setOracleHostHooks } = await import('@openheaders/oracle/sync');
    setOracleHostHooks({
      getActiveWorkspaceId: () => 'ws-active',
      scheduleRuleEngineUpdate: vi.fn(),
      recordLog: vi.fn(),
      broadcastSyncEvent: (event) => {
        const { body } = (event as unknown as { envelope: { body: { kind: string; type: string; id: string } } })
          .envelope;
        if (body.kind === 'create' && body.type === 'request-collection') heldAtCreate.push(held());
      },
    });
    const service = await import('@openheaders/oracle/sync/service');
    service.__initSyncServiceForTests('ws-active');
    await service.getOrCreateWorkspaceService('ws-active').hydrated;
    service.releaseWorkspaceService('ws-active');

    await orchestrator.importWorkspace({
      incoming: exportWith([aCollection('col00001', 'requests')]),
      strategies: {},
      target: { mode: 'current' },
      sourceHash: 'sha256:arrival-emit',
    });

    const made = service
      .getOracleForCurrentWorkspace()!
      .materializeAll()
      .filter((entity) => entity.type === 'request-collection')
      .map((entity) => entity.id);
    expect(made).toHaveLength(1);
    expect(heldAtCreate).toEqual([{ workspaceHeld: false, heldCollections: made }]);
  });

  it('fails with nothing written where the mark cannot be kept', async () => {
    const { hostStorage } = await import('@openheaders/oracle/storage');
    const set = hostStorage.set as ReturnType<typeof vi.fn>;
    set.mockImplementation(async (spec: { key: string }, value: unknown) => {
      if (spec.key === trustKey('ws-active')) throw new Error('storage is full');
      blobs.set(spec.key, value);
    });

    await expect(
      orchestrator.importWorkspace({
        incoming: exportWith([aCollection('col00001', 'requests')]),
        strategies: {},
        target: { mode: 'current' },
        sourceHash: 'sha256:arrival-refused',
      }),
    ).rejects.toThrow('storage is full');

    expect(landed()).toEqual([]);
    expect((hostStorage.setMany as ReturnType<typeof vi.fn>).mock.calls).toHaveLength(0);
  });

  it('reads a plan for what it makes: a create, and an update whose target is gone', () => {
    const plan = {
      collections: [
        { action: 'create', entity: aCollection('new00001', 'requests') },
        { action: 'update', targetUid: 'gone0001', entity: aCollection('gone0001', 'requests') },
        { action: 'update', targetUid: 'here0001', entity: aCollection('here0001', 'requests') },
        { action: 'skip', entity: aCollection('skip0001', 'requests') },
        { action: 'create', entity: aCollection('rule0001', 'rules') },
      ],
    } as unknown as ImportPlan;

    expect(requestCollectionsPlanMakes(plan, [{ uid: 'here0001' }])).toEqual(['new00001', 'gone0001']);
  });
});
