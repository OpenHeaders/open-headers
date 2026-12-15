/**
 * The popup's keys as bindings of the page's keymap.
 *
 * Pure: what a binding reads at the press comes in, the bindings come
 * out, in the order a press is offered to them. A key is quiet where its
 * control is not drawn or not offered, and while the shortcut list is
 * shown only the list's own two keys answer.
 */

import type { KeymapBinding } from '@openheaders/ui/shared/keyboard';
import type { PopupShortcutId } from './popup-shortcuts';

/**
 * What a key of the popup does. Each control hands in its own, and a key
 * is quiet where its control is not drawn or not offered.
 */
export interface PopupKeyActions {
  onOpenWorkspace?: () => void;
  onOpenInterceptor?: () => void;
  onOpenApiRequests?: () => void;
  onAddRule?: () => void;
  onToggleRulesPause?: () => void;
  onOpenSettings?: () => void;
  onToggleSurface?: () => void;
  onCycleTheme?: () => void;
  onToggleCompactMode?: () => void;
  /** Opens the host's onboarding page; left out where the host has none. */
  onOpenOnboarding?: () => void;
}

export interface PopupKeymapReads {
  /** The chord a key holds now; empty when unbound. */
  chordOf: (id: PopupShortcutId) => string;
  /** The actions the mounted controls hand in. */
  actions: () => PopupKeyActions;
  helpShown: () => boolean;
  showHelp: (update: (shown: boolean) => boolean) => void;
  /** A dropdown, popover or dialog of the popup is open. */
  overlayOpen: () => boolean;
  /** A field has the focus. */
  typing: () => boolean;
}

interface ActionKey {
  id: PopupShortcutId;
  action: keyof PopupKeyActions;
  /** Answers over an open dropdown or dialog too. */
  overOverlays: boolean;
}

const ACTION_KEYS: readonly ActionKey[] = [
  { id: 'open-settings', action: 'onOpenSettings', overOverlays: true },
  { id: 'toggle-surface', action: 'onToggleSurface', overOverlays: true },
  { id: 'open-tour-guide', action: 'onOpenOnboarding', overOverlays: true },
  { id: 'open-workspace', action: 'onOpenWorkspace', overOverlays: false },
  { id: 'open-interceptor', action: 'onOpenInterceptor', overOverlays: false },
  { id: 'open-api-requests', action: 'onOpenApiRequests', overOverlays: false },
  { id: 'add-rule', action: 'onAddRule', overOverlays: false },
  { id: 'toggle-rules-pause', action: 'onToggleRulesPause', overOverlays: false },
  { id: 'cycle-theme', action: 'onCycleTheme', overOverlays: false },
  { id: 'toggle-compact-mode', action: 'onToggleCompactMode', overOverlays: false },
];

/** Select all is of no use on the popup's page: the press is taken, outside a field, and nothing is done. */
function selectAllBlock(reads: PopupKeymapReads): KeymapBinding {
  return { chord: () => 'mod+a', when: () => !reads.typing(), run: () => {} };
}

/** The shortcut list answers its own key while shown too, so the key that opened it closes it. */
function helpToggle(reads: PopupKeymapReads): KeymapBinding {
  return { chord: () => reads.chordOf('toggle-shortcuts-help'), run: () => reads.showHelp((shown) => !shown) };
}

function helpEscape(reads: PopupKeymapReads): KeymapBinding {
  return { chord: () => 'escape', when: reads.helpShown, run: () => reads.showHelp(() => false) };
}

function actionBinding({ id, action, overOverlays }: ActionKey, reads: PopupKeymapReads): KeymapBinding {
  return {
    chord: () => reads.chordOf(id),
    when: () => !reads.helpShown() && (overOverlays || !reads.overlayOpen()) && reads.actions()[action] !== undefined,
    run: () => reads.actions()[action]?.(),
  };
}

export function popupKeymapBindings(reads: PopupKeymapReads): KeymapBinding[] {
  return [
    selectAllBlock(reads),
    helpToggle(reads),
    helpEscape(reads),
    ...ACTION_KEYS.map((key) => actionBinding(key, reads)),
  ];
}
