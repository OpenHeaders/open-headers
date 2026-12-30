/**
 * GitDiffViewer — one file's old and new text as the git surfaces show
 * it: the toolbar, a title over each side, a line that says why a pair
 * shows no difference, and the panes. Side by side is the two-pane
 * viewer with bands; unified is the single-pane view the workbench had
 * before, under the same toolbar. F7 and Shift+F7 step through the
 * differences while the viewer holds the focus. Where the pair is one a
 * commit takes in part, each change has a tick, the new side's title has
 * the tick of the whole file, and the count says how many are taken.
 */

import { useUiTheme } from '@openheaders/ui/context';
import { useT } from '@openheaders/ui/context/LocaleContext';
import {
  BAND_EDGE_WIDTH,
  type BandAppearance,
  BandDiffPanes,
  type BandDiffPanesHandle,
  type BandTicks,
  bandGutterWidths,
  changeKey,
  type Sameness,
  useBandDiffModel,
} from '@openheaders/ui/shared/band-diff';
import { LockIcon } from '@openheaders/ui/shared/icons';
import {
  DEFAULT_DIFF_VIEWER_OPTIONS,
  type DiffViewerOptions,
  RichDiffEditor,
} from '@openheaders/ui/workbench/components/diff-viewer';
import { Checkbox, theme } from 'antd';
import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GIT_TEXT_SIZE } from '../git-type-scale';
import GitDiffToolbar, { type GitDiffFileStep, type GitDiffWindowChoice } from './GitDiffToolbar';
import { DEFAULT_GIT_DIFF_OPTIONS, type GitDiffOptions } from './git-diff-settings-menu';
import type { GitDiffInclusion } from './use-git-diff-inclusion';

/** What each side of the pair is: a commit's short id, HEAD, the working tree. */
export interface GitDiffSides {
  old: string;
  new: string;
}

export interface GitDiffViewerProps {
  path: string;
  oldText: string;
  newText: string;
  language: string;
  sides?: GitDiffSides;
  files?: GitDiffFileStep;
  /** What the next commit takes of the pair; absent where the pair is not one a commit takes in part. */
  inclusion?: GitDiffInclusion;
  onJumpToSource?: () => void;
  windowChoice?: GitDiffWindowChoice;
}

const NOTICE = {
  identical: 'workbench.gitDiff.notice.identical',
  'line-separators': 'workbench.gitDiff.notice.lineSeparators',
  ignored: 'workbench.gitDiff.notice.ignored',
} as const satisfies Record<Exclude<Sameness, 'different'>, string>;

const keepOptions = (): void => {};

