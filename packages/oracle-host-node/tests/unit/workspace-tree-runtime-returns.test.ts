/**
 * A deleted entity back in the tree — on the REAL runtime
 * (`_runtime-harness.ts`). Pins the wiring no pass module's own test
 * reaches: the engine asked what it holds deleted by the sweep, by a
 * pull, by a merge, by a Revert and by a rewritten history taken whole. In each the entity lives again as its file has
 * it, in the collection that held it, the file stays on disk as git has
 * it, and nothing reads as changed.
 *
 * The rule sits in a collection, as every rule made in the app does: a
 * rule file outside any collection is held by no container's set, so a
 * pin on one says nothing of the slot a return has to bring back.
 *
 * And a deletion a pull brings, against the engine's own entities —
 * they carry what no file does (a leaf's frozen segment, a collection's
 * set of folders), which a hand-built snapshot never shows. And a
 * collection's order where the peer or the branch holds no rule in it:
 * the engine's collection with nothing in it is the empty order.
 *
 * And a note the peer keeps in a collection's directory, which no
 * document reads: a pull, a Cherry-Pick, a Revert and a rewritten
 * history resolved each way carry it like any file of the user's own.
 *
 * And a link where a document stood — at a rule's directory, at its own
 * file, at its collection's directory: the engine keeps what it holds,
 * one row says the link, a commit of the whole tree leaves the place as
 * HEAD has it, the Commit window lists nothing there and a commit of
 * checked files that names it leaves it out, a pull's commit holds
 * the rule as a file, and while it stands nothing is checked out — by a
 * switch, by a new branch at another commit — and Rollback leaves the
 * place out.
 *
 * And the Git card's rows a pass leaves, on the same wiring: derived as
 * a sweep derives them — the read contained against the engine's
 * snapshot, and no row at a file whose bytes are the baseline's. They
 * are here, not in a file of their own: each file of this harness is
 * one more real runtime in a parallel run. And the rows of what a
 * flush did not write, beside a reading's: kept apart, so the reading a
 * pass takes after it wrote does not drop them.
 *
 * And a spec file a pull brings too large to read: the engine's spec
 * beside the peer's file on disk, and the peer's taken once it reads.
 *
 * And Delete… asked for a file that lies through a link: the verb's own
 * wiring to the folder's boundary.
 *
 * And a `.gitignore` a pull brings that takes the engine's entries back:
 * the pull's own commit, the commit after it, the Commit window's rows
 * and the count hold no secret and nothing of the sidecar.
 *
 * And a link a commit puts at `.gitignore`: a pull does not land it, and
 * a pass after git's own checkout landed one puts the authored file in
 * its place — nothing is ever written where the link points. And a link
 * a commit puts at the sidecar's name: the baseline where it points is
 * never the materializer's. And a file a commit puts there: the binding
 * keeps its passes, by a switch of ours and by a checkout from a terminal.
 * And the tree's lock under an open binding: asked for again after every
 * pass, so it is the binding's own when a switch that took the sidecar
 * away answers, after a checkout from a terminal, after a hand removed
 * the sidecar and after a pass that threw; another engine given it first
 * keeps it while the binding goes on.
 *
 * And a pass that lands an ignore file, at every door that lands one: a
 * file of the user's it brings into git's sight, or takes out of it, is
 * in no commit of the pass and is not committed first as local work.
 *
 * And a folder another engine bound and left its sidecar in, opened as a
 * workspace by an engine that holds nothing of it: the folder fills the
 * workspace, and no document is removed for the old baseline.
 */

import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { COLLECTION_ENTITY_TYPE, FOLDER_ITEMS_PATH } from '@openheaders/core/sync';
import { isNeverCommittedPath, TREE_FILE_MAX_BYTES } from '@openheaders/core/workspace-tree';
import {
  getOrCreateWorkspaceService,
  releaseWorkspaceService,
  snapshotCollectionPostStates,
  snapshotFolderPostStates,
  snapshotRulePostStates,
  snapshotSpecPostStates,
} from '@openheaders/oracle/sync/service';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { COMMIT_FILE_DIFF_MAX_BYTES } from '../../src/git';
import { acquireTreeLock, releaseTreeLock } from '../../src/workspace-tree/sidecar';
import { openRuntimeHarness, type RuntimeHarness, until } from './_runtime-harness';

const COLLECTION_UID = 'col0000a';
const COLLECTION_DIR = `rules/api-${COLLECTION_UID}`;
const COLLECTION_FILE = `${COLLECTION_DIR}/_collection.yaml`;
const COLLECTION_TEXT = `schemaVersion: 5\nuid: ${COLLECTION_UID}\nname: API\nvariables: []\n`;

const RULE_UID = 'aaaaaaaa';
const RULE_DIR = `${COLLECTION_DIR}/block-probes-${RULE_UID}`;
const RULE_FILE = `${RULE_DIR}/rule.yaml`;
const RULE_TEXT = `schemaVersion: 5\nuid: ${RULE_UID}\nname: Block probes\ntype: block\nenabled: true\nconditions: []\naction: {}\n`;

/** The tree watch's quiescence (400 ms after the last write) and its pass, several times over. */
const TREE_AT_REST_MS = 2_000;

let harness: RuntimeHarness;

const inTree = (relative: string): string => path.join(harness.rootDir, ...relative.split('/'));
const ruleFile = (): string => inTree(RULE_FILE);
const ruleOf = (uid: string) => snapshotRulePostStates(harness.workspaceId).find(({ rule }) => rule.uid === uid)?.rule;
const engineHoldsTheRule = (): boolean => ruleOf(RULE_UID) !== undefined;
const engineHoldsTheCollection = (): boolean =>
  snapshotCollectionPostStates(harness.workspaceId).some((state) => state.collection.uid === COLLECTION_UID);
/** The uids the collection's own set of items holds — the engine's containment, not a path that reads alike. */
function rulesInTheCollection(): string[] {
  const service = getOrCreateWorkspaceService(harness.workspaceId);
  try {
    return service.oracle
      .liveSetItems(COLLECTION_ENTITY_TYPE, COLLECTION_UID, FOLDER_ITEMS_PATH)
      .map((entry) => entry.itemId);
  } finally {
    releaseWorkspaceService(harness.workspaceId);
  }
}
const isThere = (relative: string): Promise<boolean> =>
  fs.access(inTree(relative)).then(
    () => true,
    () => false,
  );

async function writeByHand(relative: string, text: string): Promise<void> {
  await fs.mkdir(path.dirname(inTree(relative)), { recursive: true });
  await fs.writeFile(inTree(relative), text, 'utf-8');
}

/** The collection's manifest written by hand and taken in — uncommitted. */
async function writeCollectionByHand(): Promise<void> {
  await writeByHand(COLLECTION_FILE, COLLECTION_TEXT);
  await until('the engine takes the hand-written collection in', engineHoldsTheCollection, 5_000);
}

/** The rule written by hand inside the collection and taken into it — uncommitted. */
async function writeRuleByHand(): Promise<void> {
  await writeByHand(RULE_FILE, RULE_TEXT);
  await until(
    'the engine takes the hand-written rule into the collection',
    () => rulesInTheCollection().includes(RULE_UID),
    5_000,
  );
}

/** The collection and its rule, written by hand, taken in and committed. */
async function commitTheCollectionAndItsRule(): Promise<void> {
  await writeCollectionByHand();
  await writeRuleByHand();
  expect(await harness.runtime.commit(harness.workspaceId, 'seed')).toMatchObject({ ok: true, committed: true });
}

/** The rule's file removed by hand, read as a deletion, and the deletion committed. */
async function deleteAndCommit(): Promise<void> {
  await fs.rm(ruleFile());
  await until('the engine reads the deletion', () => !engineHoldsTheRule(), 8_000);
  expect(await harness.runtime.commit(harness.workspaceId, 'delete')).toMatchObject({ ok: true, committed: true });
}

/** The rule in the engine again and in its collection, its file as git has it, nothing changed and no row raised. */
async function expectTheRuleBack(): Promise<void> {
  await until('the engine holds the rule again', engineHoldsTheRule, 8_000);
  await delay(TREE_AT_REST_MS);
  expect(await isThere(RULE_FILE)).toBe(true);
  expect(await harness.git('status', '--porcelain')).toBe('');
  expect(rulesInTheCollection()).toEqual([RULE_UID]);
  expect(ruleOf(RULE_UID)?.path).toBe(RULE_DIR);
  expect(harness.runtime.issues(harness.workspaceId)).toEqual([]);
}

/** `run` with the branch pushed to a remote it tracks: a Pull is then up to date. */
async function withTheBranchPushed(run: () => Promise<void>): Promise<void> {
  const remote = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-tree-runtime-remote-'));
  try {
    const branch = await harness.git('rev-parse', '--abbrev-ref', 'HEAD');
    await harness.git('init', '-q', '--bare', remote);
    await harness.git('remote', 'add', 'origin', remote);
    await harness.git('push', '-q', '-u', 'origin', branch);
    await run();
  } finally {
    await fs.rm(remote, { recursive: true, force: true });
  }
}

beforeEach(async () => {
  harness = await openRuntimeHarness();
});

afterEach(async () => {
  await harness.dispose();
});

describe('the workspace-tree runtime: a deleted entity back in the tree', () => {
  it('a rule one branch holds and the other does not is back in its collection after a switch away and back', {
    timeout: 30_000,
  }, async () => {
    await writeCollectionByHand();
    expect(await harness.runtime.commit(harness.workspaceId, 'base')).toMatchObject({ ok: true });
    const base = await harness.git('rev-parse', '--abbrev-ref', 'HEAD');
    await writeRuleByHand();
    expect(await harness.runtime.createBranch(harness.workspaceId, 'feature')).toMatchObject({ ok: true });
    expect(await harness.runtime.commit(harness.workspaceId, 'add rule')).toMatchObject({ ok: true, committed: true });

    expect(await harness.runtime.switchBranch(harness.workspaceId, base)).toMatchObject({ ok: true, switched: true });
    expect(await isThere(RULE_FILE)).toBe(false);
    expect(engineHoldsTheRule()).toBe(false);
    expect(rulesInTheCollection()).toEqual([]);

    expect(await harness.runtime.switchBranch(harness.workspaceId, 'feature')).toMatchObject({
      ok: true,
      switched: true,
    });
    await expectTheRuleBack();

    // And away again: the restored rule leaves like any other.
    expect(await harness.runtime.switchBranch(harness.workspaceId, base)).toMatchObject({ ok: true, switched: true });
    await until('the engine reads the rule gone again', () => !engineHoldsTheRule(), 8_000);
    expect(await harness.git('status', '--porcelain')).toBe('');
  });

  it('a collection and its rule that one branch holds are back together, the rule in the collection', {
    timeout: 30_000,
  }, async () => {
    expect(await harness.runtime.commit(harness.workspaceId, 'base')).toMatchObject({ ok: true });
    const base = await harness.git('rev-parse', '--abbrev-ref', 'HEAD');
    await writeByHand(COLLECTION_FILE, COLLECTION_TEXT);
    await writeByHand(RULE_FILE, RULE_TEXT);
    await until('the engine takes both in', () => rulesInTheCollection().includes(RULE_UID), 8_000);
    expect(await harness.runtime.createBranch(harness.workspaceId, 'feature')).toMatchObject({ ok: true });
    expect(await harness.runtime.commit(harness.workspaceId, 'add both')).toMatchObject({ ok: true, committed: true });

    expect(await harness.runtime.switchBranch(harness.workspaceId, base)).toMatchObject({ ok: true, switched: true });
    await until('the engine reads both gone', () => !engineHoldsTheCollection() && !engineHoldsTheRule(), 8_000);

    expect(await harness.runtime.switchBranch(harness.workspaceId, 'feature')).toMatchObject({
      ok: true,
      switched: true,
    });
    await until('the engine holds both again', () => engineHoldsTheCollection() && engineHoldsTheRule(), 8_000);
    await expectTheRuleBack();
  });

  it('the app’s Revert of the commit that deleted a rule brings the rule back and records the revert', {
    timeout: 30_000,
  }, async () => {
    await commitTheCollectionAndItsRule();
    await deleteAndCommit();
    const deletion = await harness.git('rev-parse', 'HEAD');

    expect(await harness.runtime.applyCommit(harness.workspaceId, deletion, 'revert')).toMatchObject({ ok: true });
    expect(await harness.git('rev-parse', 'HEAD~1')).toBe(deletion);
    // The deletion took the rule out of the collection's manifest; its revert puts it back there too.
    expect(await harness.git('show', '--format=', '--name-status', 'HEAD')).toBe(
      `M\t${COLLECTION_FILE}\nA\t${RULE_FILE}`,
    );
    await expectTheRuleBack();
  });

  it('a pull of a commit that restores a deleted rule fast-forwards to it and the rule is back', {
    timeout: 30_000,
  }, async () => {
    await commitTheCollectionAndItsRule();
    const remote = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-tree-runtime-remote-'));
    const other = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-tree-runtime-other-'));
    try {
      const branch = await harness.git('rev-parse', '--abbrev-ref', 'HEAD');
      await harness.git('init', '-q', '--bare', remote);
      await harness.git('remote', 'add', 'origin', remote);
      await harness.git('push', '-q', '-u', 'origin', branch);
      await harness.git('clone', '-q', '-b', branch, remote, other);
      await deleteAndCommit();
      expect(await harness.runtime.push(harness.workspaceId)).toMatchObject({ ok: true });
      await harness.git('-C', other, 'pull', '-q');
      await harness.git('-C', other, 'revert', '--no-edit', 'HEAD');
      await harness.git('-C', other, 'push', '-q');
      const restored = await harness.git('-C', other, 'rev-parse', 'HEAD');

      expect(await harness.runtime.pull(harness.workspaceId)).toMatchObject({ ok: true, upToDate: false });
      expect(await harness.git('rev-parse', 'HEAD')).toBe(restored);
      await expectTheRuleBack();
    } finally {
      await fs.rm(remote, { recursive: true, force: true });
      await fs.rm(other, { recursive: true, force: true });
    }
  });

  it('a remote history rewritten to hold a deleted rule, taken whole, brings the rule back', {
    timeout: 30_000,
  }, async () => {
    await commitTheCollectionAndItsRule();
    const remote = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-tree-runtime-remote-'));
    const other = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-tree-runtime-other-'));
    try {
      const branch = await harness.git('rev-parse', '--abbrev-ref', 'HEAD');
      await harness.git('init', '-q', '--bare', remote);
      await harness.git('remote', 'add', 'origin', remote);
      await harness.git('push', '-q', '-u', 'origin', branch);
      await harness.git('clone', '-q', '-b', branch, remote, other);
      // The last head both sides knew, then the deletion on this side alone.
      expect(await harness.runtime.pull(harness.workspaceId)).toMatchObject({ ok: true });
      await deleteAndCommit();
      // The other clone rewrites the pushed history; its head still holds the rule.
      await harness.git('-C', other, 'commit', '-q', '--amend', '-m', 'seed, rewritten');
      await harness.git('-C', other, 'push', '-q', '--force');
      const rewritten = await harness.git('-C', other, 'rev-parse', 'HEAD');

      expect(await harness.runtime.resolveForcePush(harness.workspaceId, 'abandon')).toMatchObject({ ok: true });
      // The branch sits on the rewritten history (`merge-base` rejects otherwise).
      await harness.git('merge-base', '--is-ancestor', rewritten, 'HEAD');
      await expectTheRuleBack();
    } finally {
      await fs.rm(remote, { recursive: true, force: true });
      await fs.rm(other, { recursive: true, force: true });
    }
  });

  it('a merge of a branch that restores a deleted rule fast-forwards to it and the rule is back', {
    timeout: 30_000,
  }, async () => {
    await commitTheCollectionAndItsRule();
    await deleteAndCommit();
    const other = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-tree-runtime-other-'));
    try {
      // The branch to merge restores the rule in another clone and comes back by a fetch: no checkout moves this tree.
      await harness.git('clone', '-q', harness.rootDir, other);
      await harness.git('-C', other, 'checkout', '-q', '-b', 'side');
      await harness.git('-C', other, 'revert', '--no-edit', 'HEAD');
      await harness.git('fetch', '-q', other, 'side:side');
      const side = await harness.git('rev-parse', 'side');

      expect(await harness.runtime.mergeBranch(harness.workspaceId, 'side')).toMatchObject({
        ok: true,
        upToDate: false,
      });
      expect(await harness.git('rev-parse', 'HEAD')).toBe(side);
      await expectTheRuleBack();
    } finally {
      await fs.rm(other, { recursive: true, force: true });
    }
  });
});

