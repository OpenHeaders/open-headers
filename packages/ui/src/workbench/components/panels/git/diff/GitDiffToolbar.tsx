/**
 * GitDiffToolbar — the diff viewer's row of tools, in the reference's
 * order: Previous and Next Difference, Jump to Source, where the file
 * stands among the files it was shown with and the step to the one
 * before and the one after, Collapse Unchanged Fragments; then, at the right,
 * the count of differences, the viewer switch (side by side | unified)
 * and the gear with every other choice. Over a pair with no text to
 * compare it keeps the files, Jump to Source and the gear, and says so
 * in the count's place. Built from the git panes' own pieces. Presentational: the options and the handlers come in.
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
import GitDiffFileStepper from './GitDiffFileStepper';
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

/** Where the diff's file stands among the files it was shown with, and the step to the one beside it. */
export interface GitDiffFileStep {
  /** 0-based. */
  at: number;
  count: number;
  /** Absent at the list's first file. */
  onPrevious?: () => void;
  /** Absent at the list's last file. */
  onNext?: () => void;
}

export interface GitDiffToolbarProps {
  options: GitDiffOptions;
  onChange: (next: GitDiffOptions) => void;
  differences: number;
  /** How many of the differences the next commit takes; absent where the pair is not one a commit takes in part. */
  included?: number;
  /**
   * What the count's place says of a pair with no text to compare. With it the tools of a text — the step through
   * the differences, Collapse, the viewer switch — are not offered.
   */
  says?: string;
  /** Absent where the diff's file is in no list: the diff is over one file. */
  files?: GitDiffFileStep;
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
  included,
  says,
  files,
  onStep,
  onJumpToSource,
  windowChoice,
}) => {
  const t = useT();
  const { token } = theme.useToken();
  const settings = useOptionMenu();
  const sideBySide = options.viewer === 'side-by-side';
  const text = says === undefined;
  const canStep = text && sideBySide && differences > 0;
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
      <GitDiffFileStepper files={files} />
      {text && (
        <>
          <ToolbarSeparator />
          <ToolbarIconButton
            icon={<CollapseAllIcon />}
            title={t('workbench.gitDiff.collapse')}
            active={options.collapsed}
            onClick={() => onChange({ ...options, collapsed: !options.collapsed })}
            testid="git-diff-collapse"
          />
        </>
      )}
      <span style={{ flex: 1 }} />
      <span style={{ ...quiet, color: token.colorTextSecondary, marginRight: 10 }} data-testid="git-diff-count">
        {says !== undefined
          ? says
          : differences === 0
            ? t('workbench.gitDiff.count.none')
            : included === undefined || included >= differences
              ? t('workbench.gitDiff.count', { count: differences })
              : t('workbench.gitDiff.count.included', {
                  differences: t('workbench.gitDiff.count', { count: differences }),
                  included,
                })}
      </span>
      {text && (
        <>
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
        </>
      )}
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
