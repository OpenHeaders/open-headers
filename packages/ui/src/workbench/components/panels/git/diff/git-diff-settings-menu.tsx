/**
 * git-diff-settings-menu — the choices of the diff viewer, and the rows
 * its gear opens with: how the panes scroll, what is not counted as a
 * difference, how finely a changed line is marked, and how the text is
 * shown. Pure over (t, options). A row whose choice the viewer does not
 * make yet is listed in its place, greyed.
 */

import type { MenuProps } from 'antd';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import type { Highlight, IgnorePolicy } from '@openheaders/ui/shared/band-diff';
import { menuCheckIcon, menuIconGutter } from '../../../shared/menu-check';

export type GitDiffViewerMode = 'side-by-side' | 'unified';

export interface GitDiffOptions {
  viewer: GitDiffViewerMode;
  collapsed: boolean;
  syncScroll: boolean;
  ignore: IgnorePolicy;
  highlight: Highlight;
  showWhitespaces: boolean;
  showLineNumbers: boolean;
  showIndentGuides: boolean;
  softWrap: boolean;
}

export const DEFAULT_GIT_DIFF_OPTIONS: GitDiffOptions = {
  viewer: 'side-by-side',
  collapsed: true,
  syncScroll: true,
  ignore: 'none',
  highlight: 'words',
  showWhitespaces: false,
  showLineNumbers: true,
  showIndentGuides: true,
  softWrap: false,
};

type MenuItems = NonNullable<MenuProps['items']>;

const IGNORE: ReadonlyMap<string, IgnorePolicy> = new Map([
  ['ignore-none', 'none'],
  ['ignore-trim', 'trim'],
  ['ignore-whitespace', 'whitespace'],
  ['ignore-whitespace-and-empty-lines', 'whitespace-and-empty-lines'],
]);
const HIGHLIGHT: ReadonlyMap<string, Highlight> = new Map([
  ['highlight-lines', 'lines'],
  ['highlight-words', 'words'],
  ['highlight-characters', 'characters'],
]);
type Appearance = 'showWhitespaces' | 'showLineNumbers' | 'showIndentGuides' | 'softWrap';
const APPEARANCE: ReadonlyMap<string, Appearance> = new Map([
  ['appearance-whitespaces', 'showWhitespaces'],
  ['appearance-line-numbers', 'showLineNumbers'],
  ['appearance-indent-guides', 'showIndentGuides'],
  ['appearance-soft-wrap', 'softWrap'],
]);

/** The key of the row that moves a diff between its tab and its separate window. */
export const SEPARATE_WINDOW_KEY = 'separate-window';

/**
 * `separateWindow` — whether the diff is in its separate window; absent
 * where it has no other place to go, and the row is greyed.
 */
export function gitDiffSettingsMenuItems(t: Translate, options: GitDiffOptions, separateWindow?: boolean): MenuItems {
  const notYet = { icon: menuIconGutter(), disabled: true };
  return [
    { key: 'align-changes', label: t('workbench.gitDiff.settings.alignChanges'), ...notYet },
    { key: 'sync-scroll', label: t('workbench.gitDiff.settings.syncScroll'), icon: menuCheckIcon(options.syncScroll) },
    {
      key: SEPARATE_WINDOW_KEY,
      label: t('workbench.gitDiff.settings.separateWindow'),
      ...(separateWindow === undefined ? notYet : { icon: menuCheckIcon(separateWindow) }),
    },
    { type: 'divider' },
    {
      type: 'group',
      label: t('workbench.gitDiff.ignore.heading'),
      children: [
        {
          key: 'ignore-none',
          label: t('workbench.gitDiff.ignore.none'),
          icon: menuCheckIcon(options.ignore === 'none'),
        },
        {
          key: 'ignore-trim',
          label: t('workbench.gitDiff.ignore.trim'),
          icon: menuCheckIcon(options.ignore === 'trim'),
        },
        {
          key: 'ignore-whitespace',
          label: t('workbench.gitDiff.ignore.whitespace'),
          icon: menuCheckIcon(options.ignore === 'whitespace'),
        },
        {
          key: 'ignore-whitespace-and-empty-lines',
          label: t('workbench.gitDiff.ignore.whitespaceAndEmptyLines'),
          icon: menuCheckIcon(options.ignore === 'whitespace-and-empty-lines'),
        },
        { key: 'ignore-formatting', label: t('workbench.gitDiff.ignore.formatting'), ...notYet },
      ],
    },
    { type: 'divider' },
    {
      type: 'group',
      label: t('workbench.gitDiff.highlight.heading'),
      children: [
        {
          key: 'highlight-lines',
          label: t('workbench.gitDiff.highlight.lines'),
          icon: menuCheckIcon(options.highlight === 'lines'),
        },
        {
          key: 'highlight-words',
          label: t('workbench.gitDiff.highlight.words'),
          icon: menuCheckIcon(options.highlight === 'words'),
        },
        { key: 'highlight-split', label: t('workbench.gitDiff.highlight.split'), ...notYet },
        {
          key: 'highlight-characters',
          label: t('workbench.gitDiff.highlight.characters'),
          icon: menuCheckIcon(options.highlight === 'characters'),
        },
        { key: 'highlight-none', label: t('workbench.gitDiff.highlight.none'), ...notYet },
      ],
    },
    { type: 'divider' },
    {
      key: 'appearance',
      label: t('workbench.gitDiff.appearance'),
      icon: menuIconGutter(),
      children: [
        {
          key: 'appearance-whitespaces',
          label: t('workbench.gitDiff.appearance.showWhitespaces'),
          icon: menuCheckIcon(options.showWhitespaces),
        },
        {
          key: 'appearance-line-numbers',
          label: t('workbench.gitDiff.appearance.showLineNumbers'),
          icon: menuCheckIcon(options.showLineNumbers),
        },
        {
          key: 'appearance-indent-guides',
          label: t('workbench.gitDiff.appearance.showIndentGuides'),
          icon: menuCheckIcon(options.showIndentGuides),
        },
        {
          key: 'appearance-soft-wrap',
          label: t('workbench.gitDiff.appearance.softWrap'),
          icon: menuCheckIcon(options.softWrap),
        },
      ],
    },
    { key: 'help', label: t('workbench.gitDiff.help'), ...notYet },
  ];
}

/** The options after a pick among the rows above; null for a key that changes nothing. */
export function pickGitDiffSetting(key: string, options: GitDiffOptions): GitDiffOptions | null {
  if (key === 'sync-scroll') return { ...options, syncScroll: !options.syncScroll };
  const ignore = IGNORE.get(key);
  if (ignore !== undefined) return { ...options, ignore };
  const highlight = HIGHLIGHT.get(key);
  if (highlight !== undefined) return { ...options, highlight };
  const appearance = APPEARANCE.get(key);
  if (appearance !== undefined) return { ...options, [appearance]: !options[appearance] };
  return null;
}