/** The branch pushed and cloned by a peer, who makes `change` in the clone, commits it and pushes; `run` then pulls. */
async function withThePeerPushing(change: (other: string) => Promise<void>, run: () => Promise<void>): Promise<void> {
  const remote = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-tree-runtime-remote-'));
  const other = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-tree-runtime-other-'));
  try {
    const branch = await harness.git('rev-parse', '--abbrev-ref', 'HEAD');
    await harness.git('init', '-q', '--bare', remote);
    await harness.git('remote', 'add', 'origin', remote);
    await harness.git('push', '-q', '-u', 'origin', branch);
    await harness.git('clone', '-q', '-b', branch, remote, other);
    await change(other);
    await harness.git('-C', other, 'add', '-A');
    await harness.git('-C', other, 'commit', '-q', '-m', 'the peer’s change');
    await harness.git('-C', other, 'push', '-q');
    await run();
  } finally {
    await fs.rm(remote, { recursive: true, force: true });
    await fs.rm(other, { recursive: true, force: true });
  }
}

describe('the workspace-tree runtime: a deletion a pull brings', () => {
  /** The peer removes `directory` on the pushed branch and pushes; `run` then pulls. */
  const withThePeerDeleting = (directory: string, run: () => Promise<void>): Promise<void> =>
    withThePeerPushing((other) => fs.rm(path.join(other, ...directory.split('/')), { recursive: true }), run);

  it('a rule the peer deleted and the branch did not edit leaves with the pull — nothing is asked', {
    timeout: 30_000,
  }, async () => {
    await commitTheCollectionAndItsRule();
    await withThePeerDeleting(RULE_DIR, async () => {
      // The engine's rule carries its frozen segment, which no file does: that alone is not an edit.
      expect(ruleOf(RULE_UID)).toHaveProperty('pathSegment');
      expect(await harness.runtime.pull(harness.workspaceId)).toMatchObject({ ok: true, upToDate: false });
      await until('the engine reads the rule gone', () => !engineHoldsTheRule(), 8_000);
      expect(rulesInTheCollection()).toEqual([]);
      expect(await isThere(RULE_FILE)).toBe(false);
    });
  });

  it('a collection the peer deleted with the folder in it leaves with the pull — nothing is asked', {
    timeout: 30_000,
  }, async () => {
    const FOLDER_FILE = `${COLLECTION_DIR}/auth-fol0000f/_folder.yaml`;
    const engineHoldsTheFolder = (): boolean =>
      snapshotFolderPostStates(harness.workspaceId).some((state) => state.folder.uid === 'fol0000f');
    await writeCollectionByHand();
    await writeByHand(FOLDER_FILE, 'schemaVersion: 5\nuid: fol0000f\nname: Auth\n');
    await until('the engine takes the hand-written folder in', engineHoldsTheFolder, 5_000);
    expect(await harness.runtime.commit(harness.workspaceId, 'seed')).toMatchObject({ ok: true, committed: true });
    await withThePeerDeleting(COLLECTION_DIR, async () => {
      expect(await harness.runtime.pull(harness.workspaceId)).toMatchObject({ ok: true, upToDate: false });
      await until('the engine reads the collection gone', () => !engineHoldsTheCollection(), 8_000);
      expect(engineHoldsTheFolder()).toBe(false);
      expect(await isThere(COLLECTION_FILE)).toBe(false);
    });
  });
});

describe('the workspace-tree runtime: a note the peer keeps in a collection’s directory, which no document reads', () => {
  const NOTE = `${COLLECTION_DIR}/notes.md`;
  const NOTE_TEXT = 'the peer’s notes\n';

  it.each([
    ['that moves the ref', false],
    ['that merges', true],
  ])(
    'lands with a Pull %s, and the Pull’s commit holds it as the peer has it',
    {
      timeout: 30_000,
    },
    async (_how, diverged) => {
      await commitTheCollectionAndItsRule();
      await withThePeerPushing(
        (other) => fs.writeFile(path.join(other, ...NOTE.split('/')), NOTE_TEXT, 'utf-8'),
        async () => {
          if (diverged) {
            await writeByHand('README.md', 'A workspace of mine.\n');
            expect(await harness.runtime.commit(harness.workspaceId, 'a readme')).toMatchObject({ ok: true });
          }
          expect(await harness.runtime.pull(harness.workspaceId)).toMatchObject({ ok: true, upToDate: false });
          await expectTheNoteAsThePeerHasIt();
        },
      );
    },
  );

  /** The note in the folder and in HEAD as the peer wrote it, nothing changed and no row raised. */
  async function expectTheNoteAsThePeerHasIt(): Promise<void> {
    expect(await fs.readFile(inTree(NOTE), 'utf-8')).toBe(NOTE_TEXT);
    expect(await harness.git('show', `HEAD:${NOTE}`)).toBe(NOTE_TEXT.trimEnd());
    await delay(TREE_AT_REST_MS);
    expect(await harness.git('status', '--porcelain')).toBe('');
    expect(harness.runtime.issues(harness.workspaceId)).toEqual([]);
  }

  it('lands with a Cherry-Pick of the commit that adds it, and the pick’s commit holds it', {
    timeout: 30_000,
  }, async () => {
    await commitTheCollectionAndItsRule();
    const other = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-tree-runtime-other-'));
    try {
      await harness.git('clone', '-q', harness.rootDir, other);
      await harness.git('-C', other, 'checkout', '-q', '-b', 'side');
      await fs.writeFile(path.join(other, ...NOTE.split('/')), NOTE_TEXT, 'utf-8');
      await harness.git('-C', other, 'add', '-A');
      await harness.git('-C', other, 'commit', '-q', '-m', 'a note');
      await harness.git('fetch', '-q', other, 'side:side');
      expect(
        await harness.runtime.applyCommit(harness.workspaceId, await harness.git('rev-parse', 'side'), 'pick'),
      ).toMatchObject({ ok: true });
      await expectTheNoteAsThePeerHasIt();
    } finally {
      await fs.rm(other, { recursive: true, force: true });
    }
  });

  it('leaves with a Revert of the commit that added it, and the revert’s commit holds none', {
    timeout: 30_000,
  }, async () => {
    await commitTheCollectionAndItsRule();
    await writeByHand(NOTE, NOTE_TEXT);
    expect(await harness.runtime.commit(harness.workspaceId, 'a note')).toMatchObject({ ok: true, committed: true });
    expect(
      await harness.runtime.applyCommit(harness.workspaceId, await harness.git('rev-parse', 'HEAD'), 'revert'),
    ).toMatchObject({ ok: true });
    expect(await isThere(NOTE)).toBe(false);
    expect(await harness.git('ls-tree', '-r', '--name-only', 'HEAD', '--', NOTE)).toBe('');
    await delay(TREE_AT_REST_MS);
    expect(await harness.git('status', '--porcelain')).toBe('');
    expect(harness.runtime.issues(harness.workspaceId)).toEqual([]);
  });

  it.each(['abandon', 'rescue', 'reapply'] as const)(
    'lands with a rewritten history resolved by %s, and no commit of the resolution deletes it',
    { timeout: 30_000 },
    async (choice) => {
      await commitTheCollectionAndItsRule();
      const other = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-tree-runtime-other-'));
      try {
        await withTheBranchPushed(async () => {
          const branch = await harness.git('rev-parse', '--abbrev-ref', 'HEAD');
          await harness.git('clone', '-q', '-b', branch, await harness.git('remote', 'get-url', 'origin'), other);
          expect(await harness.runtime.pull(harness.workspaceId)).toMatchObject({ ok: true, upToDate: true });
          await writeByHand('README.md', 'A workspace of mine.\n');
          expect(await harness.runtime.commit(harness.workspaceId, 'a readme')).toMatchObject({ ok: true });
          await fs.writeFile(path.join(other, ...NOTE.split('/')), NOTE_TEXT, 'utf-8');
          await harness.git('-C', other, 'add', '-A');
          await harness.git('-C', other, 'commit', '-q', '--amend', '-m', 'seed, rewritten');
          await harness.git('-C', other, 'push', '-q', '--force');

          expect(await harness.runtime.resolveForcePush(harness.workspaceId, choice)).toMatchObject({ ok: true });
          await expectTheNoteAsThePeerHasIt();
          expect(await harness.git('diff', '--name-status', `origin/${branch}`, 'HEAD', '--', NOTE)).toBe('');
        });
      } finally {
        await fs.rm(other, { recursive: true, force: true });
      }
    },
  );
});

