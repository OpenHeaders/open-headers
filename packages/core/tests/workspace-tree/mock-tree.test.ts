/**
 * A mock in the tree git reads: planned as one `mock.yaml`, read back as
 * it was written, taken into the engine through the delta, and laid over
 * a branch by a picked commit.
 */

import { describe, expect, it } from 'vitest';
import { InMemoryDocumentStore, type MutatorContext } from '../../src/sync';
import type { EmissionBatch } from '../../src/sync-builders/mutations/workspace-import-emission';
import { synthesizeWorkspaceTreeDelta } from '../../src/sync-builders/mutations/workspace-tree-delta';
import type { Mock } from '../../src/types';
import {
  applyCommitChange,
  commitConflictDocuments,
  planWorkspaceTree,
  readCommitResolutions,
  readWorkspaceTree,
  type TreeFile,
  type TreeUnknownFields,
  type WorkspaceTreeState,
} from '../../src/workspace-tree';
import { makeAnswer, makeListRoute, makeMock, makeRoute } from '../mock/fixtures';

let hlcMs = 1_000;
const nextCtx = (): MutatorContext => {
  hlcMs += 1_000;
  return {
    workspaceId: 'ws-1',
    orgId: 'org-test',
    hlc: { physicalMs: hlcMs, logical: 0, nodeId: 'node-tree' },
    surfaceId: 'sw',
    deviceId: 'device-a',
  };
};

const workspace = { schemaVersion: 5, uid: 'wsaaaaaa', name: 'Mock Tree' };

function state(overrides: Partial<WorkspaceTreeState> = {}): WorkspaceTreeState {
  return {
    workspace,
    rules: [],
    collections: [],
    folders: [],
    requests: [],
    grpcRequests: [],
    websocketRequests: [],
    mqttRequests: [],
    graphqlRequests: [],
    requestCollections: [],
    requestFolders: [],
    templates: [],
    templateCollections: [],
    templateFolders: [],
    environments: [],
    workspaceVariables: null,
    vault: null,
    trustedRoots: null,
    specRules: null,
    specs: [],
    mocks: [],
    liveWorkflows: [],
    liveVariables: [],
    ...overrides,
  };
}

const MANIFEST = 'mocks/notes-mock0001/mock.yaml';
const WORKSPACE_FILE: TreeFile = planWorkspaceTree(state())[0];

const fileAt = (files: readonly TreeFile[], path: string): string => {
  const file = files.find((entry) => entry.path === path);
  if (file === undefined) throw new Error(`no file planned at ${path}`);
  return file.content;
};

describe('a mock in the planned tree', () => {
  it('is one mock.yaml in its own folder, read back as it was written', () => {
    const mock = makeMock({ callerKey: '{{vault.mockKey}}', allowedOrigins: ['https://openheaders.io'] });
    const files = planWorkspaceTree(state({ mocks: [mock] }));
    expect(files.map((file) => file.path)).toEqual([MANIFEST, 'workspace.yaml']);

    const read = readWorkspaceTree(files);
    expect(read.issues).toEqual([]);
    expect(read.state.mocks).toEqual([mock]);
  });

  it('a field and a route this build does not know ride plan → read → plan to the byte', () => {
    const stream = { uid: 'route0zz', kind: 'stream', path: '/events', frames: [{ after: 10, text: 'tick' }] };
    const mock: Mock = { ...makeMock(), routes: [makeRoute(), stream] };
    const unknowns: TreeUnknownFields = { mock0001: [{ path: '/futureFlag', value: { rollout: 5 } }] };
    const files = planWorkspaceTree(state({ mocks: [mock] }), unknowns);
    const text = fileAt(files, MANIFEST);
    expect(text).toContain('futureFlag:');
    expect(text).toContain('kind: stream');

    const read = readWorkspaceTree(files);
    expect(read.issues).toEqual([]);
    expect(read.state.mocks).toEqual([mock]);
    expect(read.unknowns.mock0001).toEqual(unknowns.mock0001);
    expect(planWorkspaceTree({ ...read.state, workspace }, read.unknowns)).toEqual(files);
  });
});

