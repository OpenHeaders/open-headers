/**
 * The Templates section's rows, two lists under one header: the system
 * templates — one group, a folder a rule type, a row a template — and
 * the workspace's own collections with their folders and templates.
 *
 * A system template's one behaviour is a new rule made from it: for who
 * may not make a rule the group is absent, never a row that opens
 * nothing.
 */

import type { TreeNode as CoreTreeNode } from '@openheaders/core/types';
import type { MessageKey } from '@openheaders/i18n';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import { TEMPLATES_BY_TYPE } from '../../../../rule-templates';
import { DEFAULT_TEMPLATE_COLLECTION } from '../../menus';
import type { TreeRow } from '../../rows/tree-row';
import { blockPlaces, emptyBlockPlaces } from '../empty-block';

export const TEMPLATES_TREE = 'templates';

const RULE_TYPE_LABEL_KEY: Record<string, MessageKey> = {
  header: 'workbench.sidebar.ruleType.header',
  block: 'workbench.sidebar.ruleType.block',
  redirect: 'workbench.sidebar.ruleType.redirect',
  'query-param': 'workbench.sidebar.ruleType.queryParam',
  inject: 'workbench.sidebar.ruleType.inject',
  delay: 'workbench.sidebar.ruleType.delay',
  'request-body': 'workbench.sidebar.ruleType.requestBody',
  response: 'workbench.sidebar.ruleType.response',
  ws: 'workbench.sidebar.ruleType.ws',
  sse: 'workbench.sidebar.ruleType.sse',
  auth: 'workbench.sidebar.ruleType.auth',
};

/** The system group and its folders: rows that only open. */
interface SystemContainerFacts {
  readonly type: 'system-container';
}

interface SystemTemplateFacts {
  readonly type: 'system-template';
  readonly ruleType: string;
  readonly key: string;
  readonly icon: string;
}

export interface TemplateCollectionFacts {
  readonly type: 'collection';
  readonly uid: string;
  readonly path: string;
  /** The default collection is nobody's to rename or delete. */
  readonly isDefault: boolean;
}

export interface TemplateFolderFacts {
  readonly type: 'folder';
  readonly uid: string;
  readonly path: string;
}

interface TemplateFacts {
  readonly type: 'template';
  readonly uid: string;
  readonly icon: string;
}

interface EmptyFacts {
  readonly type: 'empty';
  readonly container: 'collection' | 'folder';
}

export interface TemplatesRow extends TreeRow {
  readonly tree: typeof TEMPLATES_TREE;
  readonly of:
    | SystemContainerFacts
    | SystemTemplateFacts
    | TemplateCollectionFacts
    | TemplateFolderFacts
    | TemplateFacts
    | EmptyFacts;
}

export function isTemplatesRow(row: TreeRow): row is TemplatesRow {
  return row.tree === TEMPLATES_TREE;
}

const SYSTEM_GROUP_ID = 'sys-tpl-col';
const SYSTEM_CONTAINER: SystemContainerFacts = { type: 'system-container' };

export interface SystemTemplateRowsInput {
  isExpandedKey: (id: string) => boolean;
  lowerFilter: string;
  t: Translate;
}

export function systemTemplateRows({ isExpandedKey, lowerFilter, t }: SystemTemplateRowsInput): TemplatesRow[] {
  const rows: TemplatesRow[] = [];
  const groupLabel = t('workbench.sidebar.templates.systemGroup');

  // The group goes with a filter that matches neither its label nor any
  // template inside — as the user's own collections drop out.
  if (lowerFilter && !groupLabel.toLowerCase().includes(lowerFilter)) {
    const hasMatch = Object.values(TEMPLATES_BY_TYPE).some((templates) =>
      templates.some((template) => t(template.nameKey).toLowerCase().includes(lowerFilter)),
    );
    if (!hasMatch) return rows;
  }

  rows.push({
    id: SYSTEM_GROUP_ID,
    tree: TEMPLATES_TREE,
    kind: 'group',
    label: groupLabel,
    depth: 0,
    expandable: true,
    of: SYSTEM_CONTAINER,
  });
  if (!isExpandedKey(SYSTEM_GROUP_ID)) return rows;

  for (const [ruleType, templates] of Object.entries(TEMPLATES_BY_TYPE)) {
    if (templates.length === 0) continue;
    const shown = lowerFilter
      ? templates.filter((template) => t(template.nameKey).toLowerCase().includes(lowerFilter))
      : templates;
    if (lowerFilter && shown.length === 0) continue;

    const folderId = `sys-tpl-${ruleType}`;
    rows.push({
      id: folderId,
      tree: TEMPLATES_TREE,
      kind: 'folder',
      label: RULE_TYPE_LABEL_KEY[ruleType] ? t(RULE_TYPE_LABEL_KEY[ruleType]) : ruleType,
      depth: 1,
      expandable: true,
      parentId: SYSTEM_GROUP_ID,
      of: SYSTEM_CONTAINER,
    });
    if (!isExpandedKey(folderId)) continue;

    for (const template of shown) {
      rows.push({
        id: `sys-tpl-item-${template.key}`,
        tree: TEMPLATES_TREE,
        kind: 'leaf',
        label: t(template.nameKey),
        depth: 2,
        expandable: false,
        parentId: folderId,
        of: { type: 'system-template', ruleType, key: template.key, icon: template.icon },
      });
    }
  }
  return rows;
}

