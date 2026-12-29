/**
 * GitDiffToolbar — the diff viewer's row of tools, in the reference's
 * order: Previous and Next Difference, Jump to Source, how many files
 * the diff is over, Collapse Unchanged Fragments; then, at the right,
 * the count of differences, the viewer switch (side by side | unified)
 * and the gear with every other choice. Built from the git panes' own
 * pieces. Presentational: the options and the handlers come in.
 */

import { ArrowDownOutlined, ArrowUpOutlined, EditOutlined, SettingOutlined } from '@ant-design/icons';
import { Dropdown, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { CollapseAllIcon, SideBySideIcon, UnifiedViewIcon } from '@openheaders/ui/shared/icons';
import { GIT_TEXT_SIZE } from '../git-type-scale';
import ToolbarIconButton from '../toolbar/ToolbarIconButton';
import ToolbarSeparator from '../toolbar/ToolbarSeparator';
import { useOptionMenu } from '../use-option-menu';
import {
  type GitDiffOptions,
  gitDiffSettingsMenuItems,
  pickGitDiffSetting,
  SEPARATE_WINDOW_KEY,
} from './git-diff-settings-menu';

/** The keys that step through the differences, as the tooltips name them. */
export const NEXT_DIFFERENCE_KEY = 'F7';
export const PREVIOUS_DIFFERENCE_KEY = 'Shift+F7';

/** Where the diff is, and the press that moves it to its other place. */
export interface GitDiffWindowChoice {
  /** True in the separate window, false in an editor tab. */
  separate: boolean;
  onToggle: () => void;
}

export interface GitDiffToolbarProps {
  options: GitDiffOptions;
  onChange: (next: GitDiffOptions) => void;
  differences: number;
  fileCount: number;
  onStep: (by: 1 | -1) => void;
  /** Absent where the file has no source to jump to: the pencil is greyed. */
  onJumpToSource?: () => void;
  /** Absent where the diff has no other place to go: the gear's row is greyed. */
  windowChoice?: GitDiffWindowChoice;
}

const GitDiffToolbar: React.FC<GitDiffToolbarProps> = ({
  options,
  onChange,
  differences,
  fileCount,
  onStep,
  onJumpToSource,
  windowChoice,
}) => {
  const t = useT();
  const { token } = theme.useToken();
  const settings = useOptionMenu();
  const sideBySide = options.viewer === 'side-by-side';
  const canStep = sideBySide && differences > 0;
  const quiet: React.CSSProperties = { fontSize: GIT_TEXT_SIZE, whiteSpace: 'nowrap' };

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 2,
        padding: '4px 8px',
        borderBottom: `1px solid ${token.colorBorderSecondary}`,
        background: token.colorFillQuaternary,
      }}
      data-testid="git-diff-toolbar"
    >
      <ToolbarIconButton
        icon={<ArrowUpOutlined />}
        title={`${t('workbench.gitDiff.previous')} (${PREVIOUS_DIFFERENCE_KEY})`}
        disabled={!canStep}
        onClick={() => onStep(-1)}
        testid="git-diff-previous"
      />
      <ToolbarIconButton
        icon={<ArrowDownOutlined />}
        title={`${t('workbench.gitDiff.next')} (${NEXT_DIFFERENCE_KEY})`}
        disabled={!canStep}
        onClick={() => onStep(1)}
        testid="git-diff-next"
      />
      <ToolbarSeparator />
      <ToolbarIconButton
        icon={<EditOutlined />}
        title={t('workbench.gitLog.fileMenu.jumpToSource')}
        disabled={onJumpToSource === undefined}
        onClick={onJumpToSource}
        testid="git-diff-jump-to-source"
      />
      <ToolbarSeparator />
      <span style={{ ...quiet, color: token.colorTextTertiary }} data-testid="git-diff-files">
        {t('workbench.gitDiff.files', { count: fileCount })}
      </span>
      <ToolbarSeparator />
      <ToolbarIconButton
        icon={<CollapseAllIcon />}
        title={t('workbench.gitDiff.collapse')}
        active={options.collapsed}
        onClick={() => onChange({ ...options, collapsed: !options.collapsed })}
        testid="git-diff-collapse"
      />
      <span style={{ flex: 1 }} />
      <span style={{ ...quiet, color: token.colorTextSecondary, marginRight: 10 }} data-testid="git-diff-count">
        {differences === 0 ? t('workbench.gitDiff.count.none') : t('workbench.gitDiff.count', { count: differences })}
      </span>
      <span
        role="group"
        aria-label={t('workbench.gitDiff.viewer.heading')}
        style={{ display: 'inline-flex', flex: '0 0 auto' }}
        data-testid="git-diff-viewer-switch"
        data-viewer={options.viewer}
      >
        <ToolbarIconButton
          icon={<SideBySideIcon />}
          title={t('workbench.gitDiff.viewer.sideBySide')}
          active={sideBySide}
          onClick={() => onChange({ ...options, viewer: 'side-by-side' })}
          testid="git-diff-viewer-side-by-side"
        />
        <ToolbarIconButton
          icon={<UnifiedViewIcon />}
          title={t('workbench.gitDiff.viewer.unified')}
          active={!sideBySide}
          onClick={() => onChange({ ...options, viewer: 'unified' })}
          testid="git-diff-viewer-unified"
        />
      </span>
      <ToolbarSeparator />
      <Dropdown
        trigger={['click']}
        placement="bottomRight"
        open={settings.open}
        onOpenChange={settings.onOpenChange}
        menu={{
          selectable: false,
          items: gitDiffSettingsMenuItems(t, options, windowChoice?.separate),
          onClick: ({ key }) => {
            if (key === SEPARATE_WINDOW_KEY) {
              windowChoice?.onToggle();
              return;
            }
            const next = pickGitDiffSetting(key, options);
            if (next !== null) onChange(next);
          },
        }}
      >
        <span style={{ display: 'inline-flex' }}>
          <ToolbarIconButton
            icon={<SettingOutlined />}
            title={t('workbench.gitDiff.settings')}
            popoverOpen={settings.open}
            menu
            testid="git-diff-settings"
          />
        </span>
      </Dropdown>
    </div>
  );
};

export default GitDiffToolbar;