const GitDiffViewer: React.FC<GitDiffViewerProps> = ({
  path,
  oldText,
  newText,
  language,
  sides,
  files,
  inclusion,
  onJumpToSource,
  windowChoice,
}) => {
  const t = useT();
  const { token } = theme.useToken();
  const { isDarkMode, monacoTheme } = useUiTheme();
  const [options, setOptions] = useState<GitDiffOptions>(DEFAULT_GIT_DIFF_OPTIONS);
  const model = useBandDiffModel(oldText, newText, options.ignore);
  const panes = useRef<BandDiffPanesHandle | null>(null);

  const appearance = useMemo<BandAppearance>(
    () => ({
      showWhitespaces: options.showWhitespaces,
      showIndentGuides: options.showIndentGuides,
      softWrap: options.softWrap,
    }),
    [options.showWhitespaces, options.showIndentGuides, options.softWrap],
  );
  const unified = useMemo<DiffViewerOptions>(
    () => ({
      ...DEFAULT_DIFF_VIEWER_OPTIONS,
      mode: 'unified',
      whitespace: options.ignore === 'none' ? 'none' : 'ignore',
      collapseUnchanged: options.collapsed,
      showWhitespaces: options.showWhitespaces,
      showLineNumbers: options.showLineNumbers,
      showIndentGuides: options.showIndentGuides,
      softWrap: options.softWrap,
    }),
    [options],
  );
  const foldLabel = useCallback((count: number) => t('workbench.gitDiff.fold', { count }), [t]);
  const step = useCallback((by: 1 | -1) => panes.current?.step(by), []);
  const sideBySide = options.viewer === 'side-by-side';

  // A change is ticked by the key it goes by; a key is of the changes read with nothing ignored.
  const keys = useMemo(
    () => (options.ignore === 'none' ? model.changes.map((change) => changeKey(change, model.newLines)) : null),
    [model, options.ignore],
  );
  const onRead = inclusion?.onRead;
  useEffect(() => {
    if (keys !== null) onRead?.(keys);
  }, [keys, onRead]);
  const taken = useMemo(
    () => (inclusion === undefined || keys === null ? null : inclusion.taken(keys)),
    [inclusion, keys],
  );
  const ticks = useMemo<BandTicks | undefined>(() => {
    if (inclusion === undefined || keys === null || taken === null) return undefined;
    return {
      checked: keys.map((key) => taken.has(key)),
      title: t('workbench.gitDiff.include'),
      onToggle: (index) => inclusion.onToggle(keys, keys[index]),
    };
  }, [inclusion, keys, taken, t]);
  const gutter = bandGutterWidths(
    model.oldLines.length,
    model.newLines.length,
    options.showLineNumbers,
    ticks !== undefined,
  );

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the viewer's two keys are heard on its own frame, wherever in it the focus is.
    <div
      style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}
      onKeyDown={(event) => {
        if (event.key !== 'F7' || !sideBySide) return;
        event.preventDefault();
        step(event.shiftKey ? -1 : 1);
      }}
      data-testid="git-diff-viewer"
    >
      <GitDiffToolbar
        options={options}
        onChange={setOptions}
        differences={model.changes.length}
        included={taken?.size}
        files={files}
        onStep={step}
        onJumpToSource={onJumpToSource}
        windowChoice={windowChoice}
      />
      {sides !== undefined && sideBySide && (
        <div
          style={{
            display: 'flex',
            padding: `4px ${BAND_EDGE_WIDTH}px`,
            borderBottom: `1px solid ${token.colorBorderSecondary}`,
            fontSize: GIT_TEXT_SIZE,
            whiteSpace: 'nowrap',
          }}
          data-testid="git-diff-sides"
        >
          <span style={{ flex: '1 1 0', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', paddingLeft: 8 }}>
            <span
              role="img"
              aria-label={t('workbench.gitDiff.readOnly')}
              title={t('workbench.gitDiff.readOnly')}
              style={{ marginRight: 5 }}
            >
              <LockIcon />
            </span>
            <span data-testid="git-diff-side-old">{sides.old}</span>
            <span style={{ marginLeft: 10, color: token.colorTextTertiary }}>{path}</span>
          </span>
          <span style={{ flex: `0 0 ${gutter.old + gutter.divider + gutter.new}px` }} />
          <span
            style={{ flex: '1 1 0', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', paddingLeft: 8 }}
            data-testid="git-diff-side-new"
          >
            {inclusion !== undefined && (
              <Checkbox
                checked={inclusion.whole === 'all'}
                indeterminate={inclusion.whole === 'some'}
                onChange={(event) => inclusion.onToggleWhole(event.target.checked)}
                title={t('workbench.gitDiff.include')}
                style={{ marginRight: 6 }}
                data-testid="git-diff-include-whole"
              />
            )}
            {sides.new}
          </span>
        </div>
      )}
      {model.sameness !== 'different' && (
        <div
          style={{
            padding: '4px 12px',
            borderBottom: `1px solid ${token.colorBorderSecondary}`,
            background: token.colorFillQuaternary,
            fontSize: 12,
          }}
          data-testid="git-diff-notice"
        >
          {t(NOTICE[model.sameness])}
        </div>
      )}
      <div style={{ flex: 1, minHeight: 0 }} data-testid="git-diff-panes">
        {sideBySide ? (
          <BandDiffPanes
            ref={panes}
            oldText={oldText}
            newText={newText}
            language={language}
            model={model}
            highlight={options.highlight}
            collapsed={options.collapsed}
            syncScroll={options.syncScroll}
            showLineNumbers={options.showLineNumbers}
            appearance={appearance}
            theme={monacoTheme}
            dark={isDarkMode}
            foldLabel={foldLabel}
            ticks={ticks}
            expandTitle={t('workbench.gitDiff.fold.expand')}
          />
        ) : (
          <RichDiffEditor
            original={oldText}
            modified={newText}
            language={language}
            options={unified}
            onOptionsChange={keepOptions}
            showToolbar={false}
          />
        )}
      </div>
    </div>
  );
};

export default GitDiffViewer;
