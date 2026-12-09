import type { DiffEntry, DiffResult, WorkspaceExport } from '@openheaders/core/workspace-export';
import type { MergeFile } from '@openheaders/ui/shared/merge-editor';
import {
  applyMergeResultsToEnvelope,
  diffResultToImportBundle,
  isRulesFile,
  SPEC_RULES_SINGLETON_UID,
  VAULT_SINGLETON_UID,
  WORKSPACE_VARS_SINGLETON_UID,
} from '@openheaders/ui/workbench/components/workspace-export/preview/diff-to-import-bundle';
import { describe, expect, it, vi } from 'vitest';

function entry<T extends { uid: string }>(entity: T, matchedTarget?: T): DiffEntry<T> {
  return {
    entity,
    state: matchedTarget ? 'collision-uid' : 'no-collision',
    matchedTarget,
    defaultStrategy: matchedTarget ? 'update' : 'new-uid',
    allowedStrategies: matchedTarget ? ['update', 'skip', 'new-uid'] : ['new-uid', 'skip'],
  };
}

const emptyDiff: DiffResult = {
  collections: [],
  folders: [],
  rules: [],
  requests: [],
  templates: [],
  environments: [],
  liveWorkflows: [],
  liveVariables: [],
  specs: [],
  mocks: [],
  workspaceVars: {
    state: 'no-collision',
    defaultStrategy: 'skip',
    allowedStrategies: ['skip'],
    targetHasContent: false,
  },
  vault: { state: 'no-collision', defaultStrategy: 'skip', allowedStrategies: ['skip'], targetHasContent: false },
  trustedRoots: {
    state: 'no-collision',
    defaultStrategy: 'skip',
    allowedStrategies: ['skip'],
    targetHasContent: false,
  },
  specRules: {
    state: 'no-collision',
    defaultStrategy: 'replace',
    allowedStrategies: ['replace', 'skip'],
    targetHasContent: false,
  },
};