describe('the workspace-tree runtime: a link where a document stood', () => {
  const NOT_WRITTEN = 'is a link — not written';
  let outside: string;

  beforeEach(async () => {
    outside = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'oh-tree-runtime-outside-')));
  });

  afterEach(async () => {
    await fs.rm(outside, { recursive: true, force: true });
  });

  /** What stands at `relative` moved out of the folder, and a link to where it went put at its name; where it went. */
  async function swapForALink(relative: string): Promise<string> {
    const moved = path.join(outside, 'moved');
    await fs.rename(inTree(relative), moved);
    await fs.symlink(moved, inTree(relative));
    await delay(TREE_AT_REST_MS);
    return moved;
  }

  const rows = (): string[] =>
    harness.runtime.issues(harness.workspaceId).map((row) => `${row.path} :: ${row.message}`);

  it.each([
    ['a rule’s directory', RULE_DIR, `${RULE_DIR}/`],
    ['a rule’s own file', RULE_FILE, RULE_FILE],
    ['the collection’s directory', COLLECTION_DIR, `${COLLECTION_DIR}/`],
  ])(
    'at %s: the engine keeps the collection and the rule, and one row says the link',
    {
      timeout: 30_000,
    },
    async (_what, relative, rowPath) => {
      await commitTheCollectionAndItsRule();
      await swapForALink(relative);
      expect([engineHoldsTheCollection(), engineHoldsTheRule(), rulesInTheCollection()]).toEqual([
        true,
        true,
        [RULE_UID],
      ]);
      expect(rows()).toEqual([`${rowPath} :: ${NOT_WRITTEN}`]);
    },
  );

  it.each([
    ['a rule’s directory', RULE_DIR],
    ['a rule’s own file', RULE_FILE],
    ['the collection’s directory', COLLECTION_DIR],
  ])(
    'at %s: a commit of the whole tree records neither the link nor a document gone — only what else changed',
    {
      timeout: 30_000,
    },
    async (_what, relative) => {
      await commitTheCollectionAndItsRule();
      await swapForALink(relative);
      expect(await harness.runtime.commit(harness.workspaceId, 'nothing of the link')).toEqual({
        ok: true,
        committed: false,
      });

      await writeByHand('README.md', 'A workspace of mine.\n');
      expect(await harness.runtime.commit(harness.workspaceId, 'a readme')).toMatchObject({
        ok: true,
        committed: true,
      });
      expect(await harness.git('show', '--format=', '--name-status', 'HEAD')).toBe('A\tREADME.md');
      expect(await harness.git('ls-tree', '-r', '--name-only', 'HEAD', '--', COLLECTION_DIR)).toBe(
        `${COLLECTION_FILE}\n${RULE_FILE}`,
      );
      expect([engineHoldsTheCollection(), engineHoldsTheRule()]).toEqual([true, true]);
    },
  );

  /** The Commit window's rows as `<status> <path>`, and the frame's count of uncommitted files. */
  async function uncommitted(): Promise<[string[], number | null]> {
    const listed = await harness.runtime.changes(harness.workspaceId);
    const window = listed.ok ? listed.changes.map((change) => `${change.status} ${change.path}`) : [listed.reason];
    return [window, (await harness.runtime.gitStatus(harness.workspaceId)).dirtyFiles];
  }

  it.each([
    ['a rule’s directory', RULE_DIR],
    ['a rule’s own file', RULE_FILE],
    ['the collection’s directory', COLLECTION_DIR],
  ])(
    'at %s: the Commit window lists nothing there and the count and the rows’ stamp hold none of it, where git reads the link and the documents gone — a file changed beside it is the one row',
    {
      timeout: 30_000,
    },
    async (_what, relative) => {
      const rowsStamp = async (): Promise<string | null> =>
        (await harness.runtime.gitStatus(harness.workspaceId)).changesStamp;
      await commitTheCollectionAndItsRule();
      const withNoRow = await rowsStamp();
      expect(withNoRow).not.toBeNull();
      await swapForALink(relative);
      expect(await harness.git('status', '--porcelain')).not.toBe('');
      expect(await uncommitted()).toEqual([[], 0]);
      expect(await rowsStamp()).toBe(withNoRow);

      await writeByHand('README.md', 'A workspace of mine.\n');
      await delay(TREE_AT_REST_MS);
      expect(await uncommitted()).toEqual([['? README.md'], 1]);
    },
  );

  it('a user commit that names what git lists at a rule’s directory, a link here, leaves it out: named alone it commits nothing, and the file checked beside it is the whole commit', {
    timeout: 30_000,
  }, async () => {
    await commitTheCollectionAndItsRule();
    await swapForALink(RULE_DIR);
    await writeByHand('README.md', 'A workspace of mine.\n');

    expect(
      await harness.runtime.userCommit(harness.workspaceId, { message: 'the link', paths: [RULE_DIR, RULE_FILE] }),
    ).toEqual({ ok: true, committed: false });
    expect(
      await harness.runtime.userCommit(harness.workspaceId, {
        message: 'a readme',
        paths: ['README.md', RULE_DIR, RULE_FILE],
      }),
    ).toMatchObject({ ok: true, committed: true });
    expect(await harness.git('show', '--format=', '--name-status', 'HEAD')).toBe('A\tREADME.md');
    expect(await harness.git('ls-tree', '-r', '--name-only', 'HEAD', '--', COLLECTION_DIR)).toBe(
      `${COLLECTION_FILE}\n${RULE_FILE}`,
    );
    expect([engineHoldsTheRule(), (await fs.lstat(inTree(RULE_DIR))).isSymbolicLink()]).toEqual([true, true]);
  });

  it('a user commit that names the type change at a rule’s own file, a link here, records no link', {
    timeout: 30_000,
  }, async () => {
    await commitTheCollectionAndItsRule();
    await swapForALink(RULE_FILE);

    expect(
      await harness.runtime.userCommit(harness.workspaceId, { message: 'the type change', paths: [RULE_FILE] }),
    ).toEqual({ ok: true, committed: false });
    expect(await harness.git('ls-tree', 'HEAD', '--', RULE_FILE)).toMatch(/^100644 /);
  });

  it('the link taken away and the directory moved back, the rule is as it was — no reading in between gave the engine a batch: no row, nothing changed', {
    timeout: 30_000,
  }, async () => {
    await commitTheCollectionAndItsRule();
    // A reading that concludes anything says its batches; one that let go of the rule and took it in again says two.
    const readingsThatConcluded = (): number => harness.logged.filter((line) => line.includes(' batches (')).length;
    const before = readingsThatConcluded();
    const moved = await swapForALink(RULE_DIR);
    await fs.rm(inTree(RULE_DIR));
    await fs.rename(moved, inTree(RULE_DIR));
    await delay(TREE_AT_REST_MS);
    expect([engineHoldsTheRule(), rows(), readingsThatConcluded() - before]).toEqual([true, [], 0]);
    expect(await harness.git('status', '--porcelain')).toBe('');
  });

  it('the link taken away with nothing put back is the deletion by hand it reads as', {
    timeout: 30_000,
  }, async () => {
    await commitTheCollectionAndItsRule();
    await swapForALink(RULE_DIR);
    expect(engineHoldsTheRule()).toBe(true);
    await fs.rm(inTree(RULE_DIR));
    await until('the engine reads the deletion', () => !engineHoldsTheRule(), 8_000);
    await delay(TREE_AT_REST_MS);
    expect(rows()).toEqual([]);
  });

  const checkoutRefused = (place: string): string =>
    `"${place}" is a link — nothing is checked out while it stands there; move what it points to back to this place first`;

  /** The link at `relative` still there, and the collection with its rule still the engine's. */
  async function expectTheLinkAndTheRuleHeld(relative: string): Promise<void> {
    await delay(TREE_AT_REST_MS);
    expect((await fs.lstat(inTree(relative))).isSymbolicLink()).toBe(true);
    expect([engineHoldsTheCollection(), engineHoldsTheRule(), rulesInTheCollection()]).toEqual([
      true,
      true,
      [RULE_UID],
    ]);
    expect(rows()).toEqual([`${relative}/ :: ${NOT_WRITTEN}`]);
  }

  it('a switch with Discard to a branch at the SAME commit is refused in a sentence naming the link — git’s clean takes the link away at every target — and the link stands, the rule held', {
    timeout: 30_000,
  }, async () => {
    await commitTheCollectionAndItsRule();
    const branch = await harness.git('rev-parse', '--abbrev-ref', 'HEAD');
    await harness.git('branch', 'same');
    await swapForALink(RULE_DIR);

    expect(await harness.runtime.switchBranch(harness.workspaceId, 'same', 'discard')).toEqual({
      ok: false,
      reason: 'checkout-failed',
      detail: checkoutRefused(RULE_DIR),
    });
    expect(await harness.git('rev-parse', '--abbrev-ref', 'HEAD')).toBe(branch);
    await expectTheLinkAndTheRuleHeld(RULE_DIR);
  });

  it('a new branch checked out at another commit is refused in the same sentence and is not made; one at HEAD’s own commit, and one not checked out, are made', {
    timeout: 30_000,
  }, async () => {
    await commitTheCollectionAndItsRule();
    const seed = await harness.git('rev-parse', 'HEAD');
    await writeByHand('README.md', 'A workspace of mine.\n');
    expect(
      await harness.runtime.userCommit(harness.workspaceId, { message: 'a readme', paths: ['README.md'] }),
    ).toMatchObject({ ok: true, committed: true });
    await harness.git('branch', 'earlier', seed);
    await harness.git('branch', 'here');
    await swapForALink(RULE_DIR);

    const refused = { ok: false, reason: 'create-failed', detail: checkoutRefused(RULE_DIR) };
    expect(await harness.runtime.createBranch(harness.workspaceId, 'fresh', { from: 'earlier' })).toEqual(refused);
    expect(await harness.runtime.createBranch(harness.workspaceId, 'fresh', { from: seed })).toEqual(refused);
    expect(await harness.git('branch', '--list', 'fresh')).toBe('');

    expect(
      await harness.runtime.createBranch(harness.workspaceId, 'aside', { from: 'earlier', checkout: false }),
    ).toEqual({ ok: true, branch: 'aside', checkedOut: false });
    expect(await harness.runtime.createBranch(harness.workspaceId, 'fresh', { from: 'here' })).toEqual({
      ok: true,
      branch: 'fresh',
      checkedOut: true,
    });
    expect(await harness.git('rev-parse', '--abbrev-ref', 'HEAD')).toBe('fresh');
    await expectTheLinkAndTheRuleHeld(RULE_DIR);
  });

  it('Rollback asked for the rows beneath a collection’s link rolls nothing back there, and the file changed beside them goes back: the link stands, the collection and its rule held', {
    timeout: 30_000,
  }, async () => {
    await commitTheCollectionAndItsRule();
    await writeByHand('README.md', 'A workspace of mine.\n');
    expect(
      await harness.runtime.userCommit(harness.workspaceId, { message: 'a readme', paths: ['README.md'] }),
    ).toMatchObject({ ok: true, committed: true });
    await swapForALink(COLLECTION_DIR);

    expect(await harness.runtime.rollbackPaths(harness.workspaceId, [RULE_FILE], false)).toEqual({
      ok: true,
      rolledBack: 0,
    });
    await writeByHand('README.md', 'Edited.\n');
    expect(
      await harness.runtime.rollbackPaths(harness.workspaceId, ['README.md', COLLECTION_FILE, RULE_FILE], false),
    ).toEqual({ ok: true, rolledBack: 1 });
    expect(await fs.readFile(inTree('README.md'), 'utf-8')).toBe('A workspace of mine.\n');
    await expectTheLinkAndTheRuleHeld(COLLECTION_DIR);
  });

  it('a Pull that brings the peer’s note beside a rule whose directory is a link here is refused before anything is written, naming the link and the note — the rule is held and the link stands', {
    timeout: 30_000,
  }, async () => {
    const NOTE = `${RULE_DIR}/notes.md`;
    await commitTheCollectionAndItsRule();
    await withThePeerPushing(
      (other) => fs.writeFile(path.join(other, ...NOTE.split('/')), 'the peer’s notes\n', 'utf-8'),
      async () => {
        const head = await harness.git('rev-parse', 'HEAD');
        const moved = await swapForALink(RULE_DIR);

        expect(await harness.runtime.pull(harness.workspaceId)).toMatchObject({
          ok: false,
          reason: 'foreign-invalid',
          detail: `"${RULE_DIR}/" is a link, on the way to "${NOTE}"`,
        });
        await delay(TREE_AT_REST_MS);
        expect([engineHoldsTheRule(), rulesInTheCollection()]).toEqual([true, [RULE_UID]]);
        expect(await harness.git('rev-parse', 'HEAD')).toBe(head);
        expect((await fs.lstat(inTree(RULE_DIR))).isSymbolicLink()).toBe(true);
        expect(await fs.readdir(moved)).toEqual(['rule.yaml']);
        expect(rows()).toEqual([`${RULE_DIR}/ :: ${NOT_WRITTEN}`]);
      },
    );
  });

  it('a Pull that merges the peer’s edit of a rule whose own file is a link here records the rule as a file, as the engine holds it', {
    timeout: 30_000,
  }, async () => {
    await commitTheCollectionAndItsRule();
    await withThePeerPushing(
      (other) =>
        fs.writeFile(
          path.join(other, ...RULE_FILE.split('/')),
          RULE_TEXT.replace('Block probes', 'Block all'),
          'utf-8',
        ),
      async () => {
        await writeByHand('README.md', 'A workspace of mine.\n');
        expect(
          await harness.runtime.userCommit(harness.workspaceId, { message: 'a readme', paths: ['README.md'] }),
        ).toMatchObject({ ok: true });
        const moved = await swapForALink(RULE_FILE);
        const branch = await harness.git('rev-parse', '--abbrev-ref', 'HEAD');

        expect(await harness.runtime.pull(harness.workspaceId)).toMatchObject({ ok: true, upToDate: false });
        expect(ruleOf(RULE_UID)?.name).toBe('Block all');
        expect(await harness.git('ls-tree', 'HEAD', '--', RULE_FILE)).toMatch(/^100644 /);
        expect(await harness.git('show', `HEAD:${RULE_FILE}`)).toContain('name: Block all');
        expect(await harness.git('diff', '--name-status', `origin/${branch}`, 'HEAD')).toBe('A\tREADME.md');
        // The link is the user's still, and what it points at is as they left it.
        expect((await fs.lstat(inTree(RULE_FILE))).isSymbolicLink()).toBe(true);
        expect(await fs.readFile(moved, 'utf-8')).toBe(RULE_TEXT);
        expect(rows()).toEqual([`${RULE_FILE} :: ${NOT_WRITTEN}`]);
      },
    );
  });
});

