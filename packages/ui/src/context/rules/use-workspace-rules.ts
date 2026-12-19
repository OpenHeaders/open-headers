/**
 * useWorkspaceRules — the rules of the workspace a workbench surface
 * shows, read where they are stored.
 *
 * A workbench tab edits the workspace it is bound to, which need not be
 * the active one, so it reads that workspace's materialized lists under
 * `wsKeys(workspaceId).*` — the host writes them at every applied batch,
 * whichever engine is running — and composes the two trees itself: the
 * lists say what is in a container, the container mirrors' slots say in
 * what order. Each tree is made at the render that reads it, from the
 * lists and the slot reader it lists; an event only moves one of those.
 */

import { type PersistedLocalFolder, wsKeys } from '@openheaders/core/storage';
import {
  FOLDER_CHILDREN_PATH,
  FOLDER_ITEMS_PATH,
  TEMPLATE_FOLDER_CHILDREN_PATH,
  TEMPLATE_FOLDER_ITEMS_PATH,
} from '@openheaders/core/sync';
import type { Collection, Rule, Template } from '@openheaders/core/types';
import { useMemo } from 'react';
import { buildLocalCollectionTrees, buildTemplateCollectionTrees } from '../../shared/local-tree-builder';
import { getCollectionSyncMirrorForWorkspace } from '../mirrors/collection-sync-mirror';
import { getFolderSyncMirrorForWorkspace } from '../mirrors/folder-sync-mirror';
import { getTemplateCollectionSyncMirrorForWorkspace } from '../mirrors/template-collection-sync-mirror';
import { getTemplateFolderSyncMirrorForWorkspace } from '../mirrors/template-folder-sync-mirror';
import { type ListKeys, useContainerSlots, useWorkspaceRecords } from '../workspace-records';
import type { RulesRead } from './rules-read';

interface RuleLists {
  rules: Rule[];
  collections: Collection[];
  folders: PersistedLocalFolder[];
  templates: Template[];
  templateCollections: Collection[];
  templateFolders: PersistedLocalFolder[];
}

const NO_LISTS: RuleLists = {
  rules: [],
  collections: [],
  folders: [],
  templates: [],
  templateCollections: [],
  templateFolders: [],
};

function listKeys(workspaceId: string): ListKeys<RuleLists> {
  const keys = wsKeys(workspaceId);
  return {
    rules: keys.rules,
    collections: keys.collections,
    folders: keys.folders,
    templates: keys.templates,
    templateCollections: keys.templateCollections,
    templateFolders: keys.templateFolders,
  };
}

export interface WorkspaceRules extends RulesRead {
  /** The folder lists no surface draws but a write resolves a parent in. */
  folders: PersistedLocalFolder[];
  templateFolders: PersistedLocalFolder[];
}

/**
 * `workspaceId`: the workspace shown, `null` when the surface shows
 * none, `undefined` on a surface that reads its rules from the host.
 */
export function useWorkspaceRules(workspaceId: string | null | undefined): WorkspaceRules {
  const { ready, lists } = useWorkspaceRecords(workspaceId, NO_LISTS, listKeys);

  const ruleCollectionMirror = useMemo(
    () => (workspaceId ? getCollectionSyncMirrorForWorkspace(workspaceId) : null),
    [workspaceId],
  );
  const ruleFolderMirror = useMemo(
    () => (workspaceId ? getFolderSyncMirrorForWorkspace(workspaceId) : null),
    [workspaceId],
  );
  const templateCollectionMirror = useMemo(
    () => (workspaceId ? getTemplateCollectionSyncMirrorForWorkspace(workspaceId) : null),
    [workspaceId],
  );
  const templateFolderMirror = useMemo(
    () => (workspaceId ? getTemplateFolderSyncMirrorForWorkspace(workspaceId) : null),
    [workspaceId],
  );
  const ruleSlotsOf = useContainerSlots(
    ruleCollectionMirror,
    ruleFolderMirror,
    FOLDER_CHILDREN_PATH,
    FOLDER_ITEMS_PATH,
  );
  const templateSlotsOf = useContainerSlots(
    templateCollectionMirror,
    templateFolderMirror,
    TEMPLATE_FOLDER_CHILDREN_PATH,
    TEMPLATE_FOLDER_ITEMS_PATH,
  );

  const { rules, collections, folders, templates, templateCollections, templateFolders } = lists;
  const localCollectionTrees = useMemo(
    () => buildLocalCollectionTrees(collections, folders, rules, ruleSlotsOf),
    [collections, folders, rules, ruleSlotsOf],
  );
  const templateCollectionTrees = useMemo(
    () => buildTemplateCollectionTrees(templateCollections, templateFolders, templates, templateSlotsOf),
    [templateCollections, templateFolders, templates, templateSlotsOf],
  );

  return {
    rules,
    localCollections: collections,
    localCollectionTrees,
    folders,
    templates,
    templateCollections,
    templateCollectionTrees,
    templateFolders,
    treesLoaded: ready,
  };
}
