import { FileTextOutlined, FolderOpenOutlined, FolderOutlined } from '@ant-design/icons';
import {
  TEMPLATE_COLLECTION_ENTITY_TYPE,
  TEMPLATE_ENTITY_TYPE,
  TEMPLATE_FOLDER_ENTITY_TYPE,
} from '@openheaders/core/sync';
import type { Template, TemplateNode, TreeNode as CoreTreeNode } from '@openheaders/core/types';
import { useCallback, useMemo } from 'react';
import type { MessageKey } from '@openheaders/i18n';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { RowOffers } from '../../offers/row-offers';
import { TEMPLATES_BY_TYPE } from '../../rule-templates';
import { renderTwoToneIcon } from '../shared/TwoToneIconPicker';
import { exportNodeFields } from './export-fields';
import { iconEl } from './icons';
import { containerActionMenuItems, DEFAULT_TEMPLATE_COLLECTION, templateContainerAddMenuItems } from './menus';
import { offeredRowWrites } from './offered-row';
import type { TreeNode } from './types';
import type { SidebarExportEntity } from '../workspace-export/build-export-scope';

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

interface UseTemplateTreeNodesParams {
  /** What the person may do to a row of this tree — a row carries only the controls offered. */
  offers: RowOffers['templates'];
  templateCollectionTrees: readonly { uid: string; name: string; path: string; tree: CoreTreeNode[] }[];
  /** Reveal-aware expansion predicate — see `useRulesTreeNodes`. */
  isExpandedKey: (id: string) => boolean;
  setExpandedKeys: React.Dispatch<React.SetStateAction<Set<string>>>;
  toggleExpand: (key: string) => void;
  setRenamingId: (id: string | null) => void;
  filterText: string;
  confirmDelete: (name: string, onConfirm: () => void) => void;
  createTemplateFolder: (
    name: string,
    parentPath: string,
  ) => Promise<{ uid: string; path: string; name: string } | null>;
  renameTemplateFolder: (uid: string, name: string) => Promise<unknown> | unknown;
  deleteTemplateFolder: (uid: string) => Promise<unknown> | unknown;
  renameTemplateCollection: (uid: string, name: string) => Promise<unknown> | unknown;
  deleteTemplateCollection: (uid: string) => Promise<unknown> | unknown;
  updateTemplate: (uid: string, patch: Partial<Template>) => Promise<unknown> | unknown;
  deleteTemplate: (uid: string) => Promise<unknown> | unknown;
  onCreateRule: (type: string, context?: { collectionId: string; folderPath?: string }, templateKey?: string) => void;
  onSelectTemplate?: (uid: string) => void;
  onOpenTemplateCollectionOverview?: (uid: string, name: string, autoRename?: boolean) => void;
  onOpenTemplateFolderOverview?: (uid: string, name: string, autoRename?: boolean) => void;
  onExportEntity?: (entity: SidebarExportEntity) => void;
  /** Open the template-collection variables editor tab. */
  onOpenCollectionVariables?: (uid: string, name: string) => void;
}

/** Filter-mode pruning — see `subtreeHasRuleMatch`: no empty
 *  containers under a live filter. */
function subtreeHasTemplateMatch(nodes: CoreTreeNode[], lowerFilter: string): boolean {
  for (const n of nodes) {
    if (n.type === 'template' && n.name.toLowerCase().includes(lowerFilter)) return true;
    if (n.type === 'folder') {
      if (n.name.toLowerCase().includes(lowerFilter)) return true;
      if (subtreeHasTemplateMatch(n.children, lowerFilter)) return true;
    }
  }
  return false;
}