describe('diffResultToImportBundle', () => {
  it('returns an empty bundle + workspace for an empty diff', () => {
    const { bundle, workspace } = diffResultToImportBundle(emptyDiff);
    expect(bundle.entities).toEqual([]);
    expect(workspace.findByPathOrUid({ uid: 'x', entityType: 'rule', path: '', entity: null })).toBeUndefined();
  });

  it('projects each non-collision entity as a pure-add bundle entry', () => {
    const ruleA = { uid: 'rule-a', name: 'Auth', path: 'rules/openheaders.io/auth.yaml' };
    const reqA = { uid: 'req-a', name: 'Login', path: 'requests/login.yaml' };
    const { bundle, workspace } = diffResultToImportBundle({
      ...emptyDiff,
      rules: [entry(ruleA)] as DiffEntry<unknown>[] as DiffResult['rules'],
      requests: [entry(reqA)] as DiffEntry<unknown>[] as DiffResult['requests'],
    });
    expect(bundle.entities).toHaveLength(2);
    expect(bundle.entities[0]).toEqual({
      uid: 'rule-a',
      entityType: 'rule',
      path: 'rules/openheaders.io/auth.yaml',
      entity: ruleA,
    });
    expect(bundle.entities[1]).toEqual({
      uid: 'req-a',
      entityType: 'request',
      path: 'requests/login.yaml',
      entity: reqA,
    });
    expect(workspace.findByPathOrUid(bundle.entities[0])).toBeUndefined();
    expect(workspace.findByPathOrUid(bundle.entities[1])).toBeUndefined();
  });

  it('exposes matchedTarget for collisions through workspace.findByPathOrUid', () => {
    const incoming = { uid: 'env-a', name: 'Staging', path: 'env.yaml' };
    const local = { uid: 'env-a', name: 'Staging (local)', path: 'env.yaml' };
    const { bundle, workspace } = diffResultToImportBundle({
      ...emptyDiff,
      environments: [entry(incoming, local)] as DiffEntry<unknown>[] as DiffResult['environments'],
    });
    expect(workspace.findByPathOrUid(bundle.entities[0])).toBe(local);
  });

  it('preserves bucket order: collections, folders, rules, requests, templates, environments, workflows, variables', () => {
    const make = (kind: string, uid: string) => ({ uid, name: `${kind}-${uid}` });
    const { bundle } = diffResultToImportBundle({
      ...emptyDiff,
      collections: [entry(make('coll', '1'))] as DiffEntry<unknown>[] as DiffResult['collections'],
      folders: [entry(make('fold', '1'))] as DiffEntry<unknown>[] as DiffResult['folders'],
      rules: [entry(make('rule', '1'))] as DiffEntry<unknown>[] as DiffResult['rules'],
      requests: [entry(make('req', '1'))] as DiffEntry<unknown>[] as DiffResult['requests'],
      templates: [entry(make('tpl', '1'))] as DiffEntry<unknown>[] as DiffResult['templates'],
      environments: [entry(make('env', '1'))] as DiffEntry<unknown>[] as DiffResult['environments'],
      liveWorkflows: [entry(make('lw', '1'))] as DiffEntry<unknown>[] as DiffResult['liveWorkflows'],
      liveVariables: [entry(make('lv', '1'))] as DiffEntry<unknown>[] as DiffResult['liveVariables'],
    });
    expect(bundle.entities.map((e) => e.entityType)).toEqual([
      'collection',
      'folder',
      'rule',
      'request',
      'template',
      'environment',
      'liveWorkflow',
      'liveVariable',
    ]);
  });

  it('projects spec entries with collision lookup and strategy mapping', () => {
    const incoming = { uid: 'spc-a', name: 'OpenHeaders API', path: 'specs/openheaders-api-spc-a' };
    const local = { uid: 'spc-a', name: 'OpenHeaders API (local)', path: 'specs/openheaders-api-spc-a' };
    const { bundle, workspace } = diffResultToImportBundle({
      ...emptyDiff,
      specs: [entry(incoming, local)] as DiffEntry<unknown>[] as DiffResult['specs'],
    });
    expect(bundle.entities).toHaveLength(1);
    expect(bundle.entities[0].entityType).toBe('spec');
    expect(workspace.findByPathOrUid(bundle.entities[0])).toBe(local);

    const out = applyMergeResultsToEnvelope({
      envelope: {
        kind: 'workspace-export',
        entities: { specs: [incoming] },
      } as unknown as WorkspaceExport,
      files: [
        {
          id: 'spc-a',
          label: 'spc-a',
          language: 'yaml',
          group: 'spec',
          kind: 'modify',
          theirs: '',
          mine: '',
          initialResult: '',
        },
      ],
      results: new Map([['spc-a', 'yaml-text']]),
      diff: {
        ...emptyDiff,
        specs: [entry(incoming, local)] as DiffEntry<unknown>[] as DiffResult['specs'],
      },
      deserialize: vi.fn().mockReturnValue({ ...incoming, name: 'Resolved' }),
    });
    expect(out.strategies).toEqual({ specs: { 'spc-a': 'update' } });
    expect((out.envelope.entities.specs as unknown as Array<{ name: string }>)[0]?.name).toBe('Resolved');
  });

  it('lists a mock as a row of its own: a collision updates, a new one lands, an emptied row is skipped', () => {
    const held = { uid: 'mock-a', name: 'Notes', path: 'mocks/notes-mock-a' };
    const local = { uid: 'mock-a', name: 'Notes (local)', path: 'mocks/notes-mock-a' };
    const fresh = { uid: 'mock-b', name: 'Tasks', path: 'mocks/tasks-mock-b' };
    const left = { uid: 'mock-c', name: 'Drafts', path: 'mocks/drafts-mock-c' };
    const diff: DiffResult = {
      ...emptyDiff,
      mocks: [entry(held, local), entry(fresh), entry(left)] as DiffEntry<unknown>[] as DiffResult['mocks'],
    };
    const { bundle, workspace } = diffResultToImportBundle(diff);
    expect(bundle.entities.map((e) => [e.entityType, e.uid, e.path])).toEqual([
      ['mock', 'mock-a', 'mocks/notes-mock-a'],
      ['mock', 'mock-b', 'mocks/tasks-mock-b'],
      ['mock', 'mock-c', 'mocks/drafts-mock-c'],
    ]);
    expect(workspace.findByPathOrUid(bundle.entities[0])).toBe(local);
    expect(workspace.findByPathOrUid(bundle.entities[1])).toBeUndefined();

    const row = (id: string): MergeFile => ({
      id,
      label: id,
      language: 'yaml',
      group: 'mock',
      kind: 'modify',
      theirs: '',
      mine: '',
      initialResult: '',
    });
    const out = applyMergeResultsToEnvelope({
      envelope: {
        kind: 'workspace-export',
        entities: { mocks: [held, fresh, left] },
      } as unknown as WorkspaceExport,
      files: [row('mock-a'), row('mock-b'), row('mock-c')],
      results: new Map([
        ['mock-a', 'resolved'],
        ['mock-b', 'as-written'],
        ['mock-c', ''],
      ]),
      diff,
      deserialize: vi.fn((text: string, f: MergeFile) =>
        text === 'resolved' ? { ...held, name: 'Resolved' } : f.id === 'mock-b' ? fresh : null,
      ),
    });
    expect(out.strategies).toEqual({ mocks: { 'mock-a': 'update', 'mock-b': 'new-uid', 'mock-c': 'skip' } });
    expect((out.envelope.entities.mocks as unknown as Array<{ name: string }>).map((m) => m.name)).toEqual([
      'Resolved',
      'Tasks',
      'Drafts',
    ]);
  });

  it('falls back to entity.name then entity.uid when path is absent', () => {
    const noPath = { uid: 'rule-x', name: 'Header rule' };
    const noNameOrPath = { uid: 'rule-y' };
    const { bundle } = diffResultToImportBundle({
      ...emptyDiff,
      rules: [entry(noPath), entry(noNameOrPath)] as DiffEntry<unknown>[] as DiffResult['rules'],
    });
    expect(bundle.entities[0].path).toBe('Header rule');
    expect(bundle.entities[1].path).toBe('rule-y');
  });

  it('omits singletons when no envelope is supplied (bucket-only mode)', () => {
    const { bundle } = diffResultToImportBundle({
      ...emptyDiff,
      workspaceVars: {
        state: 'collision-uid',
        defaultStrategy: 'merge-vars',
        allowedStrategies: ['merge-vars'],
        targetHasContent: true,
      },
      vault: {
        state: 'collision-uid',
        defaultStrategy: 'merge-vars',
        allowedStrategies: ['merge-vars'],
        targetHasContent: true,
      },
    });
    expect(bundle.entities).toEqual([]);
  });

  it('projects workspaceVars singleton when envelope carries it (collision)', () => {
    const incomingVars = { variables: [{ key: 'API_BASE', value: 'https://api.openheaders.io' }] };
    const targetVars = { variables: [{ key: 'API_BASE', value: 'https://api.local' }] };
    const { bundle, workspace } = diffResultToImportBundle(
      {
        ...emptyDiff,
        workspaceVars: {
          state: 'collision-uid',
          defaultStrategy: 'merge-vars',
          allowedStrategies: ['merge-vars'],
          targetHasContent: true,
          target: targetVars,
        } as unknown as DiffResult['workspaceVars'],
      },
      { entities: { workspaceVars: incomingVars } } as unknown as WorkspaceExport,
    );
    expect(bundle.entities).toHaveLength(1);
    const f = bundle.entities[0];
    expect(f.uid).toBe(WORKSPACE_VARS_SINGLETON_UID);
    expect(f.entityType).toBe('workspaceVars');
    expect(f.path).toBe('workspaceVars');
    expect(f.entity).toBe(incomingVars);
    expect(workspace.findByPathOrUid(f)).toBe(targetVars);
  });

  it('projects vault singleton when envelope carries it', () => {
    const incomingVault = { secrets: [{ uid: 's1', kind: 'string', name: 'TOKEN' }] };
    const { bundle, workspace } = diffResultToImportBundle(
      {
        ...emptyDiff,
        vault: {
          state: 'no-collision',
          defaultStrategy: 'skip',
          allowedStrategies: ['skip'],
          targetHasContent: false,
        },
      },
      { entities: { vault: incomingVault, workspaceVars: { variables: [] } } } as unknown as WorkspaceExport,
    );
    expect(bundle.entities).toHaveLength(2);
    const wsVars = bundle.entities[0];
    const vault = bundle.entities[1];
    expect(wsVars.uid).toBe(WORKSPACE_VARS_SINGLETON_UID);
    expect(vault.uid).toBe(VAULT_SINGLETON_UID);
    expect(vault.entity).toBe(incomingVault);
    expect(workspace.findByPathOrUid(vault)).toBeUndefined();
  });

  it('skips workspaceVars when both sides empty (no diff to surface)', () => {
    const { bundle } = diffResultToImportBundle(emptyDiff, {
      entities: { workspaceVars: undefined, vault: undefined },
    } as unknown as WorkspaceExport);
    expect(bundle.entities).toEqual([]);
  });

  it("lists the rules file as a row of its own, with the workspace's own text beside the incoming one", () => {
    const incoming = { text: 'extends: spectral:oas\n' };
    const own = { text: 'rules: {}\n' };
    const envelope = { entities: { specRules: incoming } } as unknown as WorkspaceExport;

    const fresh = diffResultToImportBundle(emptyDiff, envelope);
    expect(fresh.bundle.entities).toEqual([
      { uid: SPEC_RULES_SINGLETON_UID, entityType: 'specRules', path: 'specRules', entity: incoming },
    ]);
    expect(fresh.workspace.findByPathOrUid(fresh.bundle.entities[0])).toBeUndefined();

    const held = diffResultToImportBundle(
      {
        ...emptyDiff,
        specRules: {
          state: 'collision-name',
          defaultStrategy: 'skip',
          allowedStrategies: ['replace', 'skip'],
          targetHasContent: true,
          target: own,
        },
      },
      envelope,
    );
    expect(held.workspace.findByPathOrUid(held.bundle.entities[0])).toBe(own);
  });

  it('lists no rules file row for a file that carries none, whatever the workspace holds', () => {
    const { bundle } = diffResultToImportBundle(
      {
        ...emptyDiff,
        specRules: {
          state: 'collision-name',
          defaultStrategy: 'skip',
          allowedStrategies: ['replace', 'skip'],
          targetHasContent: true,
          target: { text: 'rules: {}\n' },
        },
      },
      { entities: {} } as unknown as WorkspaceExport,
    );
    expect(bundle.entities).toEqual([]);
  });

  it('tells a rules file by its one text, of any length', () => {
    expect(isRulesFile({ text: '' })).toBe(true);
    expect(isRulesFile({ text: '#'.repeat(200_001) })).toBe(true);
    expect(isRulesFile({ text: 5 })).toBe(false);
    expect(isRulesFile({ variables: [] })).toBe(false);
    expect(isRulesFile(null)).toBe(false);
  });

  // Below this point: applyMergeResultsToEnvelope tests live in their own
  // describe block at file-end. This first block keeps the
  // diffResultToImportBundle coverage intact.
  it('skips singletons that are present locally but missing in incoming (no remove projection in v1)', () => {
    const targetVault = { secrets: [{ uid: 's1', kind: 'string', name: 'TOKEN' }] };
    const { bundle } = diffResultToImportBundle(
      {
        ...emptyDiff,
        vault: {
          state: 'collision-uid',
          defaultStrategy: 'merge-vars',
          allowedStrategies: ['merge-vars'],
          targetHasContent: true,
          target: targetVault,
        } as unknown as DiffResult['vault'],
      },
      { entities: { workspaceVars: undefined, vault: undefined } } as unknown as WorkspaceExport,
    );
    expect(bundle.entities).toEqual([]);
  });
});

