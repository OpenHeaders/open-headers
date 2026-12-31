/**
 * Trust at arrival, the tree's door, on the REAL runtime. Where the
 * host says this device keeps trust: a request collection a bound
 * folder's tree brings into a workspace made here is held before it is
 * applied, and a folder opened as a workspace someone else made is held
 * whole before the workspace is minted — its collections are then
 * trusted with it, none held by itself. A host that does not say so, a
 * server by itself, marks nothing. Everywhere the binding's record says
 * whether the folder was adopted.
 */

import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { WORKSPACE_MANIFEST_FILE } from '@openheaders/core/workspace-tree';
import { wsKeys } from '@openheaders/oracle/storage';
import { snapshotCollectionPostStates, snapshotRequestCollectionPostStates } from '@openheaders/oracle/sync/service';
import { getWorkspace } from '@openheaders/oracle/workspace/extension-workspace-store';
import { afterEach, describe, expect, it } from 'vitest';
import { openRuntimeHarness, type RuntimeHarness, until } from './_runtime-harness';

const TAKEN_IN_MS = 10_000;
/** Long enough for a pass the watcher started to have ended, whatever it did. */
const TREE_AT_REST_MS = 2_000;

const REQUEST_COLLECTION_UID = 'reqc000a';
const REQUEST_COLLECTION_FILE = `requests/api-${REQUEST_COLLECTION_UID}/_collection.yaml`;
const RULE_COLLECTION_UID = 'rulc000a';
const RULE_COLLECTION_FILE = `rules/api-${RULE_COLLECTION_UID}/_collection.yaml`;
const collectionText = (uid: string): string => `schemaVersion: 5\nuid: ${uid}\nname: API\nvariables: []\n`;

const SOMEONE_ELSES_UID = 'wsel000a';
const SOMEONE_ELSES_MANIFEST = `schemaVersion: 5\nuid: ${SOMEONE_ELSES_UID}\nname: Someone else's\n`;

let harness: RuntimeHarness;
const scratch: string[] = [];

afterEach(async () => {
  await harness.dispose();
  for (const dir of scratch.splice(0)) await fs.rm(dir, { recursive: true, force: true });
});

async function write(root: string, relative: string, text: string): Promise<void> {
  const file = path.join(root, ...relative.split('/'));
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, text, 'utf-8');
}

const requestCollections = (workspaceId: string): string[] =>
  snapshotRequestCollectionPostStates(workspaceId).map((state) => state.collection.uid);
const ruleCollections = (workspaceId: string): string[] =>
  snapshotCollectionPostStates(workspaceId).map((state) => state.collection.uid);
const trust = (workspaceId: string): Promise<unknown> => harness.storage.get(wsKeys(workspaceId).arrivalTrust);

/** Every write of an arrival-trust record goes through `at` first. */
function onMark(at: (key: string) => void): void {
  const set = harness.storage.set.bind(harness.storage);
  harness.storage.set = async (spec, value) => {
    if (spec.key.endsWith('.arrivalTrust')) at(spec.key);
    return set(spec, value);
  };
}

/** A folder holding a workspace someone else made: its manifest and one request collection. */
async function someoneElsesFolder(): Promise<string> {
  const dir = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'oh-tree-arrival-')));
  scratch.push(dir);
  await write(dir, WORKSPACE_MANIFEST_FILE, SOMEONE_ELSES_MANIFEST);
  await write(dir, REQUEST_COLLECTION_FILE, collectionText(REQUEST_COLLECTION_UID));
  return dir;
}

describe('a folder bound to a workspace made here, on a device that keeps trust', () => {
  it('holds a request collection its tree brings in, and no rule collection', { timeout: 30_000 }, async () => {
    harness = await openRuntimeHarness({ keepsArrivalTrust: true });
    expect(harness.runtime.list()).toEqual([{ workspaceId: harness.workspaceId, rootDir: harness.rootDir }]);

    await write(harness.rootDir, RULE_COLLECTION_FILE, collectionText(RULE_COLLECTION_UID));
    await write(harness.rootDir, REQUEST_COLLECTION_FILE, collectionText(REQUEST_COLLECTION_UID));
    await until(
      'both collections are taken in',
      () =>
        requestCollections(harness.workspaceId).includes(REQUEST_COLLECTION_UID) &&
        ruleCollections(harness.workspaceId).includes(RULE_COLLECTION_UID),
      TAKEN_IN_MS,
    );

    expect(await trust(harness.workspaceId)).toEqual({
      workspaceHeld: false,
      heldCollections: [REQUEST_COLLECTION_UID],
    });
  });

  it('writes the mark before the collection is applied', { timeout: 30_000 }, async () => {
    harness = await openRuntimeHarness({ keepsArrivalTrust: true });
    const heldAtMark: string[][] = [];
    onMark(() => heldAtMark.push(requestCollections(harness.workspaceId)));

    await write(harness.rootDir, REQUEST_COLLECTION_FILE, collectionText(REQUEST_COLLECTION_UID));
    await until(
      'the collection is taken in',
      () => requestCollections(harness.workspaceId).includes(REQUEST_COLLECTION_UID),
      TAKEN_IN_MS,
    );

    expect(heldAtMark).toEqual([[]]);
  });

  it('applies nothing of a reading whose mark cannot be kept', { timeout: 30_000 }, async () => {
    harness = await openRuntimeHarness({ keepsArrivalTrust: true });
    onMark(() => {
      throw new Error('storage is full');
    });

    await write(harness.rootDir, REQUEST_COLLECTION_FILE, collectionText(REQUEST_COLLECTION_UID));
    await until(
      'the pass says it failed',
      () => harness.logged.some((line) => line.includes('tree op failed') && line.includes('storage is full')),
      TAKEN_IN_MS,
    );
    await delay(TREE_AT_REST_MS);

    expect(requestCollections(harness.workspaceId)).toEqual([]);
  });
});

