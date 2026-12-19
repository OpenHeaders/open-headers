import { DeleteOutlined } from '@ant-design/icons';
import { useMemo } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useSteadyActions } from '@openheaders/ui/shared/steady-inputs';
import type { RowOffers } from '../../offers/row-offers';
import { RulesFileIcon } from '../specs/rules-file/rules-file-icon';
import { iconEl, specMarkSlot } from './icons';
import type { TreeNode } from './types';

/** The row's id is its tab's, so the row is the selected one while its tab is in front. */
const RULES_FILE_ROW_ID = 'rules-file';

/** What the row is built from — see `RulesTreeData`. */
export interface RulesFileRowData {
  offers: RowOffers['specs']['rulesFile'];
  /** Whether the Specs section is open: a folded section has no rows. */
  sectionOpen: boolean;
  /** Whether a workspace is shown: with none there is no rules file to open. */
  workspaceShown: boolean;
  /** Whether the shown workspace has a rules file; false until the page knows. */
  fileExists: boolean;
  filterText: string;
}

/** What the row does when it is pressed — see `RulesTreeActions`. */
export interface RulesFileRowActions {
  confirmDelete: (name: string, onConfirm: () => void) => void;
  removeRulesFile: () => void;
  onOpenRulesFile?: () => void;
}

/**
 * The Specs section's first row — the workspace's rules file, there
 * whether the workspace has one or not: the row opens its tab, which
 * offers to start one. Delete is carried only while there is a file to
 * remove, for who may remove it; the row stays after it. Under a filter
 * the row is kept by its name, like any other.
 */
export function useRulesFileNode(data: RulesFileRowData, actions: RulesFileRowActions): TreeNode | null {
  const t = useT();
  const act = useSteadyActions(actions);
  const lowerFilter = data.filterText.toLowerCase();
  return useMemo((): TreeNode | null => {
    if (!data.sectionOpen || !data.workspaceShown) return null;
    const label = t('workbench.sidebar.singleton.rulesFile');
    if (lowerFilter && !label.toLowerCase().includes(lowerFilter)) return null;
    const mayRemove = data.offers.remove && data.fileExists;
    const remove = () => act.confirmDelete(label, () => act.removeRulesFile());
    return {
      id: RULES_FILE_ROW_ID,
      kind: 'leaf',
      label,
      depth: 0,
      expandable: false,
      // In the specs' own mark column, so its name lines up with theirs.
      icon: specMarkSlot(iconEl(RulesFileIcon, 'var(--ant-color-text-tertiary, #999)')),
      canRename: false,
      canDelete: mayRemove,
      canAddChild: false,
      onOpen: () => act.onOpenRulesFile?.(),
      // A menu of its own: the shared one lists Duplicate, which the row has not.
      ...(mayRemove
        ? {
            onDelete: remove,
            actionMenuItems: [
              {
                key: 'delete',
                icon: <DeleteOutlined />,
                label: t('workbench.sidebar.menu.delete'),
                danger: true,
                onClick: remove,
              },
            ],
          }
        : {}),
    };
  }, [data.sectionOpen, data.workspaceShown, data.offers, data.fileExists, lowerFilter, act, t]);
}