describe('the workspace-tree runtime: a collection’s order where one side of a pull holds no rule', () => {
  const OTHER_UID = 'bbbbbbbb';
  const OTHER_SEGMENT = `other-${OTHER_UID}`;
  const OTHER_FILE = `${COLLECTION_DIR}/${OTHER_SEGMENT}/rule.yaml`;
  const OTHER_TEXT = RULE_TEXT.replace(RULE_UID, OTHER_UID);
  const ORDER_OF_THE_RULE = `order:\n  - block-probes-${RULE_UID}\n`;
  const ORDER_OF_THE_OTHER = `order:\n  - ${OTHER_SEGMENT}\n`;
  const manifestOnDisk = (): Promise<string> => fs.readFile(inTree(COLLECTION_FILE), 'utf-8');

  /** The collection's manifest in the peer's clone, its listed order replaced. */
  async function relistInThePeer(other: string, order: string): Promise<void> {
    const file = path.join(other, ...COLLECTION_FILE.split('/'));
    const text = await fs.readFile(file, 'utf-8');
    expect(text).toContain(ORDER_OF_THE_RULE);
    await fs.writeFile(file, text.replace(ORDER_OF_THE_RULE, order), 'utf-8');
  }

  it('the peer deleted the collection’s last rule and the branch added one there: its own stays, alone in the order — nothing is asked', {
    timeout: 30_000,
  }, async () => {
    await commitTheCollectionAndItsRule();
    await withThePeerPushing(
      async (other) => {
        // As the app writes it: a collection that holds nothing carries no `order`.
        await fs.rm(path.join(other, ...RULE_DIR.split('/')), { recursive: true });
        await relistInThePeer(other, '');
      },
      async () => {
        await writeByHand(OTHER_FILE, OTHER_TEXT);
        await until('the engine takes the second rule in', () => rulesInTheCollection().includes(OTHER_UID), 5_000);
        expect(await harness.runtime.commit(harness.workspaceId, 'second rule')).toMatchObject({
          ok: true,
          committed: true,
        });

        expect(await harness.runtime.pull(harness.workspaceId)).toMatchObject({ ok: true, upToDate: false });
        await until('the engine reads the rule gone', () => !engineHoldsTheRule(), 8_000);
        await delay(TREE_AT_REST_MS);
        expect(rulesInTheCollection()).toEqual([OTHER_UID]);
        expect(await manifestOnDisk()).toContain(ORDER_OF_THE_OTHER);
        expect(await harness.git('status', '--porcelain')).toBe('');
      },
    );
  });

  it('the peer added a rule beside one and the branch deleted that one, its last: the added rule lands alone — nothing is asked', {
    timeout: 30_000,
  }, async () => {
    await commitTheCollectionAndItsRule();
    await withThePeerPushing(
      async (other) => {
        await fs.mkdir(path.dirname(path.join(other, ...OTHER_FILE.split('/'))), { recursive: true });
        await fs.writeFile(path.join(other, ...OTHER_FILE.split('/')), OTHER_TEXT, 'utf-8');
        await relistInThePeer(other, `${ORDER_OF_THE_RULE}  - ${OTHER_SEGMENT}\n`);
      },
      async () => {
        await deleteAndCommit();
        expect(await manifestOnDisk()).not.toContain('order:');

        expect(await harness.runtime.pull(harness.workspaceId)).toMatchObject({ ok: true, upToDate: false });
        await until('the engine takes the peer’s rule in', () => rulesInTheCollection().includes(OTHER_UID), 8_000);
        await delay(TREE_AT_REST_MS);
        expect(engineHoldsTheRule()).toBe(false);
        expect(rulesInTheCollection()).toEqual([OTHER_UID]);
        expect(await manifestOnDisk()).toContain(ORDER_OF_THE_OTHER);
        expect(await harness.git('status', '--porcelain')).toBe('');
      },
    );
  });
});

describe("the workspace-tree runtime: the Git card's rows after a pass", () => {
  const BROKEN_FILE = 'rules/broken-colbbbbb/_collection.yaml';
  const REFUSED_FILE = 'rules/broken-colbbbbb/inside-bbbbbbbb/rule.yaml';
  const rows = () => harness.runtime.issues(harness.workspaceId);

  it('the row of a rule the workspace has no container for stands after a Pull', { timeout: 30_000 }, async () => {
    await writeCollectionByHand();
    expect(await harness.runtime.commit(harness.workspaceId, 'seed')).toMatchObject({ ok: true, committed: true });
    await withTheBranchPushed(async () => {
      await writeByHand(BROKEN_FILE, 'schemaVersion: 5\nuid: [not a string\n');
      await writeByHand(REFUSED_FILE, RULE_TEXT.replace(RULE_UID, 'bbbbbbbb'));
      await until('the sweep raises both rows', () => rows().length === 2, 8_000);
      const raised = rows();
      expect(raised).toEqual([
        expect.objectContaining({ path: BROKEN_FILE }),
        {
          path: REFUSED_FILE,
          message: 'rule inside no collection or folder of the workspace — skipped',
          uncontainedIn: 'rules/broken-colbbbbb',
        },
      ]);

      expect(await harness.runtime.pull(harness.workspaceId)).toMatchObject({ ok: true, upToDate: true });
      expect(rows()).toEqual(raised);
    });
  });

  it('a rule a Pull brings whose directory is a link here is not written through it: the engine holds the rule, and the flush’s row stands after the Pull', {
    timeout: 30_000,
  }, async () => {
    const PEER_DIR = `${COLLECTION_DIR}/delay-probes-bbbbbbbb`;
    await commitTheCollectionAndItsRule();
    const other = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-tree-runtime-other-'));
    const outside = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-tree-runtime-outside-'));
    try {
      await withTheBranchPushed(async () => {
        const branch = await harness.git('rev-parse', '--abbrev-ref', 'HEAD');
        await harness.git('clone', '-q', '-b', branch, await harness.git('remote', 'get-url', 'origin'), other);
        await fs.mkdir(path.join(other, ...PEER_DIR.split('/')));
        await fs.writeFile(
          path.join(other, ...PEER_DIR.split('/'), 'rule.yaml'),
          RULE_TEXT.replace(RULE_UID, 'bbbbbbbb').replace('Block probes', 'Delay probes'),
          'utf-8',
        );
        await harness.git('-C', other, 'add', '-A');
        await harness.git('-C', other, 'commit', '-q', '-m', 'a rule');
        await harness.git('-C', other, 'push', '-q');
        await fs.symlink(outside, inTree(PEER_DIR));
        await delay(TREE_AT_REST_MS);
        expect(rows()).toEqual([]);

        expect(await harness.runtime.pull(harness.workspaceId)).toMatchObject({ ok: true, upToDate: false });
        await delay(TREE_AT_REST_MS);
        expect(await fs.readdir(outside)).toEqual([]);
        expect(ruleOf('bbbbbbbb')?.path).toBe(PEER_DIR);
        // The pull read the disk for its rows after it wrote: the flush's row is not the reading's to drop.
        expect(rows()).toEqual([{ path: `${PEER_DIR}/`, message: 'is a link — not written' }]);
        // A file nothing wrote is not recorded as gone: the pull's own commit leaves it as the peer's commit has it.
        expect((await harness.git('ls-tree', '-r', '--name-only', 'HEAD')).split('\n')).toContain(
          `${PEER_DIR}/rule.yaml`,
        );
      });
    } finally {
      await fs.rm(other, { recursive: true, force: true });
      await fs.rm(outside, { recursive: true, force: true });
    }
  });

  it("a held collection's manifest removed by hand while its rule is left is written again — nothing deleted, no row, by the sweep or after a Pull", {
    timeout: 30_000,
  }, async () => {
    await commitTheCollectionAndItsRule();
    await withTheBranchPushed(async () => {
      await delay(TREE_AT_REST_MS);
      await fs.rm(inTree(COLLECTION_FILE));
      await until('the manifest is written again', () => isThere(COLLECTION_FILE), 8_000);
      await delay(TREE_AT_REST_MS);
      // Not empty: the collection stays, its rule in it, and the pass says what it left out.
      expect(engineHoldsTheCollection()).toBe(true);
      expect(rulesInTheCollection()).toEqual([RULE_UID]);
      expect(await isThere(RULE_FILE)).toBe(true);
      expect(rows()).toEqual([]);
      expect(harness.logged.filter((line) => line.includes('left out'))).toEqual([
        expect.stringContaining(`${COLLECTION_FILE} (not-empty)`),
      ]);

      expect(await harness.runtime.pull(harness.workspaceId)).toMatchObject({ ok: true, upToDate: true });
      expect(engineHoldsTheCollection()).toBe(true);
      expect(rows()).toEqual([]);
    });
  });

  it("a held folder's directory renamed above it and its manifest removed there keeps the folder and its rule — nothing deleted, no row", {
    timeout: 30_000,
  }, async () => {
    const AUTH = `${COLLECTION_DIR}/auth-fol0000f`;
    const RENAMED = `${COLLECTION_DIR}/authz-fol0000f`;
    const DEEP_FILE = `${AUTH}/deep-fol0000d/_folder.yaml`;
    const INNER_DIR = `${AUTH}/deep-fol0000d/inner-${RULE_UID}`;
    const engineHoldsTheInnerFolder = (): boolean =>
      snapshotFolderPostStates(harness.workspaceId).some((state) => state.folder.uid === 'fol0000d');
    await writeCollectionByHand();
    await writeByHand(`${AUTH}/_folder.yaml`, 'schemaVersion: 5\nuid: fol0000f\nname: Auth\n');
    await writeByHand(DEEP_FILE, 'schemaVersion: 5\nuid: fol0000d\nname: Deep\n');
    await writeByHand(`${INNER_DIR}/rule.yaml`, RULE_TEXT);
    await until('the engine takes the rule in', engineHoldsTheRule, 8_000);
    expect(await harness.runtime.commit(harness.workspaceId, 'seed')).toMatchObject({ ok: true, committed: true });
    await delay(TREE_AT_REST_MS);

    await fs.rename(inTree(AUTH), inTree(RENAMED));
    await fs.rm(inTree(`${RENAMED}/deep-fol0000d/_folder.yaml`));
    await until(
      'the inner manifest is written again where the engine holds the folder',
      () => isThere(DEEP_FILE),
      8_000,
    );
    await delay(TREE_AT_REST_MS);

    expect(engineHoldsTheInnerFolder()).toBe(true);
    expect(ruleOf(RULE_UID)?.path).toBe(INNER_DIR);
    expect(await isThere(`${INNER_DIR}/rule.yaml`)).toBe(true);
    expect(await isThere(RENAMED)).toBe(false);
    expect(rows()).toEqual([]);
    expect(await harness.git('status', '--porcelain')).toBe('');
  });

  describe("a copy of a held container's directory, sorted before it", () => {
    const COPY_DIR = `rules/aaa-${COLLECTION_UID}`;
    const COPY_ROWS = [
      {
        path: `${COPY_DIR}/_collection.yaml`,
        message: `duplicate uid "${COLLECTION_UID}" — entity skipped`,
        duplicateOf: COLLECTION_UID,
      },
      {
        path: `${COPY_DIR}/block-probes-${RULE_UID}/rule.yaml`,
        message: `duplicate uid "${RULE_UID}" — entity skipped`,
        duplicateOf: RULE_UID,
      },
    ];
    const collectionDir = (): string | undefined =>
      snapshotCollectionPostStates(harness.workspaceId).find((state) => state.collection.uid === COLLECTION_UID)
        ?.collection.path;

    /** The collection where the engine held it, its rule in it, both files on disk. */
    async function expectTheCollectionWhereItWas(): Promise<void> {
      expect(collectionDir()).toBe(COLLECTION_DIR);
      expect(ruleOf(RULE_UID)?.path).toBe(RULE_DIR);
      expect(rulesInTheCollection()).toEqual([RULE_UID]);
      expect(await isThere(COLLECTION_FILE)).toBe(true);
      expect(await isThere(RULE_FILE)).toBe(true);
    }

    it('a hand copy of a collection is a duplicate with its two rows — the collection stays where it is, and removing the copy deletes nothing', {
      timeout: 30_000,
    }, async () => {
      await commitTheCollectionAndItsRule();
      await delay(TREE_AT_REST_MS);

      await fs.cp(inTree(COLLECTION_DIR), inTree(COPY_DIR), { recursive: true });
      await until('the sweep raises the two rows of the copy', () => rows().length === 2, 8_000);
      await delay(TREE_AT_REST_MS);
      expect(rows()).toEqual(COPY_ROWS);
      await expectTheCollectionWhereItWas();

      await fs.rm(inTree(COPY_DIR), { recursive: true });
      await until('the rows leave with the copy', () => rows().length === 0, 8_000);
      await delay(TREE_AT_REST_MS);
      await expectTheCollectionWhereItWas();
      expect(await harness.git('status', '--porcelain')).toBe('');
    });

    it('a pull that brings such a copy of a collection applies nothing — the collection stays where it is, the two rows', {
      timeout: 30_000,
    }, async () => {
      await commitTheCollectionAndItsRule();
      const other = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-tree-runtime-other-'));
      try {
        await withTheBranchPushed(async () => {
          const branch = await harness.git('rev-parse', '--abbrev-ref', 'HEAD');
          await harness.git('clone', '-q', '-b', branch, await harness.git('remote', 'get-url', 'origin'), other);
          await fs.cp(path.join(other, ...COLLECTION_DIR.split('/')), path.join(other, ...COPY_DIR.split('/')), {
            recursive: true,
          });
          await harness.git('-C', other, 'add', '-A');
          await harness.git('-C', other, 'commit', '-q', '-m', 'copy');
          await harness.git('-C', other, 'push', '-q');

          expect(await harness.runtime.pull(harness.workspaceId)).toMatchObject({
            ok: true,
            upToDate: false,
            applied: 0,
          });
          await delay(TREE_AT_REST_MS);
          expect(rows()).toEqual(COPY_ROWS);
          await expectTheCollectionWhereItWas();
          expect(await isThere(`${COPY_DIR}/_collection.yaml`)).toBe(true);
          expect(await harness.git('status', '--porcelain')).toBe('');
        });
      } finally {
        await fs.rm(other, { recursive: true, force: true });
      }
    });

    it('a hand edit of a held folder is read though such a copy of it sits under a collection that does not read', {
      timeout: 30_000,
    }, async () => {
      const FOLDER_FILE = `${COLLECTION_DIR}/auth-fol0000f/_folder.yaml`;
      const UNREAD_FILE = 'rules/aaa-broken-colbbbbb/_collection.yaml';
      const FOLDER_COPY = 'rules/aaa-broken-colbbbbb/auth-fol0000f';
      const folderText = (name: string): string => `schemaVersion: 5\nuid: fol0000f\nname: ${name}\n`;
      const folderName = (): string | undefined =>
        snapshotFolderPostStates(harness.workspaceId).find((state) => state.folder.uid === 'fol0000f')?.folder.name;
      await writeCollectionByHand();
      await writeByHand(FOLDER_FILE, folderText('Auth'));
      await until('the engine takes the hand-written folder in', () => folderName() === 'Auth', 5_000);
      expect(await harness.runtime.commit(harness.workspaceId, 'seed')).toMatchObject({ ok: true, committed: true });
      await delay(TREE_AT_REST_MS);

      await writeByHand(UNREAD_FILE, 'schemaVersion: 5\nuid: [not a string\n');
      await writeByHand(`${FOLDER_COPY}/_folder.yaml`, folderText('Auth'));
      await until('the sweep raises the two rows of the copy', () => rows().length === 2, 8_000);

      await writeByHand(FOLDER_FILE, folderText('Gate'));
      await until('the engine reads the hand edit of the held folder', () => folderName() === 'Gate', 8_000);
      await delay(TREE_AT_REST_MS);
      expect(rows()).toEqual([
        expect.objectContaining({ path: UNREAD_FILE }),
        {
          path: `${FOLDER_COPY}/_folder.yaml`,
          message: 'folder inside no collection or folder of the workspace — skipped',
          uncontainedIn: 'rules/aaa-broken-colbbbbb',
        },
      ]);
    });
  });
});

