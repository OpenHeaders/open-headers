/** The templates tree's presses, each through the write client its control calls. */

import {
  TEMPLATE_COLLECTION_ENTITY_TYPE,
  TEMPLATE_ENTITY_TYPE,
  TEMPLATE_FOLDER_ENTITY_TYPE,
} from '@openheaders/core/sync';
import type { Template } from '@openheaders/core/types';
import { generateUid, toFolderName } from '@openheaders/core/utils';
import { getTemplateCollectionSyncMirrorForWorkspace } from '@openheaders/ui/context/mirrors/template-collection-sync-mirror';
import {
  applyTemplateCollectionCreate,
  applyTemplateCollectionDelete,
  applyTemplateCollectionRename,
} from '@openheaders/ui/shared/sync/template-collection-write-client';
import {
  applyTemplateFolderCreate,
  applyTemplateFolderDelete,
  applyTemplateFolderMove,
  applyTemplateFolderRename,
} from '@openheaders/ui/shared/sync/template-folder-write-client';
import {
  applyTemplateCreate,
  applyTemplateDelete,
  applyTemplateUpdate,
} from '@openheaders/ui/shared/sync/template-write-client';
import { applyTreeCollectionMove, applyTreeLeafMove } from '@openheaders/ui/shared/sync/tree-move-write-client';
import { firstKey, landed, type ProofSlice, type WriteOptions } from './proof';

const SAVED_AT = '2026-12-02T10:00:00.000Z';

/** A collection the page already shows: its mirror has it in hand before a row is pressed. */
async function aCollection(opts: WriteOptions, name = 'Templates') {
  const collection = landed(await applyTemplateCollectionCreate({ name }, opts)).collection;
  await getTemplateCollectionSyncMirrorForWorkspace(opts.workspaceId).hydrated;
  return collection;
}

async function aFolder(collectionUid: string, opts: WriteOptions): Promise<string> {
  const folderUid = generateUid();
  landed(
    await applyTemplateFolderCreate(
      { folderUid, parent: { type: TEMPLATE_COLLECTION_ENTITY_TYPE, uid: collectionUid }, name: 'A folder' },
      opts,
    ),
  );
  return folderUid;
}

async function aTemplate(parentPath: string, opts: WriteOptions): Promise<Template> {
  const uid = generateUid();
  const template: Template = {
    schemaVersion: 5,
    uid,
    path: `${parentPath}/${toFolderName('A template', uid)}`,
    name: 'A template',
    ruleType: 'header',
    icon: '',
    description: '',
    includes: { conditions: true, formValues: true },
    conditions: [],
    formValues: {},
    createdAt: SAVED_AT,
    updatedAt: SAVED_AT,
  };
  landed(await applyTemplateCreate(template, opts));
  return template;
}

export const TEMPLATE_PROOFS = {
  'template-collection.create': async (page) => () =>
    applyTemplateCollectionCreate({ name: 'Templates' }, page.writeOptions()),
  'template-collection.rename': async (page) => {
    const collection = await aCollection(page.writeOptions());
    return () => applyTemplateCollectionRename({ collectionUid: collection.uid, name: 'Renamed' }, page.writeOptions());
  },
  'template-collection.delete': async (page) => {
    const collection = await aCollection(page.writeOptions());
    await aFolder(collection.uid, page.writeOptions());
    await aTemplate(collection.path, page.writeOptions());
    return () => applyTemplateCollectionDelete({ collectionUid: collection.uid }, page.writeOptions());
  },
  'template-folder.create': async (page) => {
    const collection = await aCollection(page.writeOptions());
    return () =>
      applyTemplateFolderCreate(
        {
          folderUid: generateUid(),
          parent: { type: TEMPLATE_COLLECTION_ENTITY_TYPE, uid: collection.uid },
          name: 'A folder',
        },
        page.writeOptions(),
      );
  },
  'template-folder.rename': async (page) => {
    const collection = await aCollection(page.writeOptions());
    const folderUid = await aFolder(collection.uid, page.writeOptions());
    return () => applyTemplateFolderRename({ folderUid, name: 'Renamed' }, page.writeOptions());
  },
  'template-folder.delete': async (page) => {
    const collection = await aCollection(page.writeOptions());
    const folderUid = await aFolder(collection.uid, page.writeOptions());
    return () =>
      applyTemplateFolderDelete(
        { folderUid, parent: { type: TEMPLATE_COLLECTION_ENTITY_TYPE, uid: collection.uid } },
        page.writeOptions(),
      );
  },
  'template.create': async (page) => {
    const collection = await aCollection(page.writeOptions());
    return () => aTemplate(collection.path, page.writeOptions());
  },
  'template.rename': async (page) => {
    const template = await aTemplate((await aCollection(page.writeOptions())).path, page.writeOptions());
    return () => applyTemplateUpdate(template.uid, { name: 'Renamed' }, page.writeOptions());
  },
  'template.delete': async (page) => {
    const template = await aTemplate((await aCollection(page.writeOptions())).path, page.writeOptions());
    return () => applyTemplateDelete(template.uid, page.writeOptions());
  },
  'template-tree.move': async (page) => {
    const collection = await aCollection(page.writeOptions());
    const other = await aCollection(page.writeOptions(), 'Other templates');
    const folderUid = await aFolder(collection.uid, page.writeOptions());
    const template = await aTemplate(collection.path, page.writeOptions());
    return async () => {
      await applyTreeLeafMove(
        {
          entityType: TEMPLATE_ENTITY_TYPE,
          uid: template.uid,
          newParent: { type: TEMPLATE_FOLDER_ENTITY_TYPE, uid: folderUid },
          orderKey: firstKey(),
          oldParent: { type: TEMPLATE_COLLECTION_ENTITY_TYPE, uid: collection.uid },
        },
        page.writeOptions(),
      );
      await applyTemplateFolderMove(
        {
          folderUid,
          newParent: { type: TEMPLATE_COLLECTION_ENTITY_TYPE, uid: other.uid },
          orderKey: firstKey(),
          oldParent: { type: TEMPLATE_COLLECTION_ENTITY_TYPE, uid: collection.uid },
        },
        page.writeOptions(),
      );
      await applyTreeCollectionMove({ tree: 'templates', uid: other.uid, orderKey: firstKey() }, page.writeOptions());
    };
  },
} satisfies ProofSlice;
