import { CheckCircleOutlined, FolderOpenOutlined, FolderOutlined, PlusOutlined, StopOutlined } from '@ant-design/icons';
import { COLLECTION_ENTITY_TYPE, FOLDER_ENTITY_TYPE, RULE_ENTITY_TYPE } from '@openheaders/core/sync';
import type { Rule, TreeNode as CoreTreeNode } from '@openheaders/core/types';
import { hasNestedPauseMarkers, isRuleComplete, type PauseMarkers } from '@openheaders/core/utils';
import { useCallback, useMemo } from 'react';
import { type Translate, useT } from '@openheaders/ui/context/LocaleContext';
import type { PauseTarget } from '@openheaders/ui/context/PauseMarkersContext';
import { useUiTheme } from '@openheaders/ui/context/ui-theme';
import { useSteadyActions } from '@openheaders/ui/shared/steady-inputs';
import type { RowOffers } from '../../offers/row-offers';
import { buildRuleIcon } from '../shared/rule-icon';
import { exportNodeFields } from './export-fields';
import { composeBadge, iconEl } from './icons';
import { containerActionMenuItems, containerAddMenuItems, ruleTypeSubmenu } from './menus';
import { NO_ROWS } from './no-rows';
import { offeredRowWrites } from './offered-row';
import type { TreeNode } from './types';
import type { SidebarExportEntity } from '../workspace-export/build-export-scope';

/** What the tree's rows are built from: a list is built again when one of these changes, and at no other render. */
export interface RulesTreeData {
  /** What the person may do to a row of this tree — a row carries only the controls offered. */
  offers: RowOffers['rules'];
  /** Whether the Rules section is open: a folded section has no rows. */
  sectionOpen: boolean;
  rules: readonly Rule[];
  localCollectionTrees: readonly { uid: string; name: string; path: string; tree: CoreTreeNode[] }[];
  pauseMarkers: PauseMarkers;
  pausedUids: ReadonlySet<string>;
  unresolvableRuleUids: ReadonlySet<string>;
  dirtyRuleUids?: ReadonlySet<string>;
  /** Reveal-aware expansion predicate (owned by Sidebar): persistent
   *  `expandedKeys` normally; while a filter/search query is live,
   *  every branch defaults OPEN and the user's in-reveal collapses
   *  override it — so the caret and the children always agree. */
  isExpandedKey: (id: string) => boolean;
  filterText: string;
}

/** What a row does when it is pressed. A row reaches the newest of each; none of them builds a list again. */
export interface RulesTreeActions {
  setExpandedKeys: React.Dispatch<React.SetStateAction<Set<string>>>;
  toggleExpand: (key: string) => void;
  setRenamingId: (id: string | null) => void;
  confirmDelete: (name: string, onConfirm: () => void) => void;
  handleToggleRule: (uid: string, enabled: boolean) => void;
  togglePause: (target: PauseTarget) => void;
  clearPauseOverride: (uid: string) => void;
  clearNestedPauseOverrides: (children: readonly CoreTreeNode[]) => void;
  updateLocalRule: (uid: string, patch: Partial<Rule>) => Promise<unknown> | unknown;
  createLocalFolder: (name: string, parentPath: string) => Promise<{ uid: string; path: string; name: string } | null>;
  renameLocalFolder: (uid: string, name: string) => Promise<unknown> | unknown;
  deleteLocalFolder: (uid: string) => Promise<unknown> | unknown;
  renameLocalCollection: (uid: string, name: string) => Promise<unknown> | unknown;
  deleteLocalCollection: (uid: string) => Promise<unknown> | unknown;
  onCreateRule: (type: string, context?: { collectionId: string; folderPath?: string }, templateKey?: string) => void;
  onSelectRule: (uid: string) => void;
  onDeleteRule?: (uid: string) => void;
  /**
   * Open the workspace-export modal scoped to a single sidebar entity.
   * Used by the rule leaf, the collection group, and the folder row.
   * Resolution from `(kind, uid, name)` → `ExportModalScope` lives in
   * `build-export-scope`'s `buildEntityExportScope` so this hook stays UI-only.
   */
  onExportEntity?: (entity: SidebarExportEntity) => void;
  onOpenCollectionOverview?: (uid: string, name: string, autoRename?: boolean) => void;
  onOpenFolderOverview?: (uid: string, name: string, autoRename?: boolean) => void;
  /** Open the rule-collection variables editor tab. */
  onOpenCollectionVariables?: (uid: string, name: string) => void;
}

/** Filter-mode pruning: does this subtree contain a rule OR folder
 *  whose name matches? Folders that fail this AND don't match by name
 *  drop out entirely — a live filter must never surface empty
 *  containers. */
