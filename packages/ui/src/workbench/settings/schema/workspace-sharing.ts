/**
 * Diff Viewer — persisted UI state for the import preview and the diff
 * viewer it renders with.
 *
 * The `importPreview*` keys back the diff-viewer toolbar in the import
 * modal — each toolbar control reads/writes its own setting so the
 * user's preferences survive across sessions. Every def lives on the
 * Editor › Diff Viewer page; the storage keys keep their
 * `workspaceSharing.*` prefix from where the viewer first shipped.
 *
 * `diffViewer.style` is the page's first row: which of the two viewers
 * a file's git diff shows in. `diffViewer.separateWindow` has no row:
 * its one control is the tick in the diff viewer's own gear — on, a
 * diff opens in its separate window; off, in an editor tab.
 */

import * as v from 'valibot';
import { registerSetting } from '../registry';

declare module '@openheaders/ui/workbench/settings/types' {
  interface SettingsMap {
    'diffViewer.style': 'connected' | 'aligned';
    'diffViewer.separateWindow': boolean;
    'workspaceSharing.importPreviewShowMergeStrategy': boolean;
    'workspaceSharing.importPreviewDiffViewer': 'side-by-side' | 'unified';
    'workspaceSharing.importPreviewDiffWhitespace': 'none' | 'ignore';
    'workspaceSharing.importPreviewDiffCollapseUnchanged': boolean;
    'workspaceSharing.importPreviewDiffShowWhitespaces': boolean;
    'workspaceSharing.importPreviewDiffShowLineNumbers': boolean;
    'workspaceSharing.importPreviewDiffShowIndentGuides': boolean;
    'workspaceSharing.importPreviewDiffSoftWrap': boolean;
  }
}

registerSetting({
  key: 'workspaceSharing.importPreviewShowMergeStrategy',
  subcategory: 'importPreview',
  type: 'boolean',
  default: true,
  schema: v.boolean(),
  labelKey: 'workbench.settings.def.workspaceSharing.importPreviewShowMergeStrategy.label',
  descriptionKey: 'workbench.settings.def.workspaceSharing.importPreviewShowMergeStrategy.description',
  category: 'diffViewer',
  tags: ['import', 'preview', 'sidebar', 'strategy', 'sharing'],
  scope: 'user',
});

registerSetting({
  key: 'diffViewer.style',
  subcategory: 'view',
  type: 'enum',
  default: 'connected',
  schema: v.picklist(['connected', 'aligned']),
  enumOptions: [
    {
      value: 'connected',
      labelKey: 'workbench.settings.def.diffViewer.style.option.connected.label',
      descriptionKey: 'workbench.settings.def.diffViewer.style.option.connected.description',
    },
    {
      value: 'aligned',
      labelKey: 'workbench.settings.def.diffViewer.style.option.aligned.label',
      descriptionKey: 'workbench.settings.def.diffViewer.style.option.aligned.description',
    },
  ],
  labelKey: 'workbench.settings.def.diffViewer.style.label',
  descriptionKey: 'workbench.settings.def.diffViewer.style.description',
  category: 'diffViewer',
  tags: ['diff', 'git', 'viewer', 'style', 'bands', 'side-by-side'],
  scope: 'user',
});

registerSetting({
  key: 'diffViewer.separateWindow',
  type: 'boolean',
  default: false,
  schema: v.boolean(),
  labelKey: 'workbench.gitDiff.settings.separateWindow',
  descriptionKey: 'workbench.settings.def.diffViewer.separateWindow.description',
  tags: ['diff', 'git', 'viewer', 'window', 'tab'],
  scope: 'user',
});

registerSetting({
  key: 'workspaceSharing.importPreviewDiffViewer',
  subcategory: 'view',
  type: 'enum',
  default: 'side-by-side',
  schema: v.picklist(['side-by-side', 'unified']),
  enumOptions: [
    {
      value: 'side-by-side',
      labelKey: 'workbench.settings.def.workspaceSharing.importPreviewDiffViewer.option.side-by-side.label',
    },
    {
      value: 'unified',
      labelKey: 'workbench.settings.def.workspaceSharing.importPreviewDiffViewer.option.unified.label',
    },
  ],
  labelKey: 'workbench.settings.def.workspaceSharing.importPreviewDiffViewer.label',
  descriptionKey: 'workbench.settings.def.workspaceSharing.importPreviewDiffViewer.description',
  category: 'diffViewer',
  tags: ['import', 'preview', 'diff', 'monaco', 'sharing'],
  scope: 'user',
});