describe('the workspace-tree runtime: a rule a pass brings whose directory is a link here — the pass’s commit holds it', () => {
  const PEER_DIR = `${COLLECTION_DIR}/delay-probes-bbbbbbbb`;
  const PEER_FILE = `${PEER_DIR}/rule.yaml`;
  const PEER_TEXT = RULE_TEXT.replace(RULE_UID, 'bbbbbbbb').replace('Block probes', 'Delay probes');
  const filesOf = async (rev: string): Promise<string[]> =>
    (await harness.git('ls-tree', '-r', '--name-only', rev)).split('\n');
  const changedSince = async (rev: string): Promise<string[]> =>
    (await harness.git('diff', '--name-only', rev, 'HEAD')).split('\n');

  /** `run` with the collection and its rule committed, an empty folder `other` for a clone, and `outside` for the link. */
  async function withACloneAndAFolderOutside(run: (other: string, outside: string) => Promise<void>): Promise<void> {
    await commitTheCollectionAndItsRule();
    const other = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-tree-runtime-other-'));
    const outside = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-tree-runtime-outside-'));
    try {
      await run(other, outside);
      // Whatever the pass recorded, it wrote nothing where the link points.
      expect(await fs.readdir(outside)).toEqual([]);
    } finally {
      await fs.rm(other, { recursive: true, force: true });
      await fs.rm(outside, { recursive: true, force: true });
    }
  }

  /** The peer's rule written and staged in the clone. */
  async function stageThePeerRule(other: string): Promise<void> {
    await fs.mkdir(path.join(other, ...PEER_DIR.split('/')));
    await fs.writeFile(path.join(other, ...PEER_FILE.split('/')), PEER_TEXT, 'utf-8');
    await harness.git('-C', other, 'add', '-A');
  }

  /** A link put where the rule's directory goes, and the tree at rest again. */
  async function linkTheRuleDirectory(outside: string): Promise<void> {
    await fs.symlink(outside, inTree(PEER_DIR));
    await delay(TREE_AT_REST_MS);
  }

  it('a Pull the branch is ahead of records the peer’s rule in its merge commit: nothing is deleted against the peer’s head', {
    timeout: 30_000,
  }, async () => {
    await withACloneAndAFolderOutside(async (other, outside) => {
      await withTheBranchPushed(async () => {
        const branch = await harness.git('rev-parse', '--abbrev-ref', 'HEAD');
        await harness.git('clone', '-q', '-b', branch, await harness.git('remote', 'get-url', 'origin'), other);
        await stageThePeerRule(other);
        await harness.git('-C', other, 'commit', '-q', '-m', 'a rule');
        await harness.git('-C', other, 'push', '-q');
        await writeByHand('README.md', 'A workspace of mine.\n');
        await delay(TREE_AT_REST_MS);
        expect(await harness.runtime.commit(harness.workspaceId, 'a readme')).toMatchObject({ ok: true });
        await linkTheRuleDirectory(outside);

        expect(await harness.runtime.pull(harness.workspaceId)).toMatchObject({ ok: true, upToDate: false });
        expect(ruleOf('bbbbbbbb')?.path).toBe(PEER_DIR);
        expect(await filesOf('HEAD')).toContain(PEER_FILE);
        // Against the peer's head the merge holds the local commit and the order the engine wrote — the rule as the peer has it.
        expect(await changedSince('HEAD^2')).toEqual(['README.md', COLLECTION_FILE]);
      });
    });
  });

  it('a Cherry-Pick of the commit that adds the rule records the rule beside the order that names it', {
    timeout: 30_000,
  }, async () => {
    await withACloneAndAFolderOutside(async (other, outside) => {
      await harness.git('clone', '-q', harness.rootDir, other);
      await harness.git('-C', other, 'checkout', '-q', '-b', 'side');
      await stageThePeerRule(other);
      await harness.git('-C', other, 'commit', '-q', '-m', 'a rule');
      await harness.git('fetch', '-q', other, 'side:side');
      await linkTheRuleDirectory(outside);

      expect(
        await harness.runtime.applyCommit(harness.workspaceId, await harness.git('rev-parse', 'side'), 'pick'),
      ).toMatchObject({ ok: true });
      expect(await changedSince('HEAD^')).toEqual([COLLECTION_FILE, PEER_FILE]);
      expect(await harness.git('show', `HEAD:${PEER_FILE}`)).toBe(await harness.git('show', `side:${PEER_FILE}`));
    });
  });

  it('a Cherry-Pick of a change elsewhere leaves that rule alone: one commit, the pick’s own file in it — nothing committed first', {
    timeout: 30_000,
  }, async () => {
    await withACloneAndAFolderOutside(async (other, outside) => {
      await harness.git('clone', '-q', harness.rootDir, other);
      await harness.git('-C', other, 'checkout', '-q', '-b', 'side');
      await stageThePeerRule(other);
      await harness.git('-C', other, 'commit', '-q', '-m', 'a rule');
      const added = await harness.git('-C', other, 'rev-parse', 'HEAD');
      await fs.writeFile(
        path.join(other, ...RULE_FILE.split('/')),
        RULE_TEXT.replace('enabled: true', 'enabled: false'),
      );
      await harness.git('-C', other, 'commit', '-q', '-a', '-m', 'the first rule off');
      await harness.git('fetch', '-q', other, 'side:side');
      await linkTheRuleDirectory(outside);
      expect(await harness.runtime.applyCommit(harness.workspaceId, added, 'pick')).toMatchObject({ ok: true });
      const commits = Number(await harness.git('rev-list', '--count', 'HEAD'));

      // The engine holds the peer's rule, HEAD holds its file, the disk holds a link: the flush before this pass is refused it.
      expect(
        await harness.runtime.applyCommit(harness.workspaceId, await harness.git('rev-parse', 'side'), 'pick'),
      ).toMatchObject({ ok: true });
      expect(Number(await harness.git('rev-list', '--count', 'HEAD'))).toBe(commits + 1);
      expect(await changedSince('HEAD^')).toEqual([RULE_FILE]);
    });
  });

  it('a Revert of the commit that deleted the rule records the rule back beside the order that names it', {
    timeout: 30_000,
  }, async () => {
    await withACloneAndAFolderOutside(async (other, outside) => {
      await withTheBranchPushed(async () => {
        const branch = await harness.git('rev-parse', '--abbrev-ref', 'HEAD');
        await harness.git('clone', '-q', '-b', branch, await harness.git('remote', 'get-url', 'origin'), other);
        await stageThePeerRule(other);
        await harness.git('-C', other, 'commit', '-q', '-m', 'a rule');
        await harness.git('-C', other, 'rm', '-q', '-r', PEER_DIR);
        await harness.git('-C', other, 'commit', '-q', '-m', 'the rule deleted');
        await harness.git('-C', other, 'push', '-q');
        expect(await harness.runtime.pull(harness.workspaceId)).toMatchObject({ ok: true, upToDate: false });
        expect(await filesOf('HEAD')).not.toContain(PEER_FILE);
        await linkTheRuleDirectory(outside);

        const deletion = await harness.git('-C', other, 'rev-parse', 'HEAD');
        expect(await harness.runtime.applyCommit(harness.workspaceId, deletion, 'revert')).toMatchObject({ ok: true });
        expect(await changedSince('HEAD^')).toEqual([COLLECTION_FILE, PEER_FILE]);
      });
    });
  });

  /**
   * `run` with the peer's rule pulled while a link stands at its directory: the engine holds the rule, HEAD holds its
   * file and the disk holds the link, so the flush before the next pass is refused it. `head` is HEAD as the pull left it.
   */
  async function withTheRulePulledBeneathALink(run: (other: string, head: string) => Promise<void>): Promise<void> {
    await withACloneAndAFolderOutside(async (other, outside) => {
      await withTheBranchPushed(async () => {
        const branch = await harness.git('rev-parse', '--abbrev-ref', 'HEAD');
        await harness.git('clone', '-q', '-b', branch, await harness.git('remote', 'get-url', 'origin'), other);
        await stageThePeerRule(other);
        await harness.git('-C', other, 'commit', '-q', '-m', 'a rule');
        await harness.git('-C', other, 'push', '-q');
        await linkTheRuleDirectory(outside);
        expect(await harness.runtime.pull(harness.workspaceId)).toMatchObject({ ok: true, upToDate: false });
        expect(await filesOf('HEAD')).toContain(PEER_FILE);
        await run(other, await harness.git('rev-parse', 'HEAD'));
      });
    });
  }

  /** The rescue branch a resolution cut, by the commit it stands on. */
  const rescuedHead = (): Promise<string> =>
    harness.git('for-each-ref', '--format=%(objectname)', 'refs/heads/oh-rescue-*');

  it('a Pull of a change elsewhere, where HEAD’s own tree does not read whole and no document is carried, leaves that rule alone — nothing committed first', {
    timeout: 60_000,
  }, async () => {
    const UNREAD_FILE = 'rules/broken-colbbbbb/_collection.yaml';
    await writeByHand(UNREAD_FILE, 'schemaVersion: 5\nuid: [not a string\n');
    await withTheRulePulledBeneathALink(async (other, head) => {
      expect(await filesOf('HEAD')).toContain(UNREAD_FILE);
      await fs.writeFile(
        path.join(other, ...RULE_FILE.split('/')),
        RULE_TEXT.replace('enabled: true', 'enabled: false'),
      );
      await harness.git('-C', other, 'commit', '-q', '-a', '-m', 'the first rule off');
      await harness.git('-C', other, 'push', '-q');

      const pulled = await harness.runtime.pull(harness.workspaceId);
      expect(pulled).toMatchObject({ ok: true, upToDate: false });
      expect(pulled).not.toHaveProperty('committedLocal');
      expect(await harness.git('rev-parse', 'HEAD^')).toBe(head);
    });
  });

  it('a rewritten history taken whole whose head holds the rule records the rule as the engine holds it: the peer’s own spelling of the file is not left in the commit', {
    timeout: 60_000,
  }, async () => {
    await withACloneAndAFolderOutside(async (other, outside) => {
      await withTheBranchPushed(async () => {
        const branch = await harness.git('rev-parse', '--abbrev-ref', 'HEAD');
        await harness.git('clone', '-q', '-b', branch, await harness.git('remote', 'get-url', 'origin'), other);
        expect(await harness.runtime.pull(harness.workspaceId)).toMatchObject({ ok: true, upToDate: true });
        // The peer's file as no flush writes it: the engine reads the same rule and plans its own text.
        await fs.mkdir(path.join(other, ...PEER_DIR.split('/')));
        await fs.writeFile(
          path.join(other, ...PEER_FILE.split('/')),
          PEER_TEXT.replace('name: Delay probes', 'name: "Delay probes"'),
          'utf-8',
        );
        await harness.git('-C', other, 'add', '-A');
        await harness.git('-C', other, 'commit', '-q', '--amend', '-m', 'seed, rewritten');
        await harness.git('-C', other, 'push', '-q', '--force');
        await linkTheRuleDirectory(outside);

        expect(await harness.runtime.resolveForcePush(harness.workspaceId, 'abandon')).toMatchObject({ ok: true });
        expect(ruleOf('bbbbbbbb')?.path).toBe(PEER_DIR);
        expect(await harness.git('show', `HEAD:${PEER_FILE}`)).toBe(PEER_TEXT.trimEnd());
      });
    });
  });

  it('a rewritten history resolved by rescue leaves that rule alone: the rescue branch is the head as it was — nothing committed first', {
    timeout: 60_000,
  }, async () => {
    await withTheRulePulledBeneathALink(async (other, head) => {
      // The peer rewrites its commit's message alone: both heads hold the rule's file alike.
      await harness.git('-C', other, 'commit', '-q', '--amend', '-m', 'a rule, rewritten');
      await harness.git('-C', other, 'push', '-q', '--force');

      const resolved = await harness.runtime.resolveForcePush(harness.workspaceId, 'rescue');
      expect(resolved).toMatchObject({ ok: true, rescueBranch: expect.stringMatching(/^oh-rescue-/) });
      expect(resolved).not.toHaveProperty('committedLocal');
      expect(await rescuedHead()).toBe(head);
    });
  });

  it('a rewritten history whose head holds that rule changed, resolved by rescue, commits nothing of the rule first: git’s status reads its file deleted, and the engine holds it as HEAD has it', {
    timeout: 60_000,
  }, async () => {
    await withTheRulePulledBeneathALink(async (other, head) => {
      expect((await harness.git('ls-files', '--deleted')).split('\n')).toContain(PEER_FILE);
      // The peer rewrites its commit with the rule off: the two heads hold the rule's file differently.
      await fs.writeFile(
        path.join(other, ...PEER_FILE.split('/')),
        PEER_TEXT.replace('enabled: true', 'enabled: false'),
      );
      await harness.git('-C', other, 'commit', '-q', '-a', '--amend', '-m', 'a rule, rewritten off');
      await harness.git('-C', other, 'push', '-q', '--force');

      const resolved = await harness.runtime.resolveForcePush(harness.workspaceId, 'rescue');
      expect(resolved).toMatchObject({ ok: true, rescueBranch: expect.stringMatching(/^oh-rescue-/) });
      expect(resolved).not.toHaveProperty('committedLocal');
      expect(await rescuedHead()).toBe(head);
      expect(ruleOf('bbbbbbbb')?.enabled).toBe(false);
    });
  });
});

