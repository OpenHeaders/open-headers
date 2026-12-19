/**
 * The face of an API Requests collection, of a folder, and of the block
 * an empty one shows: the `+` that makes a request of any kind or a
 * folder inside, the `⋯` that renames, exports, starts a workflow from
 * the container's requests and deletes — each entry only where the
 * person is offered it. A collection this device holds back says so.
 */

import { FolderOpenOutlined, FolderOutlined, PlusOutlined } from '@ant-design/icons';
import { REQUEST_COLLECTION_ENTITY_TYPE, REQUEST_FOLDER_ENTITY_TYPE } from '@openheaders/core/sync';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import type { RequestContainerOffers } from '../../../../offers/row-offers';
import { type RequestKindAddMenuOptions, requestKindAddMenuItems } from '../../../../request-kind-menu';
import type { SidebarExportEntity } from '../../../workspace-export/build-export-scope';
import { exportNodeFields } from '../../export-fields';
import { composeBadge, folderTag, iconEl } from '../../icons';
import { containerActionMenuItems, containerAddMenuItems } from '../../menus';
import { offeredRowWrites } from '../../offered-row';
import type { TreeNode } from '../../types';
import { placeOf } from '../row-place';
import type { RequestContainerFacts, RequestsRow } from './request-rows';
import type { RequestsFaceContext } from './requests-context';

const QUIET = 'var(--ant-color-text-tertiary, #999)';

/** A container the person may add no request to. */
const NO_REQUEST_KIND: RequestKindAddMenuOptions = {};

interface ContainerPlace {
  rowId: string;
  path: string;
  collectionId: string;
  folderPath?: string;
}

interface ContainerAdds {
  kinds: RequestKindAddMenuOptions;
  onAddFolder?: () => void;
}

/**
 * What a container adds: the request kinds, each made at once inside it
 * with its row opened to show the new one, and a folder. One list for
 * the container's `+` and for the button its empty block offers.
 */
function containerAdds(ctx: RequestsFaceContext, offers: RequestContainerOffers, place: ContainerPlace): ContainerAdds {
  const { act, t } = ctx;
  const reveal = () =>
    act.setExpandedKeys((prev) => {
      const next = new Set(prev);
      next.add(place.rowId);
      return next;
    });
  const adding = (create: () => void) => () => {
    reveal();
    create();
  };
  const at = {
    collectionId: place.collectionId,
    ...(place.folderPath === undefined ? {} : { folderPath: place.folderPath }),
  };
  const kinds: RequestKindAddMenuOptions = offers.addRequest
    ? {
        onAddRequest: adding(() => act.onCreateRequest?.(at)),
        ...(act.onCreateGrpcRequest ? { onAddGrpcRequest: adding(() => act.onCreateGrpcRequest?.(at)) } : {}),
        ...(act.onCreateWebSocketRequest
          ? {
              onAddWebSocketRequest: adding(() => act.onCreateWebSocketRequest?.({ ...at, flavor: 'raw' })),
              onAddSocketIoRequest: adding(() => act.onCreateWebSocketRequest?.({ ...at, flavor: 'socketio' })),
            }
          : {}),
        ...(act.onCreateMqttRequest ? { onAddMqttRequest: adding(() => act.onCreateMqttRequest?.(at)) } : {}),
        ...(act.onCreateGraphqlRequest ? { onAddGraphqlRequest: adding(() => act.onCreateGraphqlRequest?.(at)) } : {}),
      }
    : NO_REQUEST_KIND;
  return {
    kinds,
    ...(offers.addFolder
      ? {
          onAddFolder: () => {
            void act.createRequestFolderRpc(t('workbench.sidebar.defaults.newFolder'), place.path).then((folder) => {
              if (folder) {
                reveal();
                act.onOpenRequestFolderOverview?.(folder.uid, folder.name, true);
              }
            });
          },
        }
      : {}),
  };
}

/**
 * What an empty collection or folder says after its title: a button for
 * each thing the person may add — the same protocols the container's `+`
 * offers, so the button picks nothing on the user's behalf — and the
 * invitation, said at a hover of the row. Nothing where neither is
 * offered: the title alone says the container is empty.
 */