function subtreeHasRuleMatch(nodes: CoreTreeNode[], lowerFilter: string): boolean {
  for (const n of nodes) {
    if (n.type === 'rule' && n.name.toLowerCase().includes(lowerFilter)) return true;
    if (n.type === 'folder') {
      if (n.name.toLowerCase().includes(lowerFilter)) return true;
      if (subtreeHasRuleMatch(n.children, lowerFilter)) return true;
    }
  }
  return false;
}

/**
 * What an empty collection or folder says under its title: the
 * invitation and a button for each thing the person may add — the same
 * rule types the container's `+` offers, so the button picks nothing on
 * the user's behalf. Nothing where neither is offered: the title alone
 * says the container is empty.
 */
function emptyContainerInvitation(
  onAddRule: ((type: string) => void) | undefined,
  onAddFolder: (() => void) | undefined,
  t: Translate,
): Pick<TreeNode, 'placeholderMessage' | 'placeholderActions'> {
  if (!onAddRule && !onAddFolder) return {};
  return {
    placeholderMessage: t('workbench.sidebar.placeholder.addRuleOrFolder'),
    placeholderActions: [
      ...(onAddRule
        ? [
            {
              label: t('workbench.sidebar.placeholder.addRule'),
              icon: iconEl(PlusOutlined, 'var(--ant-color-text-tertiary, #999)'),
              menuItems: ruleTypeSubmenu(onAddRule, t),
            },
          ]
        : []),
      ...(onAddFolder
        ? [
            {
              label: t('workbench.sidebar.placeholder.addFolder'),
              icon: iconEl(FolderOutlined, 'var(--ant-color-text-tertiary, #999)'),
              onClick: onAddFolder,
            },
          ]
        : []),
    ],
  };
}