describe('applyMergeResultsToEnvelope', () => {
  function file(group: string, id: string): MergeFile {
    return {
      id,
      label: id,
      language: 'yaml',
      group,
      kind: 'modify',
      theirs: '',
      mine: '',
      initialResult: '',
    };
  }

  const baseEnvelope = (overrides: Partial<WorkspaceExport['entities']> = {}): WorkspaceExport =>
    ({
      kind: 'workspace-export',
      entities: {
        collections: [],
        folders: [],
        rules: [],
        requests: [],
        templates: [],
        environments: [],
        liveWorkflows: [],
        liveVariables: [],
        workspaceVars: { variables: [] },
        ...overrides,
      },
    }) as unknown as WorkspaceExport;

  function diffWith(overrides: Partial<DiffResult> = {}): DiffResult {
    return { ...emptyDiff, ...overrides };
  }

  it('untouched files (no entry in results) leave envelope + strategies unchanged', () => {
    const envelope = baseEnvelope({ rules: [{ uid: 'r1', name: 'X' } as never] });
    const out = applyMergeResultsToEnvelope({
      envelope,
      files: [file('rule', 'r1')],
      results: new Map(),
      diff: diffWith(),
      deserialize: vi.fn(),
    });
    expect(out.envelope.entities).toEqual(envelope.entities);
    expect(out.strategies).toEqual({});
  });

  it('collision + non-empty result splices resolved entity and emits strategy=update', () => {
    const original = { uid: 'r1', name: 'Original' };
    const resolved = { uid: 'r1', name: 'Resolved' };
    const envelope = baseEnvelope({ rules: [original as never] });
    const deserialize = vi.fn().mockReturnValue(resolved);
    const out = applyMergeResultsToEnvelope({
      envelope,
      files: [file('rule', 'r1')],
      results: new Map([['r1', 'yaml-text']]),
      diff: diffWith({
        rules: [
          { entity: original, state: 'collision-uid', defaultStrategy: 'update', allowedStrategies: ['update'] },
        ] as DiffEntry<unknown>[] as DiffResult['rules'],
      }),
      deserialize,
    });
    expect(deserialize).toHaveBeenCalledWith('yaml-text', expect.objectContaining({ id: 'r1', group: 'rule' }));
    expect((out.envelope.entities.rules as unknown as Array<{ uid: string }>)[0]).toBe(resolved);
    expect(out.strategies).toEqual({ rules: { r1: 'update' } });
    // Original envelope was not mutated.
    expect((envelope.entities.rules as unknown as Array<{ uid: string }>)[0]).toBe(original);
  });

  it('non-collision + non-empty result emits strategy=new-uid', () => {
    const original = { uid: 'r1', name: 'New rule' };
    const envelope = baseEnvelope({ rules: [original as never] });
    const out = applyMergeResultsToEnvelope({
      envelope,
      files: [file('rule', 'r1')],
      results: new Map([['r1', 'yaml-text']]),
      diff: diffWith({
        rules: [
          { entity: original, state: 'no-collision', defaultStrategy: 'new-uid', allowedStrategies: ['new-uid'] },
        ] as DiffEntry<unknown>[] as DiffResult['rules'],
      }),
      deserialize: vi.fn().mockReturnValue({ uid: 'r1', name: 'Edited' }),
    });
    expect(out.strategies).toEqual({ rules: { r1: 'new-uid' } });
  });

  it('empty result emits strategy=skip and leaves envelope unchanged', () => {
    const original = { uid: 'r1', name: 'Skip me' };
    const envelope = baseEnvelope({ rules: [original as never] });
    const out = applyMergeResultsToEnvelope({
      envelope,
      files: [file('rule', 'r1')],
      results: new Map([['r1', '   \n  ']]),
      diff: diffWith({
        rules: [
          { entity: original, state: 'collision-uid', defaultStrategy: 'update', allowedStrategies: ['update'] },
        ] as DiffEntry<unknown>[] as DiffResult['rules'],
      }),
      deserialize: vi.fn(),
    });
    expect(out.strategies).toEqual({ rules: { r1: 'skip' } });
    expect(out.envelope.entities.rules).toEqual([original]);
  });

  it("workspaceVars singleton: non-empty → 'replace' + envelope swap, empty → 'skip'", () => {
    const original = { variables: [{ key: 'A', value: '1' }] };
    const resolved = { variables: [{ key: 'A', value: '2' }] };
    const envelope = baseEnvelope({ workspaceVars: original as never });
    const replace = applyMergeResultsToEnvelope({
      envelope,
      files: [file('workspaceVars', WORKSPACE_VARS_SINGLETON_UID)],
      results: new Map([[WORKSPACE_VARS_SINGLETON_UID, 'yaml']]),
      diff: diffWith(),
      deserialize: vi.fn().mockReturnValue(resolved),
    });
    expect(replace.envelope.entities.workspaceVars).toBe(resolved);
    expect(replace.strategies.workspaceVars).toBe('replace');

    const skip = applyMergeResultsToEnvelope({
      envelope,
      files: [file('workspaceVars', WORKSPACE_VARS_SINGLETON_UID)],
      results: new Map([[WORKSPACE_VARS_SINGLETON_UID, '']]),
      diff: diffWith(),
      deserialize: vi.fn(),
    });
    expect(skip.envelope.entities.workspaceVars).toBe(original);
    expect(skip.strategies.workspaceVars).toBe('skip');
  });

  it('vault singleton handled symmetrically', () => {
    const incomingVault = { secrets: [{ uid: 's1' }] };
    const resolvedVault = { secrets: [{ uid: 's1', edited: true }] };
    const envelope = baseEnvelope({ vault: incomingVault as never });
    const out = applyMergeResultsToEnvelope({
      envelope,
      files: [file('vault', VAULT_SINGLETON_UID)],
      results: new Map([[VAULT_SINGLETON_UID, 'yaml']]),
      diff: diffWith(),
      deserialize: vi.fn().mockReturnValue(resolvedVault),
    });
    expect(out.envelope.entities.vault).toBe(resolvedVault);
    expect(out.strategies.vault).toBe('replace');
  });

  it('mixed bundle: collision update + add new-uid + skip + singleton replace', () => {
    const ruleA = { uid: 'rule-a', name: 'A' };
    const ruleB = { uid: 'rule-b', name: 'B' };
    const envA = { uid: 'env-a', name: 'Env' };
    const wsv = { variables: [] };
    const envelope = baseEnvelope({
      rules: [ruleA as never, ruleB as never],
      environments: [envA as never],
      workspaceVars: wsv as never,
    });
    const deserialize = vi.fn((text: string, f: MergeFile) => {
      if (f.group === 'rule' && text === 'merged-a') return { uid: 'rule-a', name: 'Merged' };
      if (f.group === 'environment' && text === 'edited-env') return { uid: 'env-a', name: 'Edited' };
      if (f.group === 'workspaceVars') return { variables: [{ key: 'X', value: '1' }] };
      return null;
    });
    const out = applyMergeResultsToEnvelope({
      envelope,
      files: [
        file('rule', 'rule-a'),
        file('rule', 'rule-b'),
        file('environment', 'env-a'),
        file('workspaceVars', WORKSPACE_VARS_SINGLETON_UID),
      ],
      results: new Map([
        ['rule-a', 'merged-a'],
        ['rule-b', '  '],
        ['env-a', 'edited-env'],
        [WORKSPACE_VARS_SINGLETON_UID, 'yaml'],
      ]),
      diff: diffWith({
        rules: [
          { entity: ruleA, state: 'collision-uid', defaultStrategy: 'update', allowedStrategies: ['update'] },
          { entity: ruleB, state: 'no-collision', defaultStrategy: 'new-uid', allowedStrategies: ['new-uid'] },
        ] as DiffEntry<unknown>[] as DiffResult['rules'],
        environments: [
          { entity: envA, state: 'collision-uid', defaultStrategy: 'update', allowedStrategies: ['update'] },
        ] as DiffEntry<unknown>[] as DiffResult['environments'],
      }),
      deserialize,
    });
    expect(out.strategies).toEqual({
      rules: { 'rule-a': 'update', 'rule-b': 'skip' },
      environments: { 'env-a': 'update' },
      workspaceVars: 'replace',
    });
    const rules = out.envelope.entities.rules as unknown as Array<{ uid: string; name: string }>;
    expect(rules[0]).toEqual({ uid: 'rule-a', name: 'Merged' });
    // rule-b was skipped → envelope keeps original
    expect(rules[1]).toBe(ruleB);
  });

  it('the rules file: its result is the text itself, taken as written; an emptied row is left out', () => {
    const incoming = { text: 'extends: spectral:oas\n' };
    const merged = 'extends: spectral:oas\r\nrules:\n  info-contact: off # ours\n';
    const envelope = baseEnvelope({ specRules: incoming });
    const deserialize = vi.fn();
    const taken = applyMergeResultsToEnvelope({
      envelope,
      files: [file('specRules', SPEC_RULES_SINGLETON_UID)],
      results: new Map([[SPEC_RULES_SINGLETON_UID, merged]]),
      diff: diffWith(),
      deserialize,
    });
    expect(taken.envelope.entities.specRules).toEqual({ text: merged });
    expect(taken.strategies).toEqual({ specRules: 'replace' });
    expect(deserialize).not.toHaveBeenCalled();
    expect(envelope.entities.specRules).toBe(incoming);

    const left = applyMergeResultsToEnvelope({
      envelope,
      files: [file('specRules', SPEC_RULES_SINGLETON_UID)],
      results: new Map([[SPEC_RULES_SINGLETON_UID, ' \n']]),
      diff: diffWith(),
      deserialize,
    });
    expect(left.envelope.entities.specRules).toBe(incoming);
    expect(left.strategies).toEqual({ specRules: 'skip' });
  });

  it('the rules file: a result past the longest text a workspace holds is refused, so its row can say so', () => {
    expect(() =>
      applyMergeResultsToEnvelope({
        envelope: baseEnvelope({ specRules: { text: 'rules: {}\n' } }),
        files: [file('specRules', SPEC_RULES_SINGLETON_UID)],
        results: new Map([[SPEC_RULES_SINGLETON_UID, '#'.repeat(200_001)]]),
        diff: diffWith(),
        deserialize: vi.fn(),
      }),
    ).toThrow();
  });

  it('deserialize errors propagate so the caller can surface the broken row', () => {
    const envelope = baseEnvelope({ rules: [{ uid: 'r1', name: 'X' } as never] });
    expect(() =>
      applyMergeResultsToEnvelope({
        envelope,
        files: [file('rule', 'r1')],
        results: new Map([['r1', 'yaml']]),
        diff: diffWith({
          rules: [
            {
              entity: { uid: 'r1', name: 'X' },
              state: 'collision-uid',
              defaultStrategy: 'update',
              allowedStrategies: ['update'],
            },
          ] as DiffEntry<unknown>[] as DiffResult['rules'],
        }),
        deserialize: () => {
          throw new Error('parse failed');
        },
      }),
    ).toThrow('parse failed');
  });
});
