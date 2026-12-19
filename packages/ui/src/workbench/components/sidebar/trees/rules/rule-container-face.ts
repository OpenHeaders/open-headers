/**
 * The face of a Rules collection, of a folder, and of the block an empty
 * one shows: the folder glyph in the pause tone, the `+` that adds a rule
 * or a folder inside, the `⋯` that pauses, renames, exports and deletes —
 * each entry only where the person is offered it.
 */

import { FolderOpenOutlined, FolderOutlined, PlusOutlined } from '@ant-design/icons';
import { COLLECTION_ENTITY_TYPE, FOLDER_ENTITY_TYPE } from '@openheaders/core/sync';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import type { RuleContainerOffers } from '../../../../offers/row-offers';
import type { SidebarExportEntity } from '../../../workspace-export/build-export-scope';
import { exportNodeFields } from '../../export-fields';
import { iconEl } from '../../icons';
import { containerActionMenuItems, containerAddMenuItems, ruleTypeSubmenu } from '../../menus';
import { offeredRowWrites } from '../../offered-row';
import type { TreeNode } from '../../types';
import { placeOf } from '../row-place';
import type { RuleContainerFacts, RulesRow } from './rule-rows';
import type { RulesFaceContext } from './rules-context';

const QUIET = 'var(--ant-color-text-tertiary, #999)';
const PAUSED = 'var(--ant-color-warning, #faad14)';

interface ContainerAdds {
  onAddRule?: (type: string) => void;
  onAddFolder?: () => void;
}

/** What a container's `+` and its empty block add: one list for both, so neither picks for the person. */
function containerAdds(
  ctx: RulesFaceContext,
  offers: RuleContainerOffers,
  place: { rowId: string; path: string; collectionId: string; folderPath?: string },
): ContainerAdds {
  const { act, t } = ctx;
  return {
    ...(offers.addRule
      ? {
          onAddRule: (type: string) =>
            act.onCreateRule(type, {
              collectionId: place.collectionId,
              ...(place.folderPath === undefined ? {} : { folderPath: place.folderPath }),
            }),
        }
      : {}),
    ...(offers.addFolder
      ? {
          onAddFolder: () => {
            void act.createLocalFolder(t('workbench.sidebar.defaults.newFolder'), place.path).then((folder) => {
              if (folder) {
                act.setExpandedKeys((prev) => {
                  const next = new Set(prev);
                  next.add(place.rowId);
                  return next;
                });
                act.onOpenFolderOverview?.(folder.uid, folder.name, true);
              }
            });
          },
        }
      : {}),
  };
}

/**
 * What an empty collection or folder says after its title: a button for
 * each thing the person may add — the same rule types the container's
 * `+` offers, so the button picks nothing on the user's behalf — and the
 * invitation, said at a hover of the row. Nothing where neither is
 * offered: the title alone says the container is empty.
 */
function emptyContainerInvitation(
  { onAddRule, onAddFolder }: ContainerAdds,
  t: Translate,
): Pick<TreeNode, 'placeholderMessage' | 'placeholderActions'> {
  if (!onAddRule && !onAddFolder) return {};
  return {
    placeholderMessage: t('workbench.sidebar.placeholder.addRuleOrFolder'),
    placeholderActions: [
      ...(onAddRule
        ? [
            {
              label: t('workbench.sidebar.placeholder.rule'),
              title: t('workbench.sidebar.placeholder.addRule'),
              icon: iconEl(PlusOutlined, QUIET),
              menuItems: ruleTypeSubmenu(onAddRule, t),
            },
          ]
        : []),
      ...(onAddFolder
        ? [
            {
              label: t('workbench.sidebar.placeholder.folder'),
              title: t('workbench.sidebar.placeholder.addFolder'),
              icon: iconEl(FolderOutlined, QUIET),
              onClick: onAddFolder,
            },
          ]
        : []),
    ],
  };
}

export function ruleEmptyFace(row: RulesRow, ctx: RulesFaceContext): TreeNode | null {
  const facts = row.of;
  if (facts.type !== 'empty' || row.parentId === undefined) return null;
  const inFolder = facts.container === 'folder';
  const adds = containerAdds(ctx, inFolder ? ctx.offers.folder : ctx.offers.collection, {
    rowId: row.parentId,
    path: facts.path,
    collectionId: facts.collectionId,
    ...(inFolder ? { folderPath: facts.path } : {}),
  });
  return {
    ...placeOf(row),
    icon: null,
    canRename: false,
    canDelete: false,
    canAddChild: false,
    placeholderTitle: ctx.t(
      inFolder
        ? 'workbench.sidebar.placeholder.folderEmptyTitle'
        : 'workbench.sidebar.placeholder.collectionEmptyTitle',
    ),
    ...emptyContainerInvitation(adds, ctx.t),
  };
}

export function ruleContainerFace(row: RulesRow, facts: RuleContainerFacts, ctx: RulesFaceContext): TreeNode {
  const { act, t } = ctx;
  const isCollection = facts.type === 'collection';
  const offers = isCollection ? ctx.offers.collection : ctx.offers.folder;
  const name = row.label;
  const entity: SidebarExportEntity = { kind: facts.type, uid: facts.uid, name };
  const adds = containerAdds(ctx, offers, {
    rowId: row.id,
    path: facts.path,
    collectionId: isCollection ? facts.uid : facts.collectionId,
    ...(isCollection ? {} : { folderPath: facts.path }),
  });
  const onDelete = () =>
    act.confirmDelete(name, () => {
      void (isCollection ? act.deleteLocalCollection(facts.uid) : act.deleteLocalFolder(facts.uid));
    });

  return {
    ...placeOf(row),
    icon: iconEl(isCollection ? FolderOpenOutlined : FolderOutlined, facts.paused ? PAUSED : QUIET),
    canAddChild: true,
    ...exportNodeFields(entity, act.onExportEntity),
    onOpen: () => {
      act.toggleExpand(row.id);
      if (isCollection) act.onOpenCollectionOverview?.(facts.uid, name);
      else act.onOpenFolderOverview?.(facts.uid, name);
    },
    ...offeredRowWrites(offers, {
      onRename: async (next: string) => {
        void (isCollection ? act.renameLocalCollection(facts.uid, next) : act.renameLocalFolder(facts.uid, next));
      },
      onDelete,
    }),
    addMenuItems: containerAddMenuItems(adds, t),
    actionMenuItems: containerActionMenuItems(
      {
        ...(offers.rename ? { onRename: () => act.setRenamingId(row.id) } : {}),
        ...(offers.remove ? { onDelete } : {}),
        effectivelyPaused: facts.paused,
        hasOwnMarker: facts.ownMarker,
        hasNestedMarkers: facts.nestedMarkers,
        ...(offers.pause
          ? {
              onTogglePause: () => act.togglePause({ type: facts.type, uid: facts.uid, path: facts.path }),
              onClearOverride: () => act.clearPauseOverride(facts.uid),
              onClearNested: () => act.clearNestedPauseOverrides(ctx.childrenOf({ kind: facts.type, uid: facts.uid })),
            }
          : {}),
        kind: facts.type,
        ...(act.onExportEntity ? { onExport: () => act.onExportEntity?.(entity) } : {}),
        ...(isCollection && act.onOpenCollectionVariables
          ? { onOpenVariables: () => act.onOpenCollectionVariables?.(facts.uid, name) }
          : {}),
      },
      t,
    ),
    awareness: { entityType: isCollection ? COLLECTION_ENTITY_TYPE : FOLDER_ENTITY_TYPE, entityId: facts.uid },
  };
}
