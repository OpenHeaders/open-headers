/**
 * useEnvironmentTree — the Environments list every view shows, and the
 * face of a row of it: the scope badge, the two marks that say which
 * environment is active and which is the default — each a press that
 * sets or unsets it — and the row's rename and delete where offered.
 */

import {
  CheckCircleFilled,
  CheckCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  StarFilled,
  StarOutlined,
} from '@ant-design/icons';
import { ENVIRONMENT_ENTITY_TYPE } from '@openheaders/core/sync';
import { type Translate, useT } from '@openheaders/ui/context/LocaleContext';
import { useSteadyActions } from '@openheaders/ui/shared/steady-inputs';
import { createElement, useMemo } from 'react';
import type { RowOffers } from '../../../../offers/row-offers';
import { scopeBadge } from '../../../shared/scope-colors';
import type { SidebarExportEntity } from '../../../workspace-export/build-export-scope';
import { exportNodeFields } from '../../export-fields';
import { NO_ROWS } from '../../no-rows';
import { offeredRowWrites } from '../../offered-row';
import { useKeptRows } from '../../rows/keep-rows';
import type { FaceOf, SidebarTree } from '../../rows/tree-row';
import type { TreeNode } from '../../types';
import { placeOf } from '../row-place';
import { type EnvironmentsRow, environmentRows, isEnvironmentsRow } from './environment-rows';

/** What the list is read from — see `RulesTreeData`. */
export interface EnvironmentListData {
  /** What the person may do to an environment's row. Set active and Set default write the device's own storage and stay for everyone. */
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
  /**
   * A person's pick of the active environment — through the env-switcher
   * service, so the active-environment policy is applied (the manual
   * pick recorded, the collection-mode side effects). The raw setter
   * would be reverted by the auto-switch.
   */
  pickActiveEnvironment: (uid: string | null) => void;
  setDefaultEnvironment: (uid: string | null) => Promise<unknown> | unknown;
  onSelectEnvironment?: (uid: string, name: string, autoRename?: boolean) => void;
  onExportEntity?: (entity: SidebarExportEntity) => void;
}

interface EnvironmentsFaceContext {
  offers: RowOffers['environments'];
  t: Translate;
  act: EnvironmentListActions;
}

const QUIET = 'var(--ant-color-text-tertiary, #999)';

function environmentsFace(row: EnvironmentsRow, { offers, t, act }: EnvironmentsFaceContext): TreeNode {
  const { uid, active, isDefault } = row.of;
  const name = row.label;
  const remove = () =>
    act.confirmDelete(name, () => {
      void act.deleteEnvironment(uid);
    });
  return {
    ...placeOf(row),
    icon: scopeBadge('environment'),
    badge: undefined,
    canAddChild: false,
    ...exportNodeFields({ kind: 'environment', uid, name }, act.onExportEntity),
    onOpen: () => act.onSelectEnvironment?.(uid, name),
    ...offeredRowWrites(offers, {
      onRename: async (next: string) => {
        void act.renameEnvironment(uid, next);
      },
      onDelete: remove,
    }),
    hoverActions: [
      {
        icon: createElement(active ? CheckCircleFilled : CheckCircleOutlined, {
          style: { fontSize: 12, color: active ? 'var(--ant-color-primary-hover, #4096ff)' : QUIET },
        }),
        tooltip: active ? t('workbench.sidebar.env.setInactive') : t('workbench.sidebar.env.setActive'),
        alwaysVisible: active,
        onClick: () => act.pickActiveEnvironment(active ? null : uid),
      },
      {
        icon: createElement(isDefault ? StarFilled : StarOutlined, {
          style: { fontSize: 12, color: isDefault ? 'var(--ant-color-warning, #faad14)' : QUIET },
        }),
        tooltip: isDefault ? t('workbench.sidebar.env.unsetDefault') : t('workbench.sidebar.env.setDefault'),
        alwaysVisible: isDefault,
        onClick: () => void act.setDefaultEnvironment(isDefault ? null : uid),
      },
    ],
    addMenuItems: [
      {
        key: 'rename',
        icon: createElement(EditOutlined),
        label: t('workbench.sidebar.menu.rename'),
        onClick: () => act.setRenamingId(row.id),
      },
      {
        key: 'delete',
        icon: createElement(DeleteOutlined),
        label: t('workbench.sidebar.menu.delete'),
        danger: true,
        onClick: remove,
      },
    ],
    awareness: { entityType: ENVIRONMENT_ENTITY_TYPE, entityId: uid },
  };
}

const NO_ENVIRONMENT_ROWS: readonly EnvironmentsRow[] = NO_ROWS;

export function useEnvironmentTree(data: EnvironmentListData, actions: EnvironmentListActions): SidebarTree {
  const t = useT();
  const act = useSteadyActions(actions);
  const lowerFilter = data.filterText.toLowerCase();
  const { sectionOpen, environments, activeEnvironmentId, defaultEnvironmentId } = data;

  const walked = useMemo(
    () =>
      sectionOpen
        ? environmentRows({ environments, activeEnvironmentId, defaultEnvironmentId, lowerFilter })
        : NO_ENVIRONMENT_ROWS,
    [sectionOpen, environments, activeEnvironmentId, defaultEnvironmentId, lowerFilter],
  );
  const rows = useKeptRows(walked);

  const faceOf = useMemo((): FaceOf => {
    const ctx = { offers: data.offers, t, act };
    return (row) => (isEnvironmentsRow(row) ? environmentsFace(row, ctx) : null);
  }, [data.offers, t, act]);

  return useMemo(() => ({ rows, faceOf }), [rows, faceOf]);
}
