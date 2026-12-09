/**
 * Shared namespace — strings used by more than one surface (common
 * actions, generic states). Keys land here the first time a second
 * surface needs them; surface-specific strings stay in their own file.
 */

import { plural } from '../../runtime';
import type { Catalog } from '../../types';

export const shared = {
  'shared.action.save': 'Save',
  'shared.action.cancel': 'Cancel',
  'shared.action.close': 'Close',
  'shared.action.copy': 'Copy',
  'shared.action.remove': 'Remove',
  'shared.action.openWindowsSettings': 'Open Windows Settings',
  'shared.permissions.readOnlyLine': 'You can only read this workspace. Changes here are not saved.',
  'shared.toast.copiedToClipboard': 'Copied to clipboard',
  'shared.toast.copyFailed': 'Clipboard access denied — copy the value manually',
  'shared.count.rules': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} rule', other: '{count} rules' }),

  // ── Top-level error boundary ─────────────────────────────────────────
  'shared.errorBoundary.title': 'Something went wrong',
  'shared.errorBoundary.reload': 'Reload',
  // The root fallback (above the providers) and the per-unit fallback
  // (a tab or tool window that threw while the rest keeps working).
  'shared.errorBoundary.rootSubtitle':
    'Open Headers hit an error it could not recover from. Reload to continue — your data is safe.',
  'shared.errorBoundary.reportIssue': 'Report Issue',
  'shared.errorBoundary.communityChat': 'Chat with Us on Discord',
  'shared.errorBoundary.unit.tabTitle': 'This tab hit an error',
  'shared.errorBoundary.unit.windowTitle': 'This tool window hit an error',
  'shared.errorBoundary.unit.hint': 'The rest of the app keeps working. Reload mounts it again.',
  'shared.errorBoundary.unit.closeTab': 'Close tab',
  'shared.errorBoundary.unit.hideWindow': 'Hide window',

  // ── Invalidated-context notice (DevTools panel orphan watch) ────────
  'shared.contextInvalidated.title': 'Open Headers was updated or reloaded',
  'shared.contextInvalidated.body': 'Close and reopen DevTools to continue.',
} as const satisfies Catalog;
