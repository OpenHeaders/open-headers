/** The rules tree's presses, each through the write client its control calls. */

import { COLLECTION_ENTITY_TYPE, FOLDER_ENTITY_TYPE, RULE_ENTITY_TYPE } from '@openheaders/core/sync';
import { buildEmptyRule, generateUid } from '@openheaders/core/utils';
import {
  applyCollectionCreate,
  applyCollectionDelete,
  applyRenameCollection,
} from '@openheaders/ui/shared/sync/collection-write-client';
import {
  applyFolderCreate,
  applyFolderDelete,
  applyFolderMove,
  applyFolderRename,
} from '@openheaders/ui/shared/sync/folder-write-client';
import { applyPauseMarkerClear, applyPauseMarkerSet } from '@openheaders/ui/shared/sync/pause-markers-write-client';
import {
  applyRuleCreate,
  applyRuleDelete,
  applyRulePublish,
  applyRuleToggle,
  applyRuleUpdate,
} from '@openheaders/ui/shared/sync/rule-write-client';
import { applyTreeCollectionMove, applyTreeLeafMove } from '@openheaders/ui/shared/sync/tree-move-write-client';
import { firstKey, landed, type ProofSlice, type WriteOptions } from './proof';

async function aCollection(opts: WriteOptions, name = 'Rules') {
  return landed(await applyCollectionCreate({ name }, opts)).collection;
}

async function aFolder(collectionUid: string, opts: WriteOptions): Promise<string> {
  const folderUid = generateUid();
  landed(
    await applyFolderCreate(
      { folderUid, parent: { type: COLLECTION_ENTITY_TYPE, uid: collectionUid }, name: 'A folder' },
      opts,
    ),
  );
  return folderUid;
}

async function aRule(parentPath: string, opts: WriteOptions) {
  return landed(await applyRuleCreate({ rule: buildEmptyRule('header', 'A rule'), parentPath }, opts)).rule;
}

export const RULE_PROOFS = {
  'rule-collection.create': async (page) => () => applyCollectionCreate({ name: 'Rules' }, page.writeOptions()),
  'rule-collection.rename': async (page) => {
    const collection = await aCollection(page.writeOptions());
    return () => applyRenameCollection({ collectionUid: collection.uid, name: 'Renamed' }, page.writeOptions());
  },
  'rule-collection.delete': async (page) => {
    const collection = await aCollection(page.writeOptions());
    await aFolder(collection.uid, page.writeOptions());
    await aRule(collection.path, page.writeOptions());
    return () => applyCollectionDelete({ collectionUid: collection.uid }, page.writeOptions());
  },
  'rule-folder.create': async (page) => {
    const collection = await aCollection(page.writeOptions());
    return () =>
      applyFolderCreate(
        { folderUid: generateUid(), parent: { type: COLLECTION_ENTITY_TYPE, uid: collection.uid }, name: 'A folder' },
        page.writeOptions(),
      );
  },
  'rule-folder.rename': async (page) => {
    const collection = await aCollection(page.writeOptions());
    const folderUid = await aFolder(collection.uid, page.writeOptions());
    return () => applyFolderRename({ folderUid, name: 'Renamed' }, page.writeOptions());
  },
  'rule-folder.delete': async (page) => {
    const collection = await aCollection(page.writeOptions());
    const folderUid = await aFolder(collection.uid, page.writeOptions());
    return () =>
      applyFolderDelete(
        { folderUid, parent: { type: COLLECTION_ENTITY_TYPE, uid: collection.uid } },
        page.writeOptions(),
      );
  },
  'rule.create': async (page) => {
    const collection = await aCollection(page.writeOptions());
    return () =>
      applyRuleCreate({ rule: buildEmptyRule('header', 'A rule'), parentPath: collection.path }, page.writeOptions());
  },
  'rule.rename': async (page) => {
    const rule = await aRule((await aCollection(page.writeOptions())).path, page.writeOptions());
    return () => applyRuleUpdate(rule.uid, { name: 'Renamed' }, page.writeOptions());
  },
  'rule.delete': async (page) => {
    const rule = await aRule((await aCollection(page.writeOptions())).path, page.writeOptions());
    return () => applyRuleDelete(rule.uid, page.writeOptions());
  },
  'rule.restore': async (page) => {
    const collection = await aCollection(page.writeOptions());
    const gone = await aRule(collection.path, page.writeOptions());
    landed(await applyRuleDelete(gone.uid, page.writeOptions()));
    return async () => {
      const again = landed(
        await applyRuleCreate(
          { rule: buildEmptyRule('header', gone.name), parentPath: collection.path },
          page.writeOptions(),
        ),
      );
      await applyRulePublish(again.rule.uid, page.writeOptions());
    };
  },
  'rule.switch': async (page) => {
    const rule = await aRule((await aCollection(page.writeOptions())).path, page.writeOptions());
    return () => applyRuleToggle(rule.uid, false, page.writeOptions());
  },
  'rule-tree.pause': async (page) => {
    const collection = await aCollection(page.writeOptions());
    return async () => {
      await applyPauseMarkerSet({ type: 'collection', uid: collection.uid, marker: 'paused' }, page.writeOptions());
      await applyPauseMarkerClear({ uid: collection.uid }, page.writeOptions());
    };
  },
  'rule-tree.move': async (page) => {
    const collection = await aCollection(page.writeOptions());
    const other = await aCollection(page.writeOptions(), 'Other rules');
    const folderUid = await aFolder(collection.uid, page.writeOptions());
    const rule = await aRule(collection.path, page.writeOptions());
    return async () => {
      await applyTreeLeafMove(
        {
          entityType: RULE_ENTITY_TYPE,
          uid: rule.uid,
          newParent: { type: FOLDER_ENTITY_TYPE, uid: folderUid },
          orderKey: firstKey(),
          oldParent: { type: COLLECTION_ENTITY_TYPE, uid: collection.uid },
        },
        page.writeOptions(),
      );
      await applyFolderMove(
        {
          folderUid,
          newParent: { type: COLLECTION_ENTITY_TYPE, uid: other.uid },
          orderKey: firstKey(),
          oldParent: { type: COLLECTION_ENTITY_TYPE, uid: collection.uid },
        },
        page.writeOptions(),
      );
      await applyTreeCollectionMove({ tree: 'rules', uid: other.uid, orderKey: firstKey() }, page.writeOptions());
    };
  },
} satisfies ProofSlice;
