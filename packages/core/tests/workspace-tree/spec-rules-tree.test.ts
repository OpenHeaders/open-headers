/**
 * The workspace's rules file in the tree git reads: planned as one file
 * that is its text, read back to the byte, taken into the engine through
 * the delta, and laid over a branch by a picked commit.
 */

import { describe, expect, it } from 'vitest';
import { SPEC_RULES_TEXT_MAX_LENGTH } from '../../src/schemas';
import { InMemoryDocumentStore, type MutatorContext, SPEC_RULES_ENTITY_TYPE, SPEC_RULES_ID } from '../../src/sync';
import type { EmissionBatch } from '../../src/sync-builders/mutations/workspace-import-emission';
import { synthesizeWorkspaceTreeDelta } from '../../src/sync-builders/mutations/workspace-tree-delta';
import { projectSpecRules } from '../../src/sync-builders/projections/spec-rules-projection';
import type { SpecRules } from '../../src/types';
import {
  applyCommitChange,
  commitConflictDocuments,
  planWorkspaceTree,
  readCommitResolutions,
  readDocumentPaths,
  readWorkspaceTree,
  SPEC_RULES_DOC_KEY,
  SPEC_RULES_FILE,
  type TreeFile,
  treeDocumentPaths,
  WORKSPACE_MANIFEST_FILE,
  type WorkspaceTreeState,
} from '../../src/workspace-tree';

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

const workspace = { schemaVersion: 5, uid: 'wsaaaaaa', name: 'Payments' };

function state(specRules: SpecRules | null = null): WorkspaceTreeState {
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
    specRules,
    specs: [],
    mocks: [],
    liveWorkflows: [],
    liveVariables: [],
  };
}

const rulesOf = (...lines: string[]): SpecRules => ({ text: `${lines.join('\n')}\n` });

const HOUSE = rulesOf('# Payments house rules', 'rules:', '  house-owner: warn');
const STRICTER = rulesOf('# Payments house rules', 'rules:', '  house-owner: error');
const WIDER = rulesOf('# Payments house rules', 'rules:', '  house-owner: warn', '  house-tag: warn');

const WORKSPACE_FILE: TreeFile = planWorkspaceTree(state())[0];
const rulesFile = (content: string): TreeFile => ({ path: SPEC_RULES_FILE, content });

describe('the rules file in the planned tree', () => {
  it('is one file at the root whose bytes are the text: a comment, Windows line ends and a last line left open', () => {
    const asWritten: SpecRules = { text: '# house rules\r\nrules:\r\n  house-owner: warn # by John Doe' };
    const files = planWorkspaceTree(state(asWritten));
    expect(files).toEqual([rulesFile(asWritten.text), WORKSPACE_FILE]);

    const read = readWorkspaceTree(files);
    expect(read.issues).toEqual([]);
    expect(read.state.specRules).toEqual(asWritten);
    expect(read.unknowns).toEqual({});
  });

  it('an empty file is a rules file with no text and is written back empty; a workspace with none plans no file', () => {
    const read = readWorkspaceTree([WORKSPACE_FILE, rulesFile('')]);
    expect(read.issues).toEqual([]);
    expect(read.state.specRules).toEqual({ text: '' });
    expect(planWorkspaceTree(state({ text: '' }))).toEqual([rulesFile(''), WORKSPACE_FILE]);

    expect(planWorkspaceTree(state())).toEqual([WORKSPACE_FILE]);
    expect(readWorkspaceTree([WORKSPACE_FILE]).state.specRules).toBeNull();
  });

  it('a file longer than a rules text may be does not read: one row at the file, and no rules file is read', () => {
    const read = readWorkspaceTree([WORKSPACE_FILE, rulesFile('#'.repeat(SPEC_RULES_TEXT_MAX_LENGTH + 1))]);
    expect(read.state.specRules).toBeNull();
    expect(read.issues).toHaveLength(1);
    expect(read.issues[0].path).toBe(SPEC_RULES_FILE);
    expect(read.issues[0].message).toMatch(/^text — /);

    const atTheBound = readWorkspaceTree([WORKSPACE_FILE, rulesFile('#'.repeat(SPEC_RULES_TEXT_MAX_LENGTH))]);
    expect(atTheBound.issues).toEqual([]);
    expect(atTheBound.state.specRules?.text).toHaveLength(SPEC_RULES_TEXT_MAX_LENGTH);
  });

  it("is a document by its name: a listing names it, and a reading answers for it and not for a person's own file", () => {
    const files = [WORKSPACE_FILE, rulesFile(HOUSE.text), { path: 'README.md', content: '# Payments\n' }];
    const named = treeDocumentPaths(files.map((file) => file.path));
    expect([...named].sort()).toEqual([SPEC_RULES_FILE, WORKSPACE_MANIFEST_FILE]);
    expect([...readDocumentPaths(named, readWorkspaceTree(files))].sort()).toEqual([
      SPEC_RULES_FILE,
      WORKSPACE_MANIFEST_FILE,
    ]);
  });
});