describe('the workspace-tree runtime: a spec file a pull brings too large to read', () => {
  const SPEC_FILE = 'specs/pets-ssssssss/spec.yaml';
  const SPEC_INDEX = 'specs/pets-ssssssss/index.yaml';
  const SMALL = 'openapi: 3.1.0\n';
  const THIRD = 'openapi: 3.1.0\ninfo:\n  title: third\n';
  const specText = (name: string): string =>
    `schemaVersion: 5\nuid: ssssssss\nname: ${name}\nformat: openapi-3.1\nrootFileUid: ffffffff\nfiles:\n  - uid: ffffffff\n    fileName: index.yaml\n`;
  const specOf = () => snapshotSpecPostStates(harness.workspaceId).find(({ spec }) => spec.uid === 'ssssssss')?.spec;

  it('the engine keeps its own spec beside the peer’s file on disk, and takes the peer’s once the file is small again', {
    timeout: 60_000,
  }, async () => {
    await writeByHand(SPEC_FILE, specText('Pets'));
    await writeByHand(SPEC_INDEX, SMALL);
    await until('the engine takes the hand-written spec in', () => specOf()?.files[0]?.content === SMALL, 5_000);
    expect(await harness.runtime.commit(harness.workspaceId, 'seed')).toMatchObject({ ok: true, committed: true });
    const remote = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-tree-runtime-remote-'));
    const other = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-tree-runtime-other-'));
    const inPeer = (relative: string): string => path.join(other, ...relative.split('/'));
    const peerPushes = async (message: string): Promise<string> => {
      await harness.git('-C', other, 'add', '-A');
      await harness.git('-C', other, 'commit', '-q', '-m', message);
      await harness.git('-C', other, 'push', '-q');
      return harness.git('-C', other, 'rev-parse', 'HEAD');
    };
    try {
      const branch = await harness.git('rev-parse', '--abbrev-ref', 'HEAD');
      await harness.git('init', '-q', '--bare', remote);
      await harness.git('remote', 'add', 'origin', remote);
      await harness.git('push', '-q', '-u', 'origin', branch);
      await harness.git('clone', '-q', '-b', branch, remote, other);

      await fs.writeFile(inPeer(SPEC_FILE), specText('Pets (peer)'), 'utf-8');
      await fs.writeFile(inPeer(SPEC_INDEX), '#'.repeat(TREE_FILE_MAX_BYTES + 1), 'utf-8');
      const grown = await peerPushes('the spec file grown past the limit, the spec renamed');

      expect(await harness.runtime.pull(harness.workspaceId)).toMatchObject({ ok: true, upToDate: false });
      await delay(TREE_AT_REST_MS);
      // The pull recorded nothing over the peer's file, and the engine's spec is as it was.
      expect(await harness.git('rev-parse', 'HEAD')).toBe(grown);
      expect(await harness.git('status', '--porcelain')).toBe('');
      expect((await fs.stat(inTree(SPEC_INDEX))).size).toBe(TREE_FILE_MAX_BYTES + 1);
      expect(specOf()).toMatchObject({ name: 'Pets', files: [{ content: SMALL }] });
      expect(harness.runtime.issues(harness.workspaceId)).toEqual([
        { path: SPEC_INDEX, message: 'larger than 16 MB — skipped' },
        { path: SPEC_FILE, message: '"index.yaml" was not read — skipped' },
      ]);

      await fs.writeFile(inPeer(SPEC_INDEX), THIRD, 'utf-8');
      const shrunk = await peerPushes('the spec file small again');

      expect(await harness.runtime.pull(harness.workspaceId)).toMatchObject({ ok: true, upToDate: false });
      await until('the engine takes the peer’s spec', () => specOf()?.name === 'Pets (peer)', 8_000);
      await delay(TREE_AT_REST_MS);
      expect(specOf()?.files[0]?.content).toBe(THIRD);
      expect(await fs.readFile(inTree(SPEC_INDEX), 'utf-8')).toBe(THIRD);
      expect(await harness.git('rev-parse', 'HEAD')).toBe(shrunk);
      expect(await harness.git('status', '--porcelain')).toBe('');
      expect(harness.runtime.issues(harness.workspaceId)).toEqual([]);
    } finally {
      await fs.rm(remote, { recursive: true, force: true });
      await fs.rm(other, { recursive: true, force: true });
    }
  });
});

describe('the workspace-tree runtime: Delete… and the folder’s boundary', () => {
  it('a file that lies through a link is not deleted: the pass stops at it, and the file deleted before it is gone', {
    timeout: 30_000,
  }, async () => {
    const outside = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-tree-runtime-outside-'));
    try {
      await fs.writeFile(path.join(outside, 'victim.txt'), 'as its owner left it\n', 'utf-8');
      await writeByHand('loose.md', 'mine\n');
      await fs.symlink(outside, inTree('linked'));

      expect(await harness.runtime.deletePaths(harness.workspaceId, ['loose.md', 'linked/victim.txt'])).toEqual({
        ok: false,
        reason: 'delete-failed',
        deleted: 1,
        detail: '"linked/" is a link, on the way to "linked/victim.txt"',
      });
      expect(await isThere('loose.md')).toBe(false);
      expect(await fs.readFile(path.join(outside, 'victim.txt'), 'utf-8')).toBe('as its owner left it\n');
    } finally {
      await fs.rm(outside, { recursive: true, force: true });
    }
  });
});

describe('the workspace-tree runtime: a text put in the place of a working file', () => {
  const COMMITTED = 'A workspace of mine.\n';
  const EDITED = 'A workspace of mine.\nEdited by John Doe.\n';

  it('is written where the file still reads as the text it stands in for, under the file’s mode', {
    timeout: 30_000,
  }, async () => {
    await writeByHand('README.md', EDITED);
    await fs.chmod(inTree('README.md'), 0o755);

    expect(await harness.runtime.replaceFileText(harness.workspaceId, 'README.md', EDITED, COMMITTED)).toEqual({
      ok: true,
    });
    expect(await fs.readFile(inTree('README.md'), 'utf-8')).toBe(COMMITTED);
    if (process.platform !== 'win32') expect((await fs.stat(inTree('README.md'))).mode & 0o777).toBe(0o755);
    // And back: the call has no direction of its own.
    expect(await harness.runtime.replaceFileText(harness.workspaceId, 'README.md', COMMITTED, EDITED)).toEqual({
      ok: true,
    });
    expect(await fs.readFile(inTree('README.md'), 'utf-8')).toBe(EDITED);
  });

  it('is not written where the file reads as anything else, or is gone: `changed`, and the file as it was', {
    timeout: 30_000,
  }, async () => {
    await writeByHand('README.md', 'Edited since.\n');
    expect(await harness.runtime.replaceFileText(harness.workspaceId, 'README.md', EDITED, COMMITTED)).toEqual({
      ok: false,
      reason: 'changed',
    });
    expect(await fs.readFile(inTree('README.md'), 'utf-8')).toBe('Edited since.\n');

    await fs.rm(inTree('README.md'));
    expect(await harness.runtime.replaceFileText(harness.workspaceId, 'README.md', EDITED, COMMITTED)).toEqual({
      ok: false,
      reason: 'changed',
    });
    expect(await isThere('README.md')).toBe(false);
  });

  it('is refused for a path no tree holds and for a text larger than a diff shows, before anything is read', async () => {
    const large = 'x'.repeat(COMMIT_FILE_DIFF_MAX_BYTES + 1);
    for (const [filePath, was, text] of [
      ['../README.md', EDITED, COMMITTED],
      ['README.md', large, COMMITTED],
      ['README.md', EDITED, large],
    ]) {
      expect(await harness.runtime.replaceFileText(harness.workspaceId, filePath, was, text)).toEqual({
        ok: false,
        reason: 'unknown-path',
      });
    }
    expect(await harness.runtime.replaceFileText('ws-john-doe-unbound', 'README.md', EDITED, COMMITTED)).toEqual({
      ok: false,
      reason: 'not-bound',
    });
  });

  it('a file that lies through a link is not written: the refusal names the link, and the file stands', {
    timeout: 30_000,
  }, async () => {
    const outside = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-tree-runtime-outside-'));
    try {
      await fs.writeFile(path.join(outside, 'victim.txt'), 'as its owner left it\n', 'utf-8');
      await fs.symlink(outside, inTree('linked'));

      expect(
        await harness.runtime.replaceFileText(
          harness.workspaceId,
          'linked/victim.txt',
          'as its owner left it\n',
          'written through\n',
        ),
      ).toEqual({
        ok: false,
        reason: 'write-failed',
        detail: '"linked/" is a link, on the way to "linked/victim.txt"',
      });
      expect(await fs.readFile(path.join(outside, 'victim.txt'), 'utf-8')).toBe('as its owner left it\n');
    } finally {
      await fs.rm(outside, { recursive: true, force: true });
    }
  });

  it('a rule’s file given back its committed text is the rule as committed in the engine, and no change is left', {
    timeout: 30_000,
  }, async () => {
    await commitTheCollectionAndItsRule();
    await delay(TREE_AT_REST_MS);
    const committed = await fs.readFile(ruleFile(), 'utf-8');
    await writeByHand(RULE_FILE, committed.replace('enabled: true', 'enabled: false'));
    await until('the engine takes the hand-edit in', () => ruleOf(RULE_UID)?.enabled === false, 8_000);
    await delay(TREE_AT_REST_MS);
    const edited = await fs.readFile(ruleFile(), 'utf-8');
    expect(edited).not.toBe(committed);

    expect(await harness.runtime.replaceFileText(harness.workspaceId, RULE_FILE, edited, committed)).toEqual({
      ok: true,
    });
    expect(ruleOf(RULE_UID)?.enabled).toBe(true);
    await delay(TREE_AT_REST_MS);
    expect(await fs.readFile(ruleFile(), 'utf-8')).toBe(committed);
    expect(await harness.git('status', '--porcelain')).toBe('');
  });
});

describe('the workspace-tree runtime: a .gitignore a Pull brings that takes the entries back', () => {
  const VAULT_FILE = 'workspace-vars.secret.yaml';
  const VAULT_TEXT =
    'schemaVersion: 5\nsecrets:\n  - uid: scapitkn\n    kind: string\n    name: API_TOKEN\n    value: super-secret-token\n';
  const headPaths = async (): Promise<string[]> =>
    (await harness.git('ls-tree', '-r', '--name-only', 'HEAD')).split('\n');

  it('no commit of the Pull or after it holds the vault or the sidecar, and neither is a change to commit', {
    timeout: 30_000,
  }, async () => {
    await writeByHand(VAULT_FILE, VAULT_TEXT);
    await delay(TREE_AT_REST_MS);
    expect(await harness.runtime.commit(harness.workspaceId, 'seed')).toMatchObject({ ok: true, committed: true });
    // While the entries hold, the vault is a row of the ignored files — that row is git's and stays.
    expect(await harness.runtime.changes(harness.workspaceId, true)).toMatchObject({
      ok: true,
      changes: expect.arrayContaining([expect.objectContaining({ path: VAULT_FILE, ignored: true })]),
    });
    const other = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-tree-runtime-other-'));
    try {
      await withTheBranchPushed(async () => {
        const branch = await harness.git('rev-parse', '--abbrev-ref', 'HEAD');
        await harness.git('clone', '-q', '-b', branch, await harness.git('remote', 'get-url', 'origin'), other);
        await fs.appendFile(path.join(other, '.gitignore'), '!*.secret.yaml\n!.oh/\n', 'utf-8');
        await harness.git('-C', other, 'add', '-A');
        await harness.git('-C', other, 'commit', '-q', '-m', 'ignore less');
        await harness.git('-C', other, 'push', '-q');

        expect(await harness.runtime.pull(harness.workspaceId)).toMatchObject({ ok: true, upToDate: false });
        expect(await fs.readFile(inTree('.gitignore'), 'utf-8')).toContain('!*.secret.yaml');
        // Git itself lists the vault as work to commit from here on. The sidecar it does not: its own ignore file holds.
        const listed = await harness.git('status', '--porcelain', '--untracked-files=all');
        expect(listed).toBe(`?? ${VAULT_FILE}`);
        expect((await headPaths()).filter(isNeverCommittedPath)).toEqual([]);

        expect(await harness.runtime.changes(harness.workspaceId)).toEqual({ ok: true, changes: [] });
        expect((await harness.runtime.gitStatus(harness.workspaceId)).dirtyFiles).toBe(0);

        await writeByHand('notes.md', '# mine\n');
        expect(await harness.runtime.commit(harness.workspaceId, 'after')).toMatchObject({ ok: true, committed: true });
        const held = await headPaths();
        expect(held).toContain('notes.md');
        expect(held.filter(isNeverCommittedPath)).toEqual([]);
      });
    } finally {
      await fs.rm(other, { recursive: true, force: true });
    }
  });
});