export function useTemplateTreeNodes(p: UseTemplateTreeNodesParams): {
  systemTemplateNodes: TreeNode[];
  templateNodes: TreeNode[];
} {
  const t = useT();
  const lowerFilter = p.filterText.toLowerCase();

  const walkTemplateTree = useCallback(
    (v5Nodes: CoreTreeNode[], depth: number, parentId: string, collectionId: string): TreeNode[] => {
      const items: TreeNode[] = [];

      for (const node of v5Nodes) {
        if (node.type === 'folder') {
          if (
            lowerFilter &&
            !node.name.toLowerCase().includes(lowerFilter) &&
            !subtreeHasTemplateMatch(node.children, lowerFilter)
          ) {
            continue;
          }
          const fid = `tpl-folder-${node.uid}`;
          const isExpanded = p.isExpandedKey(fid);
          const offers = p.offers.folder;
          const onAddFolder = offers.addFolder
            ? () => {
                void p.createTemplateFolder(t('workbench.sidebar.defaults.newFolder'), node.path).then((f) => {
                  if (f) {
                    p.setExpandedKeys((prev) => {
                      const next = new Set(prev);
                      next.add(fid);
                      return next;
                    });
                    p.onOpenTemplateFolderOverview?.(f.uid, f.name, true);
                  }
                });
              }
            : undefined;
          const onDelete = () =>
            p.confirmDelete(node.name, () => {
              void p.deleteTemplateFolder(node.uid);
            });

          items.push({
            id: fid,
            kind: 'folder',
            label: node.name,
            depth,
            expandable: true,
            parentId,
            icon: iconEl(FolderOutlined, 'var(--ant-color-text-tertiary, #999)'),
            canAddChild: true,
            ...exportNodeFields({ kind: 'folder', uid: node.uid, name: node.name }, p.onExportEntity),
            onOpen: () => {
              p.toggleExpand(fid);
              p.onOpenTemplateFolderOverview?.(node.uid, node.name);
            },
            ...offeredRowWrites(offers, {
              onRename: async (name: string) => {
                void p.renameTemplateFolder(node.uid, name);
              },
              onDelete,
            }),
            addMenuItems: templateContainerAddMenuItems(onAddFolder, t),
            actionMenuItems: containerActionMenuItems(
              {
                ...(offers.rename ? { onRename: () => p.setRenamingId(fid) } : {}),
                ...(offers.remove ? { onDelete } : {}),
                kind: 'folder',
                ...(p.onExportEntity
                  ? { onExport: () => p.onExportEntity?.({ kind: 'folder', uid: node.uid, name: node.name }) }
                  : {}),
              },
              t,
            ),
            awareness: { entityType: TEMPLATE_FOLDER_ENTITY_TYPE, entityId: node.uid },
          });
          if (isExpanded) {
            const children = walkTemplateTree(node.children, depth + 1, fid, collectionId);
            if (children.length > 0) {
              items.push(...children);
            } else if (!lowerFilter || node.children.length === 0) {
              items.push({
                id: `${fid}-empty`,
                kind: 'placeholder',
                label: '',
                depth: depth + 1,
                parentId: fid,
                expandable: false,
                icon: null,
                canRename: false,
                canDelete: false,
                canAddChild: false,
                placeholderTitle: t('workbench.sidebar.placeholder.folderEmptyTitle'),
                placeholderMessage: t('workbench.sidebar.placeholder.templateFolderEmptyMessage'),
              });
            }
          }
        } else if (node.type === 'template') {
          if (lowerFilter && !node.name.toLowerCase().includes(lowerFilter)) continue;
          const tid = `tpl-${node.uid}`;
          const tplNode = node as TemplateNode;

          items.push({
            id: tid,
            kind: 'leaf',
            label: node.name,
            depth,
            expandable: false,
            parentId,
            icon:
              renderTwoToneIcon(tplNode.icon, { fontSize: 12 }) ||
              iconEl(FileTextOutlined, 'var(--ant-color-text-tertiary, #999)'),
            canAddChild: false,
            onOpen: () => p.onSelectTemplate?.(node.uid),
            ...offeredRowWrites(p.offers.template, {
              onRename: async (name: string) => {
                void p.updateTemplate(node.uid, { name });
              },
              onDelete: () =>
                p.confirmDelete(node.name, () => {
                  void p.deleteTemplate(node.uid);
                }),
            }),
            ...exportNodeFields({ kind: 'template', uid: node.uid, name: node.name }, p.onExportEntity),
            awareness: { entityType: TEMPLATE_ENTITY_TYPE, entityId: node.uid },
          });
        }
      }

      return items;
    },
    [
      p.offers,
      p.isExpandedKey,
      lowerFilter,
      p.toggleExpand,
      p.createTemplateFolder,
      p.renameTemplateFolder,
      p.deleteTemplateFolder,
      p.updateTemplate,
      p.deleteTemplate,
      p.confirmDelete,
      p.onSelectTemplate,
      p.onOpenTemplateFolderOverview,
      p.setExpandedKeys,
      p.setRenamingId,
      p.onExportEntity,
      t,
    ],
  );

  const systemTemplateNodes = useMemo((): TreeNode[] => {
    const items: TreeNode[] = [];
    // A system template's one behaviour is a new rule made from it: for
    // who may not make a rule the group is absent, never a row that
    // opens nothing.
    if (!p.offers.ruleFromSystemTemplate) return items;
    const colId = 'sys-tpl-col';
    // A live query defaults the group open (search-as-typed UX) —
    // the reveal-aware predicate carries that plus the user's
    // in-reveal collapses.
    const isExpanded = p.isExpandedKey(colId);

    // Hide the "System Templates" group entirely when an active filter
    // doesn't match the group label OR any bundled template inside.
    // Without this gate the group stays visible (with all children
    // hidden) while user-defined collections correctly drop out — an
    // inconsistency that reads as a bug.
    if (lowerFilter && !t('workbench.sidebar.templates.systemGroup').toLowerCase().includes(lowerFilter)) {
      const hasMatch = Object.values(TEMPLATES_BY_TYPE).some((tpls) =>
        tpls.some((tpl) => t(tpl.nameKey).toLowerCase().includes(lowerFilter)),
      );
      if (!hasMatch) return items;
    }

    items.push({
      id: colId,
      kind: 'group',
      label: t('workbench.sidebar.templates.systemGroup'),
      depth: 0,
      expandable: true,
      icon: iconEl(FolderOpenOutlined, 'var(--ant-color-text-tertiary, #999)'),
      canRename: false,
      canDelete: false,
      canAddChild: false,
      onOpen: () => p.toggleExpand(colId),
    });

    if (isExpanded) {
      for (const [ruleType, tpls] of Object.entries(TEMPLATES_BY_TYPE)) {
        if (tpls.length === 0) continue;
        const filteredTpls = lowerFilter
          ? tpls.filter((tpl) => t(tpl.nameKey).toLowerCase().includes(lowerFilter))
          : tpls;
        if (lowerFilter && filteredTpls.length === 0) continue;

        const folderId = `sys-tpl-${ruleType}`;
        const folderExpanded = p.isExpandedKey(folderId);

        items.push({
          id: folderId,
          kind: 'folder',
          label: RULE_TYPE_LABEL_KEY[ruleType] ? t(RULE_TYPE_LABEL_KEY[ruleType]) : ruleType,
          depth: 1,
          expandable: true,
          parentId: colId,
          icon: iconEl(FolderOutlined, 'var(--ant-color-text-tertiary, #999)'),
          canRename: false,
          canDelete: false,
          canAddChild: false,
          onOpen: () => p.toggleExpand(folderId),
        });

        if (folderExpanded) {
          for (const tpl of filteredTpls) {
            items.push({
              id: `sys-tpl-item-${tpl.key}`,
              kind: 'leaf',
              label: t(tpl.nameKey),
              depth: 2,
              expandable: false,
              parentId: folderId,
              icon: renderTwoToneIcon(tpl.icon, { fontSize: 12 }),
              canRename: false,
              canDelete: false,
              canAddChild: false,
              onOpen: () => p.onCreateRule(ruleType, undefined, tpl.key),
            });
          }
        }
      }
    }

    return items;
  }, [p.offers.ruleFromSystemTemplate, p.isExpandedKey, lowerFilter, p.toggleExpand, p.onCreateRule, t]);

  const templateNodes = useMemo((): TreeNode[] => {
    const items: TreeNode[] = [];

    for (const collection of p.templateCollectionTrees) {
      if (lowerFilter && !collection.name.toLowerCase().includes(lowerFilter)) {
        if (!subtreeHasTemplateMatch(collection.tree, lowerFilter)) continue;
      }

      const colId = `tpl-col-${collection.uid}`;
      const isExpanded = p.isExpandedKey(colId);
      const isDefault = collection.name === DEFAULT_TEMPLATE_COLLECTION;
      // The default collection is nobody's to rename or delete.
      const offers = {
        addFolder: p.offers.collection.addFolder,
        rename: p.offers.collection.rename && !isDefault,
        remove: p.offers.collection.remove && !isDefault,
      };
      const onAddFolder = offers.addFolder
        ? () => {
            void p.createTemplateFolder(t('workbench.sidebar.defaults.newFolder'), collection.path).then((f) => {
              if (f) {
                p.setExpandedKeys((prev) => {
                  const next = new Set(prev);
                  next.add(colId);
                  return next;
                });
                p.onOpenTemplateFolderOverview?.(f.uid, f.name, true);
              }
            });
          }
        : undefined;
      const onDelete = () =>
        p.confirmDelete(collection.name, () => {
          void p.deleteTemplateCollection(collection.uid);
        });

      items.push({
        id: colId,
        kind: 'group',
        label: collection.name,
        depth: 0,
        expandable: true,
        icon: iconEl(FolderOpenOutlined, 'var(--ant-color-text-tertiary, #999)'),
        canAddChild: true,
        ...(isDefault
          ? {}
          : exportNodeFields({ kind: 'collection', uid: collection.uid, name: collection.name }, p.onExportEntity)),
        onOpen: () => {
          p.toggleExpand(colId);
          p.onOpenTemplateCollectionOverview?.(collection.uid, collection.name);
        },
        ...offeredRowWrites(offers, {
          onRename: async (name: string) => {
            void p.renameTemplateCollection(collection.uid, name);
          },
          onDelete,
        }),
        addMenuItems: templateContainerAddMenuItems(onAddFolder, t),
        actionMenuItems: isDefault
          ? undefined
          : containerActionMenuItems(
              {
                ...(offers.rename ? { onRename: () => p.setRenamingId(colId) } : {}),
                ...(offers.remove ? { onDelete } : {}),
                kind: 'collection',
                ...(p.onExportEntity
                  ? {
                      onExport: () =>
                        p.onExportEntity?.({ kind: 'collection', uid: collection.uid, name: collection.name }),
                    }
                  : {}),
                ...(p.onOpenCollectionVariables
                  ? { onOpenVariables: () => p.onOpenCollectionVariables?.(collection.uid, collection.name) }
                  : {}),
              },
              t,
            ),
        ...(isDefault ? {} : { awareness: { entityType: TEMPLATE_COLLECTION_ENTITY_TYPE, entityId: collection.uid } }),
      });

      if (isExpanded) {
        const children = walkTemplateTree(collection.tree, 1, colId, collection.uid);
        if (children.length > 0) {
          items.push(...children);
        } else if (!lowerFilter || collection.tree.length === 0) {
          items.push({
            id: `${colId}-empty`,
            kind: 'placeholder',
            label: '',
            depth: 1,
            parentId: colId,
            expandable: false,
            icon: null,
            canRename: false,
            canDelete: false,
            canAddChild: false,
            placeholderTitle: t('workbench.sidebar.placeholder.templatesEmptyTitle'),
            placeholderMessage: t('workbench.sidebar.placeholder.templatesEmptyMessage'),
          });
        }
      }
    }

    return items;
  }, [
    p.offers,
    p.templateCollectionTrees,
    lowerFilter,
    p.isExpandedKey,
    p.toggleExpand,
    walkTemplateTree,
    p.renameTemplateCollection,
    p.deleteTemplateCollection,
    p.createTemplateFolder,
    p.confirmDelete,
    p.onOpenTemplateCollectionOverview,
    p.onOpenTemplateFolderOverview,
    p.setExpandedKeys,
    p.setRenamingId,
    p.onExportEntity,
    p.onOpenCollectionVariables,
    t,
  ]);

  return { systemTemplateNodes, templateNodes };
}
