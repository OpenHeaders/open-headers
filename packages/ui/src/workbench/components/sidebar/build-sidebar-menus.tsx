/**
 * build-sidebar-menus — pure Ant Design menu-item factories for the
 * sidebar's `+` dropdowns. Both the header-actions toolbar and the
 * per-section header buttons render the same two menus, so they're
 * built once here rather than re-inlined at every Dropdown site.
 *
 *   - buildCreateMenuItems       → HTTP Rules "New rule" menu
 *   - buildRequestImportMenuItems → API Requests "Add request" menu
 */

import { FolderAddOutlined, FolderOpenOutlined, ImportOutlined, PlusOutlined } from '@ant-design/icons';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import { type RequestKind, buildRequestKindMenuItems } from '../../request-kind-menu';
import { buildRuleTypeMenuItems } from '../../rule-type-menu';

interface BuildCreateMenuItemsOptions {
  onCreateRule: (type: string, context?: { collectionId: string; folderPath?: string }, templateKey?: string) => void;
  createNewCollection: () => Promise<void>;
}

export function buildCreateMenuItems({ onCreateRule, createNewCollection }: BuildCreateMenuItemsOptions, t: Translate) {
  return [
    {
      key: 'collection',
      icon: <FolderOpenOutlined />,
      label: t('workbench.sidebar.menu.newCollection'),
      onClick: () => void createNewCollection(),
    },
    { type: 'divider' as const, key: 'div-collection' },
    ...buildRuleTypeMenuItems(onCreateRule, t),
  ];
}

interface BuildRequestImportMenuItemsOptions {
  createNewRequestCollection: () => Promise<void>;
  onCreateRequest?: (context?: { collectionId?: string; folderPath?: string }) => void;
  /** Destination-less create per protocol. When wired, "New Request"
   *  expands into the four kinds instead of minting HTTP outright. */
  onCreateRequestOfKind?: (kind: RequestKind) => void;
  /** Adds the sample request collection. */
  onAddSampleCollection?: () => Promise<void>;
  /** Opens the import hub — curl/URL/HAR/Postman/workspace are
   *  auto-detected there, so the menu carries a single entry. */
  onImport?: (context?: { collectionId?: string }) => void;
}

export function buildRequestImportMenuItems(
  {
    createNewRequestCollection,
    onCreateRequest,
    onCreateRequestOfKind,
    onAddSampleCollection,
    onImport,
  }: BuildRequestImportMenuItemsOptions,
  t: Translate,
) {
  return [
    {
      key: 'collection',
      icon: <FolderOpenOutlined />,
      label: t('workbench.sidebar.menu.newCollection'),
      onClick: () => void createNewRequestCollection(),
    },
    ...(onCreateRequestOfKind || onCreateRequest
      ? [
          onCreateRequestOfKind
            ? {
                key: 'new-request',
                icon: <PlusOutlined />,
                label: t('workbench.sidebar.menu.newRequest'),
                children: buildRequestKindMenuItems(onCreateRequestOfKind, t),
              }
            : {
                key: 'new-request',
                icon: <PlusOutlined />,
                label: t('workbench.sidebar.menu.newRequest'),
                onClick: () => onCreateRequest?.(),
              },
        ]
      : []),
    ...(onAddSampleCollection
      ? [
          {
            key: 'sample-collection',
            icon: <FolderAddOutlined />,
            label: t('shared.sampleCollection.menu'),
            onClick: () => void onAddSampleCollection(),
          },
        ]
      : []),
    ...(onImport
      ? [
          { type: 'divider' as const, key: 'div-import' },
          {
            key: 'import',
            icon: <ImportOutlined />,
            label: t('workbench.sidebar.menu.import'),
            onClick: () => onImport(),
          },
        ]
      : []),
  ];
}