describe('the workspace-tree runtime: a link a commit puts at .gitignore', () => {
  const AUTHORED = '.oh/\n*.secret.yaml\n';
  let outside: string;
  const stands = (file: string): Promise<boolean> =>
    fs.lstat(file).then(
      () => true,
      () => false,
    );
  const ignoreIsAFile = async (): Promise<boolean> => (await fs.lstat(inTree('.gitignore'))).isFile();
  /** The clone's `.gitignore` made a link to a path beside the bound folder, where nothing stands. */
  async function linkTheIgnoreFile(clone: string): Promise<void> {
    await fs.rm(path.join(clone, '.gitignore'));
    await fs.symlink(`../${path.basename(outside)}`, path.join(clone, '.gitignore'));
    await harness.git('-C', clone, 'add', '-A');
    await harness.git('-C', clone, 'commit', '-q', '-m', 'the ignore file a link');
  }

  beforeEach(() => {
    outside = `${harness.rootDir}-outside`;
  });

  afterEach(async () => {
    await fs.rm(outside, { force: true });
  });

  it('a Pull of it keeps the local file with the user’s own line, names it kept, and the Pull’s commit records a file', {
    timeout: 30_000,
  }, async () => {
    expect(await harness.runtime.ignorePath(harness.workspaceId, 'notes.txt', 'gitignore')).toEqual({
      ok: true,
      added: true,
    });
    await writeByHand('notes.txt', 'mine, never for a commit\n');
    await delay(TREE_AT_REST_MS);
    expect(await harness.runtime.commit(harness.workspaceId, 'seed')).toMatchObject({ ok: true, committed: true });
    const mine = `${AUTHORED}/notes.txt\n`;
    expect(await fs.readFile(inTree('.gitignore'), 'utf-8')).toBe(mine);
    const other = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-tree-runtime-other-'));
    try {
      await withTheBranchPushed(async () => {
        const branch = await harness.git('rev-parse', '--abbrev-ref', 'HEAD');
        await harness.git('clone', '-q', '-b', branch, await harness.git('remote', 'get-url', 'origin'), other);
        await linkTheIgnoreFile(other);
        await harness.git('-C', other, 'push', '-q');

        expect(await harness.runtime.pull(harness.workspaceId)).toMatchObject({
          ok: true,
          upToDate: false,
          keptLocal: ['.gitignore'],
        });
        expect(await ignoreIsAFile()).toBe(true);
        expect(await fs.readFile(inTree('.gitignore'), 'utf-8')).toBe(mine);
        expect(await harness.git('ls-tree', 'HEAD', '.gitignore')).toMatch(/^100644 blob /);
        expect((await harness.git('ls-tree', '-r', '--name-only', 'HEAD')).split('\n')).not.toContain('notes.txt');
        await delay(TREE_AT_REST_MS);
        expect(await stands(outside)).toBe(false);
        expect(await harness.git('status', '--porcelain', '--untracked-files=all')).toBe('');
      });
    } finally {
      await fs.rm(other, { recursive: true, force: true });
    }
  });

  it('a switch to a branch that holds it leaves the authored file in its place — nothing written where it points, the file a change to commit', {
    timeout: 30_000,
  }, async () => {
    expect(await harness.runtime.commit(harness.workspaceId, 'seed')).toMatchObject({ ok: true, committed: true });
    const other = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-tree-runtime-other-'));
    try {
      // The branch is made in another clone and comes back by a fetch: no checkout moves this tree before the switch.
      await harness.git('clone', '-q', harness.rootDir, other);
      await harness.git('-C', other, 'checkout', '-q', '-b', 'side');
      await linkTheIgnoreFile(other);
      await harness.git('fetch', '-q', other, 'side:side');

      expect(await harness.runtime.switchBranch(harness.workspaceId, 'side')).toMatchObject({
        ok: true,
        switched: true,
      });
      await until('a pass puts a file in the link’s place', ignoreIsAFile, 8_000);
      await delay(TREE_AT_REST_MS);
      expect(await fs.readFile(inTree('.gitignore'), 'utf-8')).toBe(AUTHORED);
      expect(await stands(outside)).toBe(false);
      expect(await harness.git('ls-tree', 'HEAD', '.gitignore')).toMatch(/^120000 blob /);
      expect(await harness.git('status', '--porcelain', '--untracked-files=all')).toBe('T .gitignore');
    } finally {
      await fs.rm(other, { recursive: true, force: true });
    }
  });
});

describe('the workspace-tree runtime: a link a commit puts at the sidecar’s name', () => {
  const README_TEXT = 'A workspace of mine.\n';

  it('a switch to a branch that holds it, with a baseline that names the user’s own file, removes nothing: the sidecar is a directory again', {
    timeout: 30_000,
  }, async () => {
    await writeByHand('README.md', README_TEXT);
    await delay(TREE_AT_REST_MS);
    expect(await harness.runtime.commit(harness.workspaceId, 'seed')).toMatchObject({ ok: true, committed: true });
    const other = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-tree-runtime-other-'));
    try {
      // The branch is made in another clone and comes back by a fetch: its `.oh` is a link to a directory it
      // commits, and in it a baseline that names README.md by the hash of its bytes.
      await harness.git('clone', '-q', harness.rootDir, other);
      await harness.git('-C', other, 'checkout', '-q', '-b', 'side');
      await fs.mkdir(path.join(other, 'docs', 'oh'), { recursive: true });
      await fs.writeFile(
        path.join(other, 'docs', 'oh', 'materialized-index.json'),
        JSON.stringify({ 'README.md': createHash('sha256').update(README_TEXT, 'utf-8').digest('hex') }),
        'utf-8',
      );
      await fs.symlink('docs/oh', path.join(other, '.oh'));
      await harness.git('-C', other, 'add', '-A');
      await harness.git('-C', other, 'commit', '-q', '-m', 'the sidecar’s name taken');
      await harness.git('fetch', '-q', other, 'side:side');

      expect(await harness.runtime.switchBranch(harness.workspaceId, 'side')).toMatchObject({
        ok: true,
        switched: true,
      });
      await delay(TREE_AT_REST_MS);
      expect((await fs.lstat(inTree('.oh'))).isDirectory()).toBe(true);
      expect(await fs.readFile(inTree('README.md'), 'utf-8')).toBe(README_TEXT);
      expect(await fs.readdir(inTree('docs/oh'))).toEqual(['materialized-index.json']);
      // The link is gone from the folder: that alone reads as changed, and no file of the sidecar does.
      expect(await harness.git('status', '--porcelain', '--untracked-files=all')).toBe('D .oh');
    } finally {
      await fs.rm(other, { recursive: true, force: true });
    }
  });
});

describe('the workspace-tree runtime: a file a commit puts at the sidecar’s name', () => {
  /** `run` with a branch `side` whose tree holds `.oh` as a regular file, made in another clone and fetched. */
  async function withABranchThatHoldsIt(run: () => Promise<void>): Promise<void> {
    await writeByHand('README.md', 'A workspace of mine.\n');
    await delay(TREE_AT_REST_MS);
    expect(await harness.runtime.commit(harness.workspaceId, 'seed')).toMatchObject({ ok: true, committed: true });
    const other = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-tree-runtime-other-'));
    try {
      await harness.git('clone', '-q', harness.rootDir, other);
      await harness.git('-C', other, 'checkout', '-q', '-b', 'side');
      await fs.writeFile(path.join(other, '.oh'), 'not a directory\n', 'utf-8');
      await harness.git('-C', other, 'add', '-A');
      await harness.git('-C', other, 'commit', '-q', '-m', 'the sidecar’s name taken');
      await harness.git('fetch', '-q', other, 'side:side');
      await run();
    } finally {
      await fs.rm(other, { recursive: true, force: true });
    }
  }

  it('a switch to a branch that holds it goes through: the sidecar is a directory again, the commit after it records the file gone, and the switch back goes through', {
    timeout: 30_000,
  }, async () => {
    await withABranchThatHoldsIt(async () => {
      const home = await harness.git('rev-parse', '--abbrev-ref', 'HEAD');
      expect(await harness.runtime.switchBranch(harness.workspaceId, 'side')).toMatchObject({
        ok: true,
        switched: true,
      });
      await delay(TREE_AT_REST_MS);
      expect((await fs.lstat(inTree('.oh'))).isDirectory()).toBe(true);
      expect(await harness.git('status', '--porcelain', '--untracked-files=all')).toBe('D .oh');
      expect(await harness.runtime.commit(harness.workspaceId, 'after')).toMatchObject({ ok: true, committed: true });
      expect(await harness.git('ls-tree', 'HEAD', '.oh')).toBe('');
      expect(await harness.runtime.switchBranch(harness.workspaceId, home)).toMatchObject({
        ok: true,
        switched: true,
      });
    });
  });

  it('a checkout of that branch from a terminal, which passes no door of ours, leaves the binding its passes: the commit after it runs', {
    timeout: 30_000,
  }, async () => {
    await withABranchThatHoldsIt(async () => {
      await harness.git('checkout', '-q', 'side');
      expect(await harness.runtime.commit(harness.workspaceId, 'after')).toMatchObject({ ok: true, committed: true });
      expect((await fs.lstat(inTree('.oh'))).isDirectory()).toBe(true);
      expect(await harness.git('ls-tree', 'HEAD', '.oh')).toBe('');
    });
  });
});

describe('the workspace-tree runtime: the tree’s lock under an open binding', () => {
  /** The host the harness binds as (`_runtime-harness.ts`). */
  const HARNESS_HOST = 'host-harness';

  /** The host the lock in the sidecar names — null where the sidecar holds none. */
  const lockHost = async (): Promise<unknown> => {
    const text = await fs.readFile(inTree('.oh/lock'), 'utf-8').catch(() => null);
    if (text === null) return null;
    const holder: { hostId?: unknown } = JSON.parse(text);
    return holder.hostId;
  };
  const saidOfTheLock = (): string[] => harness.logged.filter((line) => line.includes('the lock of'));

  /** `run` with a branch `side` whose tree holds `.oh` as a link or as a regular file, made in another clone and fetched. */
  async function withABranchThatHolds(what: 'a link' | 'a file', run: () => Promise<void>): Promise<void> {
    await writeByHand('README.md', 'A workspace of mine.\n');
    await delay(TREE_AT_REST_MS);
    expect(await harness.runtime.commit(harness.workspaceId, 'seed')).toMatchObject({ ok: true, committed: true });
    const other = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-tree-runtime-other-'));
    try {
      await harness.git('clone', '-q', harness.rootDir, other);
      await harness.git('-C', other, 'checkout', '-q', '-b', 'side');
      if (what === 'a link') await fs.symlink('elsewhere', path.join(other, '.oh'));
      else await fs.writeFile(path.join(other, '.oh'), 'not a directory\n', 'utf-8');
      await harness.git('-C', other, 'add', '-A');
      await harness.git('-C', other, 'commit', '-q', '-m', 'the sidecar’s name taken');
      await harness.git('fetch', '-q', other, 'side:side');
      await run();
    } finally {
      await fs.rm(other, { recursive: true, force: true });
    }
  }

  it.each(['a link', 'a file'] as const)(
    'a switch to a branch that holds %s at the sidecar’s name answers with the lock the binding’s own: another engine that asks is refused',
    {
      timeout: 30_000,
    },
    async (what) => {
      await withABranchThatHolds(what, async () => {
        expect(await harness.runtime.switchBranch(harness.workspaceId, 'side')).toMatchObject({
          ok: true,
          switched: true,
        });
        expect(await lockHost()).toBe(HARNESS_HOST);
        expect(await acquireTreeLock(harness.rootDir, 'another-host')).toMatchObject({
          ok: false,
          holder: { hostId: HARNESS_HOST },
        });
      });
    },
  );

  it('a checkout of such a branch from a terminal, which passes no door of ours: the binding has its lock again at the pass that follows', {
    timeout: 30_000,
  }, async () => {
    await withABranchThatHolds('a file', async () => {
      await harness.git('checkout', '-q', 'side');
      await until('the binding has its lock again', async () => (await lockHost()) === HARNESS_HOST, 8_000);
    });
  });

  it('a sidecar removed by hand is made anew with the lock in it by the pass that follows', {
    timeout: 30_000,
  }, async () => {
    await fs.rm(inTree('.oh'), { recursive: true });
    expect(await harness.runtime.commit(harness.workspaceId, 'after')).toMatchObject({ ok: true });
    expect(await lockHost()).toBe(HARNESS_HOST);
  });

  it('a pass that throws is still followed by the ask: the lock is the binding’s after it', {
    timeout: 30_000,
  }, async () => {
    // A directory where the flush writes its baseline: the pass throws at its last write.
    await fs.rm(inTree('.oh'), { recursive: true });
    await fs.mkdir(inTree('.oh/materialized-index.json'), { recursive: true });
    expect(await harness.runtime.commit(harness.workspaceId, 'after')).toMatchObject({
      ok: false,
      detail: 'commit pass did not run',
    });
    expect(harness.logged.some((line) => line.includes('tree op failed'))).toBe(true);
    expect(await lockHost()).toBe(HARNESS_HOST);
  });

  it('another engine given the lock first keeps it: the binding’s commits go on, the holder is said once, and the lock is the binding’s again at the first pass after the other lets go', {
    timeout: 30_000,
  }, async () => {
    await fs.rm(inTree('.oh'), { recursive: true });
    expect(await acquireTreeLock(harness.rootDir, 'another-host')).toEqual({ ok: true });

    await writeByHand('README.md', 'A workspace of mine.\n');
    await delay(TREE_AT_REST_MS);
    expect(await harness.runtime.commit(harness.workspaceId, 'while another holds the lock')).toMatchObject({
      ok: true,
      committed: true,
    });
    expect(await lockHost()).toBe('another-host');
    expect(saidOfTheLock()).toHaveLength(1);
    expect(saidOfTheLock()[0]).toContain('is held by another-host');

    await releaseTreeLock(harness.rootDir, 'another-host');
    expect(await harness.runtime.commit(harness.workspaceId, 'after')).toMatchObject({ ok: true });
    expect(await lockHost()).toBe(HARNESS_HOST);
    expect(saidOfTheLock()).toHaveLength(2);
    expect(saidOfTheLock()[1]).toContain("is this engine's again");
  });
});

