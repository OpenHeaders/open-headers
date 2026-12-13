import { useCallback, useEffect } from 'react';
import { matchesPopupShortcut } from './popup-shortcuts';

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
}

interface UseKeyboardDispatchOptions {
  isShortcutsOverlayVisible: boolean;
  setIsShortcutsOverlayVisible: (visible: boolean | ((prev: boolean) => boolean)) => void;
  isTourOpen: boolean;
  /** The actions the mounted controls hand in, read at the keypress. */
  readActions: () => PopupKeyActions;
  onCycleTheme?: () => void;
  onToggleCompactMode?: () => void;
  /** Opens the host's onboarding page; left out where the host has none. */
  onOpenOnboarding?: () => void;
}

function isInputFocused(): boolean {
  const el = document.activeElement;
  if (!el) return false;
  const tag = el.tagName.toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select' || (el as HTMLElement).isContentEditable;
}

function isOverlayOpen(): boolean {
  // Captures every Ant Design overlay primitive whose Esc dismissal is
  // supposed to stay inside the popup. `.ant-tour` covers the onboarding
  // tour — without it, Firefox's popup-window Esc handler fires first and
  // closes the entire popup instead of advancing/closing the tour.
  return (
    document.querySelector(
      '.ant-popconfirm, .ant-popover:not(.ant-popover-hidden), .ant-modal-root, .ant-dropdown:not(.ant-dropdown-hidden), .ant-tour',
    ) !== null
  );
}

export function useKeyboardDispatch(options: UseKeyboardDispatchOptions): void {
  const {
    isShortcutsOverlayVisible,
    setIsShortcutsOverlayVisible,
    isTourOpen,
    readActions,
    onCycleTheme,
    onToggleCompactMode,
    onOpenOnboarding,
  } = options;

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      const key = e.key;

      // Block Cmd/Ctrl+A (select all) — not useful in popup, except in input fields
      if (key === 'a' && (e.metaKey || e.ctrlKey) && !isInputFocused()) {
        e.preventDefault();
        return;
      }

      // Shortcuts overlay toggle — always available, even while the
      // overlay itself is showing, so the user can dismiss it with the
      // same key they opened it with.
      if (!isInputFocused() && matchesPopupShortcut(e, 'toggle-shortcuts-help')) {
        e.preventDefault();
        setIsShortcutsOverlayVisible((prev: boolean) => !prev);
        return;
      }

      if (key === 'Escape' && isShortcutsOverlayVisible) {
        e.preventDefault();
        e.stopImmediatePropagation();
        setIsShortcutsOverlayVisible(false);
        return;
      }

      if (isShortcutsOverlayVisible) return;

      // Tour is open — its own keys go through, everything else is quiet.
      if (isTourOpen) return;

      if (isInputFocused()) return;

      const actions = readActions();

      // The chords that carry a modifier fire from any context, an open
      // dropdown included, so they are matched before the overlay bail-out.
      if (actions.onOpenSettings && matchesPopupShortcut(e, 'open-settings')) {
        e.preventDefault();
        actions.onOpenSettings();
        return;
      }
      if (actions.onToggleSurface && matchesPopupShortcut(e, 'toggle-surface')) {
        e.preventDefault();
        actions.onToggleSurface();
        return;
      }
      if (onOpenOnboarding && matchesPopupShortcut(e, 'open-tour-guide')) {
        e.preventDefault();
        onOpenOnboarding();
        return;
      }

      if (isOverlayOpen()) return;

      // Escape is the browser's: it closes the popup.
      if (key === 'Escape') return;

      // Ignore single-key shortcuts when a modifier is held (e.g. Ctrl+R to reload)
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (actions.onOpenWorkspace && matchesPopupShortcut(e, 'open-workspace')) {
        e.preventDefault();
        actions.onOpenWorkspace();
        return;
      }
      if (actions.onOpenInterceptor && matchesPopupShortcut(e, 'open-interceptor')) {
        e.preventDefault();
        actions.onOpenInterceptor();
        return;
      }
      if (actions.onOpenApiRequests && matchesPopupShortcut(e, 'open-api-requests')) {
        e.preventDefault();
        actions.onOpenApiRequests();
        return;
      }
      if (actions.onAddRule && matchesPopupShortcut(e, 'add-rule')) {
        e.preventDefault();
        actions.onAddRule();
        return;
      }
      if (actions.onToggleRulesPause && matchesPopupShortcut(e, 'toggle-rules-pause')) {
        e.preventDefault();
        actions.onToggleRulesPause();
        return;
      }
      if (onCycleTheme && matchesPopupShortcut(e, 'cycle-theme')) {
        e.preventDefault();
        onCycleTheme();
        return;
      }
      if (onToggleCompactMode && matchesPopupShortcut(e, 'toggle-compact-mode')) {
        e.preventDefault();
        onToggleCompactMode();
        return;
      }
    },
    [
      isShortcutsOverlayVisible,
      isTourOpen,
      readActions,
      onCycleTheme,
      onToggleCompactMode,
      onOpenOnboarding,
      setIsShortcutsOverlayVisible,
    ],
  );

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  // Capture-phase Escape interceptor: only prevent browser from closing
  // the popup when the shortcuts overlay is open, an Ant Design
  // popover/dropdown/modal is open, or a field has the focus.
  useEffect(() => {
    const handleEscapeCapture = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (isShortcutsOverlayVisible || isOverlayOpen() || isInputFocused()) {
        e.preventDefault();
      }
    };
    document.addEventListener('keydown', handleEscapeCapture, true);
    return () => document.removeEventListener('keydown', handleEscapeCapture, true);
  }, [isShortcutsOverlayVisible]);
}
