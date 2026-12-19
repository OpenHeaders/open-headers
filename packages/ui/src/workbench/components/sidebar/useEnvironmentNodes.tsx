import {
  CheckCircleFilled,
  CheckCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  StarFilled,
  StarOutlined,
} from '@ant-design/icons';
import { ENVIRONMENT_ENTITY_TYPE } from '@openheaders/core/sync';
import { createElement, useMemo } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useSteadyActions } from '@openheaders/ui/shared/steady-inputs';
import type { RowOffers } from '../../offers/row-offers';
import { scopeBadge } from '../shared/scope-colors';
import { exportNodeFields } from './export-fields';
import { NO_ROWS } from './no-rows';
import { offeredRowWrites } from './offered-row';
import type { TreeNode } from './types';
import type { SidebarExportEntity } from '../workspace-export/build-export-scope';

/** What the list's rows are built from — see `RulesTreeData`. */
export interface EnvironmentListData {
  /** What the person may do to an environment's row. Set active and Set
   *  default write the device's own storage and stay for everyone. */
  offers: RowOffers['environments'];
  /** Whether the Environments section is open: a folded section has no rows. */
  sectionOpen: boolean;
  environments: readonly { uid: string; name: string }[];
  activeEnvironmentId: string | null;
  defaultEnvironmentId: string | null;
  filterText: string;
}

/** What a row does when it is pressed — see `RulesTreeActions`. */
export interface EnvironmentListActions {
  setRenamingId: (id: string | null) => void;
  confirmDelete: (name: string, onConfirm: () => void) => void;
  renameEnvironment: (uid: string, name: string) => Promise<unknown> | unknown;
  deleteEnvironment: (uid: string) => Promise<unknown> | unknown;
  /** User-driven env pick — must go through the env-switcher service
   *  (`useEnvSwitcher().pickActiveEnvironment`) so the active-env
   *  policy is applied (manual pick recorded, collection-mode side
   *  effects). The raw `setActiveEnvironment` from `useEnvironments`
   *  would be silently reverted by the auto-switch effect. */
  pickActiveEnvironment: (uid: string | null) => void;
  setDefaultEnvironment: (uid: string | null) => Promise<unknown> | unknown;
  onSelectEnvironment?: (uid: string, name: string, autoRename?: boolean) => void;
  onExportEntity?: (entity: SidebarExportEntity) => void;
}

export function useEnvironmentNodes(data: EnvironmentListData, actions: EnvironmentListActions): TreeNode[] {
  const t = useT();
  const act = useSteadyActions(actions);
  const lowerFilter = data.filterText.toLowerCase();
  return useMemo((): TreeNode[] => {
    if (!data.sectionOpen) return NO_ROWS;
    const items: TreeNode[] = [];

    for (const env of data.environments) {
      if (lowerFilter && !env.name.toLowerCase().includes(lowerFilter)) continue;
      const id = `env-${env.uid}`;
      const isActive = env.uid === data.activeEnvironmentId;
      const isDefault = env.uid === data.defaultEnvironmentId;
      items.push({
        id,
        kind: 'leaf',
        label: env.name,
        depth: 0,
        expandable: false,
        icon: scopeBadge('environment'),
        badge: undefined,
        canAddChild: false,
        ...exportNodeFields({ kind: 'environment', uid: env.uid, name: env.name }, act.onExportEntity),
        onOpen: () => act.onSelectEnvironment?.(env.uid, env.name),
        ...offeredRowWrites(data.offers, {
          onRename: async (name: string) => {
            void act.renameEnvironment(env.uid, name);
          },
          onDelete: () =>
            act.confirmDelete(env.name, () => {
              void act.deleteEnvironment(env.uid);
            }),
        }),
        hoverActions: [
          {
            icon: createElement(isActive ? CheckCircleFilled : CheckCircleOutlined, {
              style: {
                fontSize: 12,
                color: isActive ? 'var(--ant-color-primary-hover, #4096ff)' : 'var(--ant-color-text-tertiary, #999)',
              },
            }),
            tooltip: isActive ? t('workbench.sidebar.env.setInactive') : t('workbench.sidebar.env.setActive'),
            alwaysVisible: isActive,
            onClick: () => act.pickActiveEnvironment(isActive ? null : env.uid),
          },
          {
            icon: createElement(isDefault ? StarFilled : StarOutlined, {
              style: {
                fontSize: 12,
                color: isDefault ? 'var(--ant-color-warning, #faad14)' : 'var(--ant-color-text-tertiary, #999)',
              },
            }),
            tooltip: isDefault ? t('workbench.sidebar.env.unsetDefault') : t('workbench.sidebar.env.setDefault'),
            alwaysVisible: isDefault,
            onClick: () => void act.setDefaultEnvironment(isDefault ? null : env.uid),
          },
        ],
        addMenuItems: [
          {
            key: 'rename',
            icon: createElement(EditOutlined),
            label: t('workbench.sidebar.menu.rename'),
            onClick: () => act.setRenamingId(id),
          },
          {
            key: 'delete',
            icon: createElement(DeleteOutlined),
            label: t('workbench.sidebar.menu.delete'),
            danger: true,
            onClick: () =>
              act.confirmDelete(env.name, () => {
                void act.deleteEnvironment(env.uid);
              }),
          },
        ],
        awareness: { entityType: ENVIRONMENT_ENTITY_TYPE, entityId: env.uid },
      });
    }
    return items;
  }, [
    data.sectionOpen,
    data.offers,
    data.environments,
    data.activeEnvironmentId,
    data.defaultEnvironmentId,
    lowerFilter,
    act,
    t,
  ]);
}