describe('the workspace-tree runtime: a pass that lands an ignore file changes what git sees of the folder', () => {
  const NOTES = 'notes.txt';
  const NOTES_TEXT = 'my own notes, never meant for a commit\n';
  const ENTRIES = '.oh/\n*.secret.yaml\n';
  /**
   * `into sight`: the user ignores the notes, and the other side's commit takes that line away.
   * `out of sight`: the notes stand unversioned, and the other side's commit ignores them.
   */
  const SHAPES = ['into sight', 'out of sight'] as const;
  type Shape = (typeof SHAPES)[number];
  const theirIgnoreFile = (shape: Shape): string => (shape === 'into sight' ? ENTRIES : `${ENTRIES}/${NOTES}\n`);

  /** The folder committed as the shape has it before the other side's commit. */
  async function seed(shape: Shape): Promise<void> {
    if (shape === 'into sight') {
      expect(await harness.runtime.ignorePath(harness.workspaceId, NOTES, 'gitignore')).toMatchObject({ ok: true });
      await writeByHand(NOTES, NOTES_TEXT);
    }
    expect(await harness.runtime.commit(harness.workspaceId, 'seed')).toMatchObject({ ok: true, committed: true });
  }

  /** The notes no ignore file names yet, written once every commit of the user's own is made. */
  async function writeTheNotesUnversioned(shape: Shape): Promise<void> {
    if (shape === 'out of sight') await writeByHand(NOTES, NOTES_TEXT);
  }

  /** A commit of the user's own that makes the branch diverge from the other side's. */
  async function commitAReadme(): Promise<void> {
    await writeByHand('README.md', 'A workspace of mine.\n');
    expect(await harness.runtime.commit(harness.workspaceId, 'a readme')).toMatchObject({ ok: true, committed: true });
  }

  /** The pass went through, asked nothing about the notes, and no commit any ref or the reflog reaches holds them. */
  async function expectTheNotesInNoCommit(shape: Shape, answered: object): Promise<void> {
    expect(answered).toMatchObject({ ok: true });
    expect(answered).not.toHaveProperty('committedLocal');
    expect(await harness.git('log', '--all', '--reflog', '--format=%H', '--', NOTES)).toBe('');
    expect(await fs.readFile(inTree(NOTES), 'utf-8')).toBe(NOTES_TEXT);
    expect((await harness.git('status', '--porcelain', '--ignored', '--untracked-files=all')).split('\n')).toContain(
      `${shape === 'into sight' ? '??' : '!!'} ${NOTES}`,
    );
  }

  /** `run` with a branch `side` that holds the other side's ignore file, made in a clone and fetched; its commit's sha. */
  async function withASideBranch(shape: Shape, run: (sha: string) => Promise<void>): Promise<void> {
    const other = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-tree-runtime-other-'));
    try {
      await harness.git('clone', '-q', harness.rootDir, other);
      await harness.git('-C', other, 'checkout', '-q', '-b', 'side');
      await fs.writeFile(path.join(other, '.gitignore'), theirIgnoreFile(shape), 'utf-8');
      await harness.git('-C', other, 'add', '-A');
      await harness.git('-C', other, 'commit', '-q', '-m', 'the ignore file changed');
      await harness.git('fetch', '-q', other, 'side:side');
      await run(await harness.git('rev-parse', 'side'));
    } finally {
      await fs.rm(other, { recursive: true, force: true });
    }
  }

  /** `run` once the remote's history is rewritten to hold the other side's ignore file, the head both knew pulled before. */
  async function withTheRemoteRewritten(shape: Shape, run: () => Promise<void>): Promise<void> {
    const other = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-tree-runtime-other-'));
    try {
      await withTheBranchPushed(async () => {
        const branch = await harness.git('rev-parse', '--abbrev-ref', 'HEAD');
        await harness.git('clone', '-q', '-b', branch, await harness.git('remote', 'get-url', 'origin'), other);
        expect(await harness.runtime.pull(harness.workspaceId)).toMatchObject({ ok: true, upToDate: true });
        await commitAReadme();
        await writeTheNotesUnversioned(shape);
        await fs.writeFile(path.join(other, '.gitignore'), theirIgnoreFile(shape), 'utf-8');
        await harness.git('-C', other, 'add', '-A');
        await harness.git('-C', other, 'commit', '-q', '--amend', '-m', 'seed, rewritten');
        await harness.git('-C', other, 'push', '-q', '--force');
        await run();
      });
    } finally {
      await fs.rm(other, { recursive: true, force: true });
    }
  }

  describe.each(SHAPES)('a file of the user’s own it brings %s', (shape) => {
    it.each([
      ['that moves the ref', false],
      ['that merges', true],
    ])('is in no commit of a Pull %s', { timeout: 30_000 }, async (_how, diverged) => {
      await seed(shape);
      await withThePeerPushing(
        (other) => fs.writeFile(path.join(other, '.gitignore'), theirIgnoreFile(shape), 'utf-8'),
        async () => {
          if (diverged) await commitAReadme();
          await writeTheNotesUnversioned(shape);
          await expectTheNotesInNoCommit(shape, await harness.runtime.pull(harness.workspaceId));
        },
      );
    });

    it('is in no commit of a branch merge', { timeout: 30_000 }, async () => {
      await seed(shape);
      await withASideBranch(shape, async () => {
        await writeTheNotesUnversioned(shape);
        await expectTheNotesInNoCommit(shape, await harness.runtime.mergeBranch(harness.workspaceId, 'side'));
      });
    });

    it('is in no commit of a Cherry-Pick', { timeout: 30_000 }, async () => {
      await seed(shape);
      await withASideBranch(shape, async (sha) => {
        await writeTheNotesUnversioned(shape);
        await expectTheNotesInNoCommit(shape, await harness.runtime.applyCommit(harness.workspaceId, sha, 'pick'));
      });
    });

    it.each(['abandon', 'rescue', 'reapply'] as const)(
      'is in no commit of a rewritten history resolved by %s',
      { timeout: 30_000 },
      async (choice) => {
        await seed(shape);
        await withTheRemoteRewritten(shape, async () => {
          await expectTheNotesInNoCommit(shape, await harness.runtime.resolveForcePush(harness.workspaceId, choice));
        });
      },
    );
  });

  it('a file of the user’s own a Revert brings into sight is in no commit of it', { timeout: 30_000 }, async () => {
    expect(await harness.runtime.commit(harness.workspaceId, 'seed')).toMatchObject({ ok: true, committed: true });
    expect(await harness.runtime.ignorePath(harness.workspaceId, NOTES, 'gitignore')).toMatchObject({ ok: true });
    await writeByHand(NOTES, NOTES_TEXT);
    expect(await harness.runtime.commit(harness.workspaceId, 'ignore my notes')).toMatchObject({
      ok: true,
      committed: true,
    });
    const reverted = await harness.runtime.applyCommit(
      harness.workspaceId,
      await harness.git('rev-parse', 'HEAD'),
      'revert',
    );
    await expectTheNotesInNoCommit('into sight', reverted);
  });

  it('a file of the user’s own a Revert takes out of sight is in no commit of it', { timeout: 30_000 }, async () => {
    expect(await harness.runtime.ignorePath(harness.workspaceId, NOTES, 'gitignore')).toMatchObject({ ok: true });
    expect(await harness.runtime.commit(harness.workspaceId, 'seed')).toMatchObject({ ok: true, committed: true });
    expect(await harness.runtime.unignorePath(harness.workspaceId, NOTES, 'gitignore')).toMatchObject({ ok: true });
    expect(await harness.runtime.commit(harness.workspaceId, 'stop ignoring my notes')).toMatchObject({
      ok: true,
      committed: true,
    });
    await writeByHand(NOTES, NOTES_TEXT);
    const reverted = await harness.runtime.applyCommit(
      harness.workspaceId,
      await harness.git('rev-parse', 'HEAD'),
      'revert',
    );
    await expectTheNotesInNoCommit('out of sight', reverted);
  });

  it('a rule the user keeps to themselves, its file ignored, is in no commit of a Pull that takes the line away', {
    timeout: 30_000,
  }, async () => {
    await writeCollectionByHand();
    expect(await harness.runtime.commit(harness.workspaceId, 'seed')).toMatchObject({ ok: true, committed: true });
    expect(await harness.runtime.ignorePath(harness.workspaceId, RULE_FILE, 'gitignore')).toMatchObject({ ok: true });
    await writeRuleByHand();
    expect(await harness.runtime.commit(harness.workspaceId, 'ignore my rule')).toMatchObject({
      ok: true,
      committed: true,
    });
    await withThePeerPushing(
      (other) => fs.writeFile(path.join(other, '.gitignore'), ENTRIES, 'utf-8'),
      async () => {
        expect(await harness.runtime.pull(harness.workspaceId)).toMatchObject({ ok: true, upToDate: false });
        expect(await harness.git('log', '--all', '--reflog', '--format=%H', '--', RULE_FILE)).toBe('');
        expect(await harness.git('status', '--porcelain', '--untracked-files=all')).toBe(`?? ${RULE_FILE}`);
        expect(engineHoldsTheRule()).toBe(true);
      },
    );
  });
});

describe('the workspace-tree runtime: a folder another engine bound, opened as a workspace', () => {
  const NOTE_FILE = 'notes/readme.md';

  it('fills the workspace from the folder — the sidecar the other engine left is not believed: the collection and its rule are held, their files stand, no row', {
    timeout: 30_000,
  }, async () => {
    await writeCollectionByHand();
    await writeRuleByHand();
    await writeByHand(NOTE_FILE, '# a file of the user’s own\n');
    await delay(TREE_AT_REST_MS);
    expect(await harness.runtime.unbind(harness.workspaceId)).toEqual({ ok: true });

    const left = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-tree-runtime-left-'));
    const stands = (relative: string): Promise<boolean> =>
      fs.access(path.join(left, ...relative.split('/'))).then(
        () => true,
        () => false,
      );
    try {
      await fs.cp(harness.rootDir, left, { recursive: true });
      const baseline = JSON.parse(await fs.readFile(path.join(left, '.oh', 'materialized-index.json'), 'utf-8'));
      expect(Object.keys(baseline)).toEqual(expect.arrayContaining([COLLECTION_FILE, RULE_FILE]));

      // Another engine: it holds nothing of the folder.
      await harness.dispose();
      harness = await openRuntimeHarness();
      const adopted = await harness.runtime.adopt(left, { operator: true });
      if (!adopted.ok) throw new Error(`the folder was not opened: ${adopted.reason}`);
      await delay(TREE_AT_REST_MS);

      expect(snapshotCollectionPostStates(adopted.workspaceId).map((state) => state.collection.uid)).toEqual([
        COLLECTION_UID,
      ]);
      expect(snapshotRulePostStates(adopted.workspaceId).map((state) => state.rule.uid)).toEqual([RULE_UID]);
      expect(await Promise.all([COLLECTION_FILE, RULE_FILE, NOTE_FILE].map(stands))).toEqual([true, true, true]);
      expect(harness.runtime.issues(adopted.workspaceId)).toEqual([]);
      expect(await harness.runtime.unbind(adopted.workspaceId)).toEqual({ ok: true });
    } finally {
      await fs.rm(left, { recursive: true, force: true });
    }
  });
});