describe('a folder bound to a workspace made here, on a server by itself', () => {
  it('takes the collection in and marks nothing', { timeout: 30_000 }, async () => {
    harness = await openRuntimeHarness();

    await write(harness.rootDir, REQUEST_COLLECTION_FILE, collectionText(REQUEST_COLLECTION_UID));
    await until(
      'the collection is taken in',
      () => requestCollections(harness.workspaceId).includes(REQUEST_COLLECTION_UID),
      TAKEN_IN_MS,
    );

    expect(await trust(harness.workspaceId)).toBeUndefined();
  });
});

describe('a folder opened as a workspace someone else made', () => {
  it('on a device that keeps trust: the workspace is held before it is minted, and its collections are held with it, none by itself', {
    timeout: 30_000,
  }, async () => {
    harness = await openRuntimeHarness({ keepsArrivalTrust: true });
    const folder = await someoneElsesFolder();
    const mintedAtMark: boolean[] = [];
    onMark(() => mintedAtMark.push(getWorkspace(SOMEONE_ELSES_UID) !== null));

    const adopted = await harness.runtime.adopt(folder, { operator: true });
    if (!adopted.ok) throw new Error(`the folder was not opened: ${adopted.reason}`);
    await until(
      'the folder fills the workspace',
      () => requestCollections(SOMEONE_ELSES_UID).includes(REQUEST_COLLECTION_UID),
      TAKEN_IN_MS,
    );

    expect(adopted.workspaceId).toBe(SOMEONE_ELSES_UID);
    expect(mintedAtMark).toEqual([false]);
    expect(await trust(SOMEONE_ELSES_UID)).toEqual({ workspaceHeld: true, heldCollections: [] });
    expect(harness.runtime.list()).toContainEqual({ workspaceId: SOMEONE_ELSES_UID, rootDir: folder, adopted: true });
    expect(await harness.runtime.unbind(SOMEONE_ELSES_UID)).toEqual({ ok: true });
  });

  it('on a device that keeps trust: nothing is minted where the mark cannot be kept, and the folder is let go', {
    timeout: 30_000,
  }, async () => {
    harness = await openRuntimeHarness({ keepsArrivalTrust: true });
    const folder = await someoneElsesFolder();
    let full = true;
    onMark(() => {
      if (full) throw new Error('storage is full');
    });

    expect(await harness.runtime.adopt(folder, { operator: true })).toEqual({
      ok: false,
      reason: 'create-failed',
      detail: 'storage is full',
    });
    expect(getWorkspace(SOMEONE_ELSES_UID)).toBeNull();
    expect(harness.runtime.list().map((record) => record.workspaceId)).toEqual([harness.workspaceId]);

    full = false;
    const again = await harness.runtime.adopt(folder, { operator: true });
    expect(again.ok).toBe(true);
    expect(await harness.runtime.unbind(SOMEONE_ELSES_UID)).toEqual({ ok: true });
  });

  it('on a server by itself: nothing is held, and the binding still says the folder was adopted', {
    timeout: 30_000,
  }, async () => {
    harness = await openRuntimeHarness();
    const folder = await someoneElsesFolder();

    const adopted = await harness.runtime.adopt(folder, { operator: true });
    if (!adopted.ok) throw new Error(`the folder was not opened: ${adopted.reason}`);
    await until(
      'the folder fills the workspace',
      () => requestCollections(SOMEONE_ELSES_UID).includes(REQUEST_COLLECTION_UID),
      TAKEN_IN_MS,
    );

    expect(await trust(SOMEONE_ELSES_UID)).toBeUndefined();
    expect(harness.runtime.list()).toContainEqual({ workspaceId: SOMEONE_ELSES_UID, rootDir: folder, adopted: true });
    expect(await harness.runtime.unbind(SOMEONE_ELSES_UID)).toEqual({ ok: true });
  });
});