describe('the rules file through the tree delta', () => {
  /** A store that knows the kind as the engine registers it: one a workspace, there before any create. */
  const newStore = (): InMemoryDocumentStore =>
    new InMemoryDocumentStore(new Map([[SPEC_RULES_ENTITY_TYPE, { setPaths: [], observableWithoutCreate: true }]]));

  const apply = (store: InMemoryDocumentStore, batches: EmissionBatch[]): string[] => {
    for (const { batch } of batches) {
      for (const env of batch.mutations) store.apply(env);
    }
    return batches.map((entry) => entry.label);
  };

  const delta = (args: {
    prev: SpecRules | null;
    next: SpecRules | null;
    changed?: string[];
    removed?: string[];
  }): EmissionBatch[] =>
    synthesizeWorkspaceTreeDelta({
      prev: state(args.prev),
      next: state(args.next),
      changedPaths: new Set(args.changed ?? []),
      removedPaths: new Set(args.removed ?? []),
      deps: { nextCtx, liveSetEntries: () => [] },
    });

  const held = (store: InMemoryDocumentStore): SpecRules | null => {
    const materialized = store.materializeOne(SPEC_RULES_ENTITY_TYPE, SPEC_RULES_ID);
    return materialized === null ? null : projectSpecRules(materialized);
  };

  it("a file added by hand becomes the workspace's text in one write; one the engine is ahead of writes nothing", () => {
    const store = newStore();
    expect(delta({ prev: null, next: HOUSE })).toEqual([]);

    const batches = delta({ prev: null, next: HOUSE, changed: [SPEC_RULES_FILE] });
    expect(batches.map((entry) => entry.batch.mutations.map((env) => env.body.kind))).toEqual([['setField']]);
    expect(apply(store, batches)).toEqual(['spec-rules (set)']);
    expect(held(store)).toEqual(HOUSE);
  });

  it('a file edited by hand replaces the text whole; one saved again with the same text writes nothing', () => {
    const store = newStore();
    apply(store, delta({ prev: null, next: HOUSE, changed: [SPEC_RULES_FILE] }));

    expect(apply(store, delta({ prev: HOUSE, next: STRICTER, changed: [SPEC_RULES_FILE] }))).toEqual([
      'spec-rules (set)',
    ]);
    expect(held(store)).toEqual(STRICTER);
    expect(delta({ prev: STRICTER, next: STRICTER, changed: [SPEC_RULES_FILE] })).toEqual([]);
  });

  it("a file that changed and does not read leaves the workspace's text as it stands", () => {
    expect(delta({ prev: HOUSE, next: null, changed: [SPEC_RULES_FILE] })).toEqual([]);
  });

  it('a file removed by hand removes the rules file; one the tree never wrote is not removable from it', () => {
    const store = newStore();
    apply(store, delta({ prev: null, next: HOUSE, changed: [SPEC_RULES_FILE] }));

    expect(delta({ prev: HOUSE, next: null })).toEqual([]);
    const batches = delta({ prev: HOUSE, next: null, removed: [SPEC_RULES_FILE] });
    expect(batches.map((entry) => entry.batch.mutations.map((env) => env.body.kind))).toEqual([['unsetField']]);
    expect(apply(store, batches)).toEqual(['spec-rules (remove)']);
    expect(held(store)).toBeNull();

    expect(delta({ prev: null, next: null, removed: [SPEC_RULES_FILE] })).toEqual([]);
  });
});

