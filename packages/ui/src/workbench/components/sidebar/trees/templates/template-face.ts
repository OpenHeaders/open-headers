/**
 * The face of a row of the Templates section: a system template that
 * makes a rule when opened, the workspace's own collections, folders and
 * templates with the writes the person is offered, and the block an
 * empty container shows.
 */

import { FileTextOutlined, FolderOpenOutlined, FolderOutlined } from '@ant-design/icons';
import {
  TEMPLATE_COLLECTION_ENTITY_TYPE,
  TEMPLATE_ENTITY_TYPE,
  TEMPLATE_FOLDER_ENTITY_TYPE,
} from '@openheaders/core/sync';
import type { Template } from '@openheaders/core/types';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import type { RowOffers } from '../../../../offers/row-offers';
import { renderTwoToneIcon } from '../../../shared/TwoToneIconPicker';
import type { SidebarExportEntity } from '../../../workspace-export/build-export-scope';
import { exportNodeFields } from '../../export-fields';
import { iconEl } from '../../icons';
import { containerActionMenuItems, templateContainerAddMenuItems } from '../../menus';
import { offeredRowWrites } from '../../offered-row';
import type { TreeNode } from '../../types';
import { placeOf } from '../row-place';
import type { TemplateCollectionFacts, TemplateFolderFacts, TemplatesRow } from './template-rows';

const QUIET = 'var(--ant-color-text-tertiary, #999)';

/** What a row does when it is pressed. A row reaches the newest of each; none of them builds a list again. */
export interface TemplateTreeActions {
  setExpandedKeys: React.Dispatch<React.SetStateAction<Set<string>>>;
  toggleExpand: (key: string) => void;
  setRenamingId: (id: string | null) => void;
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

export interface TemplatesFaceContext {
  /** What the person may do to a row of this tree — a row carries only the controls offered. */
  readonly offers: RowOffers['templates'];
  readonly t: Translate;
  /** The actions behind the door: each calls the function handed last. */
  readonly act: TemplateTreeActions;
}

const NO_WRITES: Pick<TreeNode, 'canRename' | 'canDelete' | 'canAddChild'> = {
  canRename: false,
  canDelete: false,
  canAddChild: false,
};

function containerFace(
  row: TemplatesRow,
  facts: TemplateCollectionFacts | TemplateFolderFacts,
  ctx: TemplatesFaceContext,
): TreeNode {
  const { act, t } = ctx;
  const name = row.label;
  const isDefault = facts.type === 'collection' && facts.isDefault;
  const held = facts.type === 'collection' ? ctx.offers.collection : ctx.offers.folder;
  const offers = { addFolder: held.addFolder, rename: held.rename && !isDefault, remove: held.remove && !isDefault };
  const entity: SidebarExportEntity = { kind: facts.type, uid: facts.uid, name };
  const onAddFolder = offers.addFolder
    ? () => {
        void act.createTemplateFolder(t('workbench.sidebar.defaults.newFolder'), facts.path).then((folder) => {
          if (folder) {
            act.setExpandedKeys((prev) => {
              const next = new Set(prev);
              next.add(row.id);
              return next;
            });
            act.onOpenTemplateFolderOverview?.(folder.uid, folder.name, true);
          }
        });
      }
    : undefined;
  const onDelete = () =>
    act.confirmDelete(name, () => {
      void (facts.type === 'collection'
        ? act.deleteTemplateCollection(facts.uid)
        : act.deleteTemplateFolder(facts.uid));
    });

  return {
    ...placeOf(row),
    icon: iconEl(facts.type === 'collection' ? FolderOpenOutlined : FolderOutlined, QUIET),
    canAddChild: true,
    ...(isDefault ? {} : exportNodeFields(entity, act.onExportEntity)),
    onOpen: () => {
      act.toggleExpand(row.id);
      if (facts.type === 'collection') act.onOpenTemplateCollectionOverview?.(facts.uid, name);
      else act.onOpenTemplateFolderOverview?.(facts.uid, name);
    },
    ...offeredRowWrites(offers, {
      onRename: async (next: string) => {
        void (facts.type === 'collection'
          ? act.renameTemplateCollection(facts.uid, next)
          : act.renameTemplateFolder(facts.uid, next));
      },
      onDelete,
    }),
    addMenuItems: templateContainerAddMenuItems(onAddFolder, t),
    actionMenuItems: isDefault
      ? undefined
      : containerActionMenuItems(
          {
            ...(offers.rename ? { onRename: () => act.setRenamingId(row.id) } : {}),
            ...(offers.remove ? { onDelete } : {}),
            kind: facts.type,
            ...(act.onExportEntity ? { onExport: () => act.onExportEntity?.(entity) } : {}),
            ...(facts.type === 'collection' && act.onOpenCollectionVariables
              ? { onOpenVariables: () => act.onOpenCollectionVariables?.(facts.uid, name) }
              : {}),
          },
          t,
        ),
    ...(isDefault
      ? {}
      : {
          awareness: {
            entityType: facts.type === 'collection' ? TEMPLATE_COLLECTION_ENTITY_TYPE : TEMPLATE_FOLDER_ENTITY_TYPE,
            entityId: facts.uid,
          },
        }),
  };
}

export function templatesFace(row: TemplatesRow, ctx: TemplatesFaceContext): TreeNode {
  const { act, t } = ctx;
  const facts = row.of;
  const name = row.label;

  switch (facts.type) {
    case 'system-container':
      return {
        ...placeOf(row),
        icon: iconEl(row.kind === 'group' ? FolderOpenOutlined : FolderOutlined, QUIET),
        ...NO_WRITES,
        onOpen: () => act.toggleExpand(row.id),
      };
    case 'system-template':
      return {
        ...placeOf(row),
        icon: renderTwoToneIcon(facts.icon, { fontSize: 12 }),
        ...NO_WRITES,
        onOpen: () => act.onCreateRule(facts.ruleType, undefined, facts.key),
      };
    case 'collection':
    case 'folder':
      return containerFace(row, facts, ctx);
    case 'template':
      return {
        ...placeOf(row),
        icon: renderTwoToneIcon(facts.icon, { fontSize: 12 }) || iconEl(FileTextOutlined, QUIET),
        canAddChild: false,
        onOpen: () => act.onSelectTemplate?.(facts.uid),
        ...offeredRowWrites(ctx.offers.template, {
          onRename: async (next: string) => {
            void act.updateTemplate(facts.uid, { name: next });
          },
          onDelete: () =>
            act.confirmDelete(name, () => {
              void act.deleteTemplate(facts.uid);
            }),
        }),
        ...exportNodeFields({ kind: 'template', uid: facts.uid, name }, act.onExportEntity),
        awareness: { entityType: TEMPLATE_ENTITY_TYPE, entityId: facts.uid },
      };
    case 'empty':
      return {
        ...placeOf(row),
        icon: null,
        ...NO_WRITES,
        placeholderTitle: t(
          facts.container === 'collection'
            ? 'workbench.sidebar.placeholder.templatesEmptyTitle'
            : 'workbench.sidebar.placeholder.folderEmptyTitle',
        ),
        placeholderMessage: t(
          facts.container === 'collection'
            ? 'workbench.sidebar.placeholder.templatesEmptyMessage'
            : 'workbench.sidebar.placeholder.templateFolderEmptyMessage',
        ),
      };
  }
}