registerSetting({
  key: 'workspaceSharing.importPreviewDiffWhitespace',
  subcategory: 'view',
  type: 'enum',
  default: 'none',
  schema: v.picklist(['none', 'ignore']),
  enumOptions: [
    {
      value: 'none',
      labelKey: 'workbench.settings.def.workspaceSharing.importPreviewDiffWhitespace.option.none.label',
    },
    {
      value: 'ignore',
      labelKey: 'workbench.settings.def.workspaceSharing.importPreviewDiffWhitespace.option.ignore.label',
    },
  ],
  labelKey: 'workbench.settings.def.workspaceSharing.importPreviewDiffWhitespace.label',
  descriptionKey: 'workbench.settings.def.workspaceSharing.importPreviewDiffWhitespace.description',
  category: 'diffViewer',
  tags: ['import', 'preview', 'diff', 'whitespace', 'sharing'],
  scope: 'user',
});

registerSetting({
  key: 'workspaceSharing.importPreviewDiffCollapseUnchanged',
  subcategory: 'view',
  type: 'boolean',
  default: true,
  schema: v.boolean(),
  labelKey: 'workbench.settings.def.workspaceSharing.importPreviewDiffCollapseUnchanged.label',
  descriptionKey: 'workbench.settings.def.workspaceSharing.importPreviewDiffCollapseUnchanged.description',
  category: 'diffViewer',
  tags: ['import', 'preview', 'diff', 'sharing'],
  scope: 'user',
});

registerSetting({
  key: 'workspaceSharing.importPreviewDiffShowWhitespaces',
  subcategory: 'view',
  type: 'boolean',
  default: false,
  schema: v.boolean(),
  labelKey: 'workbench.settings.def.workspaceSharing.importPreviewDiffShowWhitespaces.label',
  descriptionKey: 'workbench.settings.def.workspaceSharing.importPreviewDiffShowWhitespaces.description',
  category: 'diffViewer',
  tags: ['import', 'preview', 'diff', 'whitespace', 'sharing'],
  scope: 'user',
});

registerSetting({
  key: 'workspaceSharing.importPreviewDiffShowLineNumbers',
  subcategory: 'view',
  type: 'boolean',
  default: true,
  schema: v.boolean(),
  labelKey: 'workbench.settings.def.workspaceSharing.importPreviewDiffShowLineNumbers.label',
  descriptionKey: 'workbench.settings.def.workspaceSharing.importPreviewDiffShowLineNumbers.description',
  category: 'diffViewer',
  tags: ['import', 'preview', 'diff', 'sharing'],
  scope: 'user',
});

registerSetting({
  key: 'workspaceSharing.importPreviewDiffShowIndentGuides',
  subcategory: 'view',
  type: 'boolean',
  default: true,
  schema: v.boolean(),
  labelKey: 'workbench.settings.def.workspaceSharing.importPreviewDiffShowIndentGuides.label',
  descriptionKey: 'workbench.settings.def.workspaceSharing.importPreviewDiffShowIndentGuides.description',
  category: 'diffViewer',
  tags: ['import', 'preview', 'diff', 'sharing'],
  scope: 'user',
});

registerSetting({
  key: 'workspaceSharing.importPreviewDiffSoftWrap',
  subcategory: 'view',
  type: 'boolean',
  default: false,
  schema: v.boolean(),
  labelKey: 'workbench.settings.def.workspaceSharing.importPreviewDiffSoftWrap.label',
  descriptionKey: 'workbench.settings.def.workspaceSharing.importPreviewDiffSoftWrap.description',
  category: 'diffViewer',
  tags: ['import', 'preview', 'diff', 'sharing'],
  scope: 'user',
});
