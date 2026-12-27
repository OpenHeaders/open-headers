/**
 * useRulesFileTree — the Specs section's first row: the workspace's
 * rules file, there whether the workspace has one or not. The row opens
 * its tab, which offers to start one. Delete is carried only while there
 * is a file to remove, for who may remove it; the row stays after it.
 * Under a filter the row is kept by its name, like any other.
 *
 * The row leads with the rules' mark and ends with one dot while its tab
 * holds a started file that is not made yet, or unsaved work.
 *
 * A list of one row or none, and the face that draws it.
 */

import { DeleteOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useUiTheme } from '@openheaders/ui/context/ui-theme';
import { useSteadyActions } from '@openheaders/ui/shared/steady-inputs';
import { createElement, useMemo } from 'react';
import type { RowOffers } from '../../../../offers/row-offers';
import { rulesFileMark } from '../../../specs/rules-file/rules-file-mark';
import { useRulesFileStarted } from '../../../specs/rules-file/rules-file-started';
import { composeBadge } from '../../icons';
import { NO_ROWS } from '../../no-rows';
import { useKeptRows } from '../../rows/keep-rows';
import type { FaceOf, SidebarTree } from '../../rows/tree-row';
import { placeOf } from '../row-place';
import { isRulesFileRow, type RulesFileRow, rulesFileRows } from './rules-file-rows';

/** What the row is read from — see `RulesTreeData`. */
export interface RulesFileRowData {
  offers: RowOffers['specs']['rulesFile'];
  /** Whether the Specs section is open: a folded section has no rows. */
  sectionOpen: boolean;
  /** Whether a workspace is shown: with none there is no rules file to open. */
  workspaceShown: boolean;
  /** Whether the shown workspace has a rules file; false until the page knows. */
  fileExists: boolean;
  /** The shown workspace: its rules tab says whether a started file is not made yet. */
  workspaceId: string | null;
  /** Whether the rules file's tab holds unsaved work. */
  dirty: boolean;
  filterText: string;
}

/** What the row does when it is pressed — see `RulesTreeActions`. */
export interface RulesFileRowActions {
  confirmDelete: (name: string, onConfirm: () => void) => void;
  removeRulesFile: () => void;
  onOpenRulesFile?: () => void;
}

const NO_RULES_FILE_ROW: readonly RulesFileRow[] = NO_ROWS;

/** The grey of a thing not made yet — a create tab's own dot. */
const NOT_MADE_YET_TONE = '#999';

export function useRulesFileTree(data: RulesFileRowData, actions: RulesFileRowActions): SidebarTree {
  const t = useT();
  const { dirtyTone } = useUiTheme();
  const act = useSteadyActions(actions);
  const lowerFilter = data.filterText.toLowerCase();
  const shown = data.sectionOpen && data.workspaceShown;
  const started = useRulesFileStarted(data.workspaceId);
  // One dot: the unsaved tone over a tab that holds work, grey over a started file that is not made yet.
  const dot = data.dirty ? dirtyTone : started ? NOT_MADE_YET_TONE : null;

  const walked = useMemo(
    () =>
      shown
        ? rulesFileRows(t('workbench.sidebar.singleton.rulesFile'), data.fileExists, lowerFilter)
        : NO_RULES_FILE_ROW,
    [shown, data.fileExists, lowerFilter, t],
  );
  const rows = useKeptRows(walked);

  const mayRemoveFile = data.offers.remove;
  const faceOf = useMemo(
    (): FaceOf => (row) => {
      if (!isRulesFileRow(row)) return null;
      const mayRemove = mayRemoveFile && row.of.fileExists;
      const remove = () => act.confirmDelete(row.label, () => act.removeRulesFile());
      return {
        ...placeOf(row),
        // In the specs' own mark column, so its name lines up with theirs.
        icon: rulesFileMark(true),
        badge: composeBadge(null, dot, undefined, t),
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
                  icon: createElement(DeleteOutlined),
                  label: t('workbench.sidebar.menu.delete'),
                  danger: true,
                  onClick: remove,
                },
              ],
            }
          : {}),
      };
    },
    [mayRemoveFile, act, t, dot],
  );

  return useMemo(() => ({ rows, faceOf }), [rows, faceOf]);
}