describe('a mock file written by hand', () => {
  const handWritten = (routes: string[]): TreeFile => ({
    path: MANIFEST,
    content: [
      'schemaVersion: 5',
      'uid: mock0001',
      'name: Notes',
      'key: notes',
      'port: 8141',
      'allowedOrigins: []',
      'routes:',
      ...routes,
      '',
    ].join('\n'),
  });

  const LIST_ROUTE = ['  - uid: list0001', '    kind: list', '    path: /notes', "    seedRows: '[]'"];

  it('is read wherever its folder is named, its path the folder', () => {
    const file = handWritten(LIST_ROUTE);
    const read = readWorkspaceTree([WORKSPACE_FILE, { ...file, path: 'mocks/my-notes/mock.yaml' }]);
    expect(read.issues).toEqual([]);
    expect(read.state.mocks).toEqual([
      makeMock({ path: 'mocks/my-notes', routes: [makeListRoute({ seedRows: '[]' })] }),
    ]);
  });

  it('a route with no id does not read: one row at the file names the field, no id is made up', () => {
    const read = readWorkspaceTree([
      WORKSPACE_FILE,
      handWritten(['  - kind: list', '    path: /notes', "    seedRows: '[]'"]),
    ]);
    expect(read.state.mocks).toEqual([]);
    expect(read.issues).toHaveLength(1);
    expect(read.issues[0].path).toBe(MANIFEST);
    expect(read.issues[0].message).toMatch(/^routes\.0\.uid — /);
  });

  it('a key that cannot be one does not read, and says which field', () => {
    const file = handWritten(LIST_ROUTE);
    const read = readWorkspaceTree([
      WORKSPACE_FILE,
      { ...file, content: file.content.replace('key: notes', 'key: my notes') },
    ]);
    expect(read.state.mocks).toEqual([]);
    expect(read.issues.map((issue) => issue.path)).toEqual([MANIFEST]);
    expect(read.issues[0].message).toMatch(/^key — /);
  });

  it('a second file under the same id is a duplicate, named at its own path', () => {
    const file = handWritten(LIST_ROUTE);
    const copy = 'mocks/notes-copy/mock.yaml';
    const read = readWorkspaceTree([WORKSPACE_FILE, file, { ...file, path: copy }]);
    expect(read.state.mocks.map((mock) => mock.path)).toEqual(['mocks/notes-mock0001']);
    expect(read.issues).toEqual([
      { path: copy, message: 'duplicate uid "mock0001" — entity skipped', duplicateOf: 'mock0001' },
    ]);
  });
});

describe('a mock through the tree delta', () => {
  const liveReaderFor = (store: InMemoryDocumentStore) => (entityType: string, id: string, setPath: string) =>
    store
      .liveOrderedSetItems(entityType, id, setPath)
      .map((entry) => ({ itemId: entry.itemId, orderKey: entry.key, item: entry.item }));

  const apply = (store: InMemoryDocumentStore, batches: EmissionBatch[]): string[] => {
    for (const { batch } of batches) {
      for (const env of batch.mutations) store.apply(env);
    }
    return batches.map((entry) => entry.label);
  };

  const delta = (args: {
    store: InMemoryDocumentStore;
    prev: Mock[];
    next: Mock[];
    changed?: string[];
    removed?: string[];
  }): EmissionBatch[] =>
    synthesizeWorkspaceTreeDelta({
      prev: state({ mocks: args.prev }),
      next: state({ mocks: args.next }),
      changedPaths: new Set(args.changed ?? []),
      removedPaths: new Set(args.removed ?? []),
      deps: { nextCtx, liveSetEntries: liveReaderFor(args.store) },
    });

  const held = (store: InMemoryDocumentStore): unknown => store.materializeOne('mock', 'mock0001')?.data;

  const mock = makeMock({ callerKey: '{{vault.mockKey}}' });

  it('a file added by hand creates the mock; one the engine is ahead of writes nothing', () => {
    const store = new InMemoryDocumentStore();
    expect(delta({ store, prev: [], next: [mock] })).toEqual([]);
    expect(apply(store, delta({ store, prev: [], next: [mock], changed: [MANIFEST] }))).toEqual([
      'mock:mock0001 (create)',
    ]);
    expect(held(store)).toEqual(mock);
  });

  it('a file edited by hand converges the engine: fields, a changed route, a new one, a removed key', () => {
    const store = new InMemoryDocumentStore();
    apply(store, delta({ store, prev: [], next: [mock], changed: [MANIFEST] }));

    const { callerKey: _removed, ...rest } = mock;
    const edited: Mock = {
      ...rest,
      name: 'Notes v2',
      routes: [
        makeRoute({ answers: [makeAnswer({ status: 404, body: '' })] }),
        makeRoute({ uid: 'route002', method: 'DELETE' }),
        makeListRoute(),
      ],
    };
    expect(apply(store, delta({ store, prev: [mock], next: [edited], changed: [MANIFEST] }))).toEqual([
      'mock:mock0001 (update)',
    ]);
    expect(held(store)).toEqual(edited);
  });

  it('a renamed folder is one path write, never a delete and a create', () => {
    const store = new InMemoryDocumentStore();
    apply(store, delta({ store, prev: [], next: [mock], changed: [MANIFEST] }));

    const moved: Mock = { ...mock, path: 'mocks/notes-v2-mock0001' };
    const labels = apply(
      store,
      delta({ store, prev: [mock], next: [moved], changed: [`${moved.path}/mock.yaml`], removed: [MANIFEST] }),
    );
    expect(labels).toEqual(['mock:mock0001 (move)']);
    expect(held(store)).toEqual(moved);
  });

  it('a file removed by hand deletes the mock; one the tree never wrote is not deletable from it', () => {
    const store = new InMemoryDocumentStore();
    apply(store, delta({ store, prev: [], next: [mock], changed: [MANIFEST] }));

    expect(delta({ store, prev: [mock], next: [] })).toEqual([]);
    const batches = delta({ store, prev: [mock], next: [], removed: [MANIFEST] });
    expect(batches.map((entry) => entry.batch.mutations.map((env) => env.body))).toEqual([
      [{ kind: 'delete', type: 'mock', id: 'mock0001' }],
    ]);
  });
});