function emptyContainerInvitation(
  { kinds, onAddFolder }: ContainerAdds,
  t: Translate,
): Pick<TreeNode, 'placeholderMessage' | 'placeholderActions'> {
  const kindItems = requestKindAddMenuItems(kinds, t);
  if (kindItems.length === 0 && !onAddFolder) return {};
  return {
    placeholderMessage: t('workbench.sidebar.placeholder.addRequestOrFolder'),
    placeholderActions: [
      ...(kindItems.length > 0
        ? [
            {
              label: t('workbench.sidebar.placeholder.request'),
              title: t('workbench.sidebar.placeholder.addRequest'),
              icon: iconEl(PlusOutlined, QUIET),
              menuItems: kindItems,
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

export function requestEmptyFace(row: RequestsRow, ctx: RequestsFaceContext): TreeNode | null {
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
      inFolder ? 'workbench.sidebar.placeholder.folderEmptyTitle' : 'workbench.sidebar.placeholder.requestsEmptyTitle',
    ),
    ...emptyContainerInvitation(adds, ctx.t),
  };
}

export function requestContainerFace(
  row: RequestsRow,
  facts: RequestContainerFacts,
  ctx: RequestsFaceContext,
): TreeNode {
  const { act, t, shownWorkspaceId } = ctx;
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
      void (isCollection ? act.deleteRequestCollectionRpc(facts.uid) : act.deleteRequestFolderRpc(facts.uid));
    });
  // The collection is the unit a person trusts, so its row alone says
  // this device holds it back; a trust is taken back where one stands.
  const held = isCollection && facts.held;
  const onStopTrusting =
    isCollection && facts.trusted && shownWorkspaceId !== null
      ? () => act.stopTrusting({ kind: 'collection', workspaceId: shownWorkspaceId, uid: facts.uid })
      : undefined;

  return {
    ...placeOf(row),
    icon: isCollection ? iconEl(FolderOpenOutlined, QUIET) : folderTag(FolderOutlined),
    ...(held
      ? {
          badge: composeBadge(
            { label: t('workbench.sidebar.badge.notTrusted'), color: 'var(--ant-color-warning, #faad14)' },
            null,
            undefined,
            t,
          ),
        }
      : {}),
    canAddChild: true,
    ...exportNodeFields(entity, act.onExportEntity),
    onOpen: () => {
      act.toggleExpand(row.id);
      if (isCollection) act.onOpenRequestCollectionOverview?.(facts.uid, name);
      else act.onOpenRequestFolderOverview?.(facts.uid, name);
    },
    ...offeredRowWrites(offers, {
      onRename: async (next: string) => {
        void (isCollection
          ? act.renameRequestCollectionRpc(facts.uid, next)
          : act.renameRequestFolderRpc(facts.uid, next));
      },
      onDelete,
    }),
    addMenuItems: containerAddMenuItems(
      { ...adds.kinds, ...(adds.onAddFolder ? { onAddFolder: adds.onAddFolder } : {}) },
      t,
    ),
    actionMenuItems: containerActionMenuItems(
      {
        ...(offers.rename ? { onRename: () => act.setRenamingId(row.id) } : {}),
        ...(offers.remove ? { onDelete } : {}),
        kind: facts.type,
        ...(act.onExportEntity ? { onExport: () => act.onExportEntity?.(entity) } : {}),
        ...(isCollection && act.onOpenCollectionVariables
          ? { onOpenVariables: () => act.onOpenCollectionVariables?.(facts.uid, name) }
          : {}),
        ...(offers.createWorkflow && act.onCreateWorkflowFromContainer
          ? {
              onCreateWorkflow: () =>
                act.onCreateWorkflowFromContainer?.({
                  name,
                  tree: ctx.childrenOf({ kind: facts.type, uid: facts.uid }),
                }),
            }
          : {}),
        ...(onStopTrusting ? { onStopTrusting } : {}),
      },
      t,
    ),
    awareness: {
      entityType: isCollection ? REQUEST_COLLECTION_ENTITY_TYPE : REQUEST_FOLDER_ENTITY_TYPE,
      entityId: facts.uid,
    },
  };
}