export function useRulesTreeNodes(data: RulesTreeData, actions: RulesTreeActions): TreeNode[] {
  const t = useT();
  const { dirtyTone } = useUiTheme();
  const act = useSteadyActions(actions);
  const lowerFilter = data.filterText.toLowerCase();

  const walkV5Tree = useCallback(
    (v5Nodes: CoreTreeNode[], depth: number, parentId: string, collectionId: string): TreeNode[] => {
      const items: TreeNode[] = [];

      for (const node of v5Nodes) {
        if (node.type === 'folder') {
          if (
            lowerFilter &&
            !node.name.toLowerCase().includes(lowerFilter) &&
            !subtreeHasRuleMatch(node.children, lowerFilter)
          ) {
            continue;
          }
          const fid = `folder-${node.uid}`;
          const isExpanded = data.isExpandedKey(fid);
          const folderPaused = data.pausedUids.has(node.uid);
          const folderHasOwnMarker = data.pauseMarkers.has(node.uid);
          const folderHasNestedMarkers = hasNestedPauseMarkers(node.children, data.pauseMarkers);
          const offers = data.offers.folder;
          const onAddRule = offers.addRule
            ? (type: string) => act.onCreateRule(type, { collectionId, folderPath: node.path })
            : undefined;
          const onAddFolder = offers.addFolder
            ? () => {
                void act.createLocalFolder(t('workbench.sidebar.defaults.newFolder'), node.path).then((f) => {
                  if (f) {
                    act.setExpandedKeys((prev) => {
                      const next = new Set(prev);
                      next.add(fid);
                      return next;
                    });
                    act.onOpenFolderOverview?.(f.uid, f.name, true);
                  }
                });
              }
            : undefined;
          const onDelete = () =>
            act.confirmDelete(node.name, () => {
              void act.deleteLocalFolder(node.uid);
            });

          items.push({
            id: fid,
            kind: 'folder',
            label: node.name,
            depth,
            expandable: true,
            parentId,
            icon: iconEl(
              FolderOutlined,
              folderPaused ? 'var(--ant-color-warning, #faad14)' : 'var(--ant-color-text-tertiary, #999)',
            ),
            canAddChild: true,
            ...exportNodeFields({ kind: 'folder', uid: node.uid, name: node.name }, act.onExportEntity),
            onOpen: () => {
              act.toggleExpand(fid);
              act.onOpenFolderOverview?.(node.uid, node.name);
            },
            ...offeredRowWrites(offers, {
              onRename: async (name: string) => {
                void act.renameLocalFolder(node.uid, name);
              },
              onDelete,
            }),
            addMenuItems: containerAddMenuItems(
              {
                ...(onAddRule ? { onAddRule } : {}),
                ...(onAddFolder ? { onAddFolder } : {}),
              },
              t,
            ),
            actionMenuItems: containerActionMenuItems(
              {
                ...(offers.rename ? { onRename: () => act.setRenamingId(fid) } : {}),
                ...(offers.remove ? { onDelete } : {}),
                effectivelyPaused: folderPaused,
                hasOwnMarker: folderHasOwnMarker,
                hasNestedMarkers: folderHasNestedMarkers,
                ...(offers.pause
                  ? {
                      onTogglePause: () => act.togglePause({ type: 'folder', uid: node.uid, path: node.path }),
                      onClearOverride: () => act.clearPauseOverride(node.uid),
                      onClearNested: () => act.clearNestedPauseOverrides(node.children),
                    }
                  : {}),
                kind: 'folder',
                ...(act.onExportEntity
                  ? { onExport: () => act.onExportEntity?.({ kind: 'folder', uid: node.uid, name: node.name }) }
                  : {}),
              },
              t,
            ),
            awareness: { entityType: FOLDER_ENTITY_TYPE, entityId: node.uid },
          });
          if (isExpanded) {
            const children = walkV5Tree(node.children, depth + 1, fid, collectionId);
            if (children.length > 0) {
              items.push(...children);
            } else if (!lowerFilter || node.children.length === 0) {
              // Placeholder only when the folder is TRULY empty in the
              // data — a folder whose children merely don't match the
              // live filter shows nothing (the scaffold would lie).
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
                ...emptyContainerInvitation(onAddRule, onAddFolder, t),
              });
            }
          }
        } else if (node.type === 'rule') {
          if (lowerFilter && !node.name.toLowerCase().includes(lowerFilter)) continue;
          const rid = `rule-${node.uid}`;
          const fullRule = data.rules.find((r) => r.uid === node.uid);
          const complete = fullRule ? isRuleComplete(fullRule) : true;
          const rulePaused = data.pausedUids.has(node.uid);
          const isUnresolved = complete && data.unresolvableRuleUids.has(node.uid);
          const isActive = node.enabled && complete && !rulePaused && !isUnresolved;

          let textBadge: { label: string; color: string } | null = null;
          if (rulePaused) {
            textBadge = { label: t('workbench.sidebar.badge.paused'), color: 'var(--ant-color-warning, #faad14)' };
          } else if (!complete) {
            textBadge = { label: t('workbench.sidebar.badge.draft'), color: 'var(--ant-color-text-tertiary, #999)' };
          } else if (isUnresolved) {
            textBadge = { label: t('workbench.sidebar.badge.unresolved'), color: 'var(--ant-color-error, #ff4d4f)' };
          } else if (!node.enabled) {
            textBadge = { label: t('workbench.sidebar.badge.off'), color: 'var(--ant-color-text-tertiary, #999)' };
          }
          const badge = composeBadge(textBadge, data.dirtyRuleUids?.has(node.uid) ? dirtyTone : null, undefined, t);

          items.push({
            id: rid,
            kind: 'leaf',
            label: node.name,
            depth,
            expandable: false,
            parentId,
            icon: buildRuleIcon({ ruleType: node.ruleType, rule: fullRule, isActive, paused: rulePaused }),
            badge,
            canAddChild: false,
            // The row's "Off" badge says the state to everyone; the
            // control that changes it is offered only to who may.
            ...(data.offers.rule.switchOnOff
              ? {
                  hoverActions: [
                    node.enabled
                      ? {
                          icon: iconEl(StopOutlined, 'var(--ant-color-text-tertiary, #999)', 11),
                          tooltip: t('workbench.sidebar.rule.disable'),
                          onClick: () => act.handleToggleRule(node.uid, false),
                        }
                      : {
                          icon: iconEl(CheckCircleOutlined, 'var(--ant-color-text-tertiary, #999)', 11),
                          tooltip: t('workbench.sidebar.rule.enable'),
                          onClick: () => act.handleToggleRule(node.uid, true),
                        },
                  ],
                }
              : {}),
            onOpen: () => act.onSelectRule(node.uid),
            // A rule whose record has not reached the page yet has no name to edit.
            ...offeredRowWrites(
              { rename: data.offers.rule.rename && fullRule !== undefined, remove: data.offers.rule.remove },
              {
                onRename: async (name: string) => {
                  void act.updateLocalRule(node.uid, { name });
                },
                onDelete: () =>
                  act.confirmDelete(node.name, () => {
                    act.onDeleteRule?.(node.uid);
                  }),
              },
            ),
            // Awareness identity for the rule leaf — TreeNodeRow wraps
            // the inline-rename input with `<EntityField path="name">`
            // when present, so renaming a rule from the sidebar
            // publishes presence on the same path the editor / breadcrumb
            // consume. Future entity types populate this in their
            // respective `useXTreeNodes` hooks.
            awareness: { entityType: RULE_ENTITY_TYPE, entityId: node.uid },
            ...exportNodeFields({ kind: 'rule', uid: node.uid, name: node.name }, act.onExportEntity),
          });
        }
      }

      return items;
    },
    [
      data.offers,
      data.isExpandedKey,
      lowerFilter,
      data.rules,
      data.pauseMarkers,
      data.pausedUids,
      data.unresolvableRuleUids,
      data.dirtyRuleUids,
      dirtyTone,
      act,
      t,
    ],
  );

  return useMemo((): TreeNode[] => {
    if (!data.sectionOpen) return NO_ROWS;
    const items: TreeNode[] = [];

    for (const collection of data.localCollectionTrees) {
      if (lowerFilter && !collection.name.toLowerCase().includes(lowerFilter)) {
        if (!subtreeHasRuleMatch(collection.tree, lowerFilter)) continue;
      }

      const colId = `col-${collection.uid}`;
      const isExpanded = data.isExpandedKey(colId);
      const offers = data.offers.collection;
      const onAddRule = offers.addRule
        ? (type: string) => act.onCreateRule(type, { collectionId: collection.uid })
        : undefined;
      const onAddFolder = offers.addFolder
        ? () => {
            void act.createLocalFolder(t('workbench.sidebar.defaults.newFolder'), collection.path).then((f) => {
              if (f) {
                act.setExpandedKeys((prev) => {
                  const next = new Set(prev);
                  next.add(colId);
                  return next;
                });
                act.onOpenFolderOverview?.(f.uid, f.name, true);
              }
            });
          }
        : undefined;
      const onDelete = () =>
        act.confirmDelete(collection.name, () => {
          void act.deleteLocalCollection(collection.uid);
        });

      const colPaused = data.pausedUids.has(collection.uid);
      const colHasOwnMarker = data.pauseMarkers.has(collection.uid);
      const colHasNestedMarkers = hasNestedPauseMarkers(collection.tree, data.pauseMarkers);
      items.push({
        id: colId,
        kind: 'group',
        label: collection.name,
        depth: 0,
        expandable: true,
        icon: iconEl(
          FolderOpenOutlined,
          colPaused ? 'var(--ant-color-warning, #faad14)' : 'var(--ant-color-text-tertiary, #999)',
        ),
        canAddChild: true,
        ...exportNodeFields({ kind: 'collection', uid: collection.uid, name: collection.name }, act.onExportEntity),
        onOpen: () => {
          act.toggleExpand(colId);
          act.onOpenCollectionOverview?.(collection.uid, collection.name);
        },
        ...offeredRowWrites(offers, {
          onRename: async (name: string) => {
            void act.renameLocalCollection(collection.uid, name);
          },
          onDelete,
        }),
        addMenuItems: containerAddMenuItems(
          {
            ...(onAddRule ? { onAddRule } : {}),
            ...(onAddFolder ? { onAddFolder } : {}),
          },
          t,
        ),
        actionMenuItems: containerActionMenuItems(
          {
            ...(offers.rename ? { onRename: () => act.setRenamingId(colId) } : {}),
            ...(offers.remove ? { onDelete } : {}),
            effectivelyPaused: colPaused,
            hasOwnMarker: colHasOwnMarker,
            hasNestedMarkers: colHasNestedMarkers,
            ...(offers.pause
              ? {
                  onTogglePause: () =>
                    act.togglePause({ type: 'collection', uid: collection.uid, path: collection.path }),
                  onClearOverride: () => act.clearPauseOverride(collection.uid),
                  onClearNested: () => act.clearNestedPauseOverrides(collection.tree),
                }
              : {}),
            kind: 'collection',
            ...(act.onExportEntity
              ? {
                  onExport: () =>
                    act.onExportEntity?.({ kind: 'collection', uid: collection.uid, name: collection.name }),
                }
              : {}),
            ...(act.onOpenCollectionVariables
              ? { onOpenVariables: () => act.onOpenCollectionVariables?.(collection.uid, collection.name) }
              : {}),
          },
          t,
        ),
        awareness: { entityType: COLLECTION_ENTITY_TYPE, entityId: collection.uid },
      });

      if (isExpanded) {
        const children = walkV5Tree(collection.tree, 1, colId, collection.uid);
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
            placeholderTitle: t('workbench.sidebar.placeholder.collectionEmptyTitle'),
            ...emptyContainerInvitation(onAddRule, onAddFolder, t),
          });
        }
      }
    }

    return items;
  }, [
    data.sectionOpen,
    data.offers,
    data.localCollectionTrees,
    lowerFilter,
    data.isExpandedKey,
    data.pauseMarkers,
    data.pausedUids,
    walkV5Tree,
    act,
    t,
  ]);
}