describe('a mock under a picked commit', () => {
  const base = makeMock();
  const answering = (status: number): Mock => ({
    ...base,
    routes: [makeListRoute(), makeRoute({ answers: [makeAnswer({ status })] })],
  });

  it('takes only what the commit did: the branch keeps its own title and its own route', () => {
    const mine: Mock = { ...base, name: 'Notes (mine)', routes: [makeListRoute({ seedRows: '[]' }), makeRoute()] };
    const change = applyCommitChange({
      current: state({ mocks: [mine] }),
      from: state({ mocks: [base] }),
      to: state({ mocks: [answering(404)] }),
    });
    expect(change.conflicts).toEqual([]);
    expect(change.changedPaths).toEqual(new Set([MANIFEST]));
    expect(change.next.mocks).toEqual([
      {
        ...mine,
        routes: [makeListRoute({ seedRows: '[]' }), makeRoute({ answers: [makeAnswer({ status: 404 })] })],
      },
    ]);
  });

  it('names the mock where both sides changed one answer, and a ruled side stands', () => {
    const args = {
      current: state({ mocks: [answering(500)] }),
      from: state({ mocks: [base] }),
      to: state({ mocks: [answering(404)] }),
    };
    const change = applyCommitChange(args);
    expect(change.conflicts).toEqual([{ uid: 'mock0001', path: MANIFEST }]);
    expect(change.next.mocks).toEqual([answering(404)]);

    const kept = applyCommitChange({ ...args, side: 'mine' });
    expect(kept.conflicts).toEqual([]);
    expect(kept.next.mocks).toEqual([answering(500)]);
  });

  it('shows the three texts of its one file, and reads the answer back as the mock', () => {
    const args = {
      current: state({ mocks: [answering(500)] }),
      from: state({ mocks: [base] }),
      to: state({ mocks: [answering(404)] }),
    };
    const documents = commitConflictDocuments({ ...args, conflicts: applyCommitChange(args).conflicts });
    expect(documents.map((document) => [document.uid, document.path, document.deleted])).toEqual([
      ['mock0001', MANIFEST, false],
    ]);
    const [file] = documents[0].files;
    expect(documents[0].files).toHaveLength(1);
    expect(file.path).toBe(MANIFEST);
    expect(file.base).toContain('status: 200');
    expect(file.theirs).toContain('status: 404');
    expect(file.mine).toContain('status: 500');

    const answer = (file.theirs ?? '').replace('status: 404', 'status: 410');
    const read = readCommitResolutions({
      current: args.current,
      documents,
      resolutions: [{ path: MANIFEST, content: answer }],
    });
    expect(read.ok).toBe(true);
    if (!read.ok) return;
    const resolved = applyCommitChange({ ...args, resolved: read.resolved });
    expect(resolved.conflicts).toEqual([]);
    expect(resolved.next.mocks).toEqual([answering(410)]);
  });

  it('a commit that removes the mock removes it, and a revert of that commit brings it back', () => {
    const removed = applyCommitChange({
      current: state({ mocks: [base] }),
      from: state({ mocks: [base] }),
      to: state(),
    });
    expect(removed.next.mocks).toEqual([]);
    expect(removed.removedPaths).toEqual(new Set([MANIFEST]));

    const back = applyCommitChange({ current: state(), from: state(), to: state({ mocks: [base] }) });
    expect(back.next.mocks).toEqual([base]);
    expect(back.changedPaths).toEqual(new Set([MANIFEST]));
  });
});