/** Filter-mode pruning — no empty containers under a live filter. */
function subtreeHasTemplateMatch(nodes: readonly CoreTreeNode[], lowerFilter: string): boolean {
  for (const node of nodes) {
    if (node.type === 'template' && node.name.toLowerCase().includes(lowerFilter)) return true;
    if (node.type === 'folder') {
      if (node.name.toLowerCase().includes(lowerFilter)) return true;
      if (subtreeHasTemplateMatch(node.children, lowerFilter)) return true;
    }
  }
  return false;
}

export interface TemplateRowsInput {
  trees: readonly { uid: string; name: string; path: string; tree: CoreTreeNode[] }[];
  isExpandedKey: (id: string) => boolean;
  lowerFilter: string;
}

/** A templates block offers nothing to add: its title and its sentence. */
const TEMPLATES_BLOCK = blockPlaces(emptyBlockPlaces({ buttons: false, sentence: true }));

function emptyRow(containerId: string, depth: number, container: EmptyFacts['container']): TemplatesRow {
  return {
    id: `${containerId}-empty`,
    tree: TEMPLATES_TREE,
    kind: 'placeholder',
    label: '',
    depth,
    expandable: false,
    parentId: containerId,
    ...TEMPLATES_BLOCK,
    of: { type: 'empty', container },
  };
}

export function templateRows({ trees, isExpandedKey, lowerFilter }: TemplateRowsInput): TemplatesRow[] {
  const rows: TemplatesRow[] = [];

  const walk = (nodes: readonly CoreTreeNode[], depth: number, parentId: string): number => {
    let listed = 0;
    for (const node of nodes) {
      if (node.type === 'folder') {
        if (
          lowerFilter &&
          !node.name.toLowerCase().includes(lowerFilter) &&
          !subtreeHasTemplateMatch(node.children, lowerFilter)
        ) {
          continue;
        }
        const id = `tpl-folder-${node.uid}`;
        rows.push({
          id,
          tree: TEMPLATES_TREE,
          kind: 'folder',
          label: node.name,
          depth,
          expandable: true,
          parentId,
          of: { type: 'folder', uid: node.uid, path: node.path },
        });
        listed += 1;
        if (!isExpandedKey(id)) continue;
        const children = walk(node.children, depth + 1, id);
        if (children === 0 && (!lowerFilter || node.children.length === 0)) {
          rows.push(emptyRow(id, depth + 1, 'folder'));
        }
      } else if (node.type === 'template') {
        if (lowerFilter && !node.name.toLowerCase().includes(lowerFilter)) continue;
        rows.push({
          id: `tpl-${node.uid}`,
          tree: TEMPLATES_TREE,
          kind: 'leaf',
          label: node.name,
          depth,
          expandable: false,
          parentId,
          of: { type: 'template', uid: node.uid, icon: node.icon },
        });
        listed += 1;
      }
    }
    return listed;
  };

  for (const collection of trees) {
    if (
      lowerFilter &&
      !collection.name.toLowerCase().includes(lowerFilter) &&
      !subtreeHasTemplateMatch(collection.tree, lowerFilter)
    ) {
      continue;
    }
    const id = `tpl-col-${collection.uid}`;
    rows.push({
      id,
      tree: TEMPLATES_TREE,
      kind: 'group',
      label: collection.name,
      depth: 0,
      expandable: true,
      of: {
        type: 'collection',
        uid: collection.uid,
        path: collection.path,
        isDefault: collection.name === DEFAULT_TEMPLATE_COLLECTION,
      },
    });
    if (!isExpandedKey(id)) continue;
    const children = walk(collection.tree, 1, id);
    if (children === 0 && (!lowerFilter || collection.tree.length === 0)) {
      rows.push(emptyRow(id, 1, 'collection'));
    }
  }
  return rows;
}