describe('the rules file under a picked commit', () => {
  const DOCUMENT = { uid: SPEC_RULES_DOC_KEY, path: SPEC_RULES_FILE };

  it('a commit that adds it, edits it or removes it does so on a branch that left it alone', () => {
    const added = applyCommitChange({ current: state(), from: state(), to: state(HOUSE) });
    expect(added.next.specRules).toEqual(HOUSE);
    expect(added.changedPaths).toEqual(new Set([SPEC_RULES_FILE]));

    const edited = applyCommitChange({ current: state(HOUSE), from: state(HOUSE), to: state(STRICTER) });
    expect(edited.conflicts).toEqual([]);
    expect(edited.next.specRules).toEqual(STRICTER);

    const removed = applyCommitChange({ current: state(HOUSE), from: state(HOUSE), to: state() });
    expect(removed.next.specRules).toBeNull();
    expect(removed.removedPaths).toEqual(new Set([SPEC_RULES_FILE]));
  });

  it("a commit that did not touch it leaves the branch's own text", () => {
    const change = applyCommitChange({ current: state(WIDER), from: state(HOUSE), to: state(HOUSE) });
    expect(change.next.specRules).toEqual(WIDER);
    expect(change.changedPaths).toEqual(new Set());
  });

  it('names the file where both sides changed the text, the whole text the one value; a ruled side stands', () => {
    const args = { current: state(WIDER), from: state(HOUSE), to: state(STRICTER) };
    const change = applyCommitChange(args);
    expect(change.conflicts).toEqual([DOCUMENT]);
    expect(change.next.specRules).toEqual(STRICTER);

    const kept = applyCommitChange({ ...args, side: 'mine' });
    expect(kept.conflicts).toEqual([]);
    expect(kept.next.specRules).toEqual(WIDER);
  });

  it('shows the three texts as written, and reads the answer back as the text', () => {
    const args = { current: state(WIDER), from: state(HOUSE), to: state(STRICTER) };
    const documents = commitConflictDocuments({ ...args, conflicts: applyCommitChange(args).conflicts });
    expect(documents).toEqual([
      {
        ...DOCUMENT,
        deleted: false,
        files: [{ path: SPEC_RULES_FILE, base: HOUSE.text, theirs: STRICTER.text, mine: WIDER.text }],
      },
    ]);

    const answer = rulesOf('# Payments house rules', 'rules:', '  house-owner: error', '  house-tag: warn');
    const read = readCommitResolutions({
      current: args.current,
      documents,
      resolutions: [{ path: SPEC_RULES_FILE, content: answer.text }],
    });
    expect(read.ok).toBe(true);
    if (!read.ok) return;
    const resolved = applyCommitChange({ ...args, resolved: read.resolved });
    expect(resolved.conflicts).toEqual([]);
    expect(resolved.next.specRules).toEqual(answer);
  });

  it('an empty answer where both sides changed the text is refused: the file is not removed by leaving it blank', () => {
    const args = { current: state(WIDER), from: state(HOUSE), to: state(STRICTER) };
    const documents = commitConflictDocuments({ ...args, conflicts: applyCommitChange(args).conflicts });
    const read = readCommitResolutions({
      current: args.current,
      documents,
      resolutions: [{ path: SPEC_RULES_FILE, content: '  \n' }],
    });
    expect(read).toEqual({
      ok: false,
      path: SPEC_RULES_FILE,
      message: 'the answered files do not read as this document',
    });
  });
});
