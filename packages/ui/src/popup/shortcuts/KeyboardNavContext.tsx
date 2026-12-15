import type React from 'react';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { PopupKeyActions } from './popup-keymap-bindings';
import { usePopupEscapeGuard } from './use-popup-escape-guard';
import { usePopupKeymap } from './use-popup-keymap';

export type { PopupKeyActions };

type ActionsSource = { current: PopupKeyActions };

export interface KeyboardNavContextValue {
  isShortcutsOverlayVisible: boolean;
  setIsShortcutsOverlayVisible: (visible: boolean | ((prev: boolean) => boolean)) => void;
  /** Hand the keys a control's actions for as long as it is mounted; the answer takes them back. */
  registerKeyActions: (source: ActionsSource) => () => void;
}

const KeyboardNavContext = createContext<KeyboardNavContextValue | undefined>(undefined);

interface KeyboardNavProviderProps {
  onCycleTheme?: () => void;
  onToggleCompactMode?: () => void;
  onOpenOnboarding?: () => void;
  children: React.ReactNode;
}

export const KeyboardNavProvider: React.FC<KeyboardNavProviderProps> = ({
  onCycleTheme,
  onToggleCompactMode,
  onOpenOnboarding,
  children,
}) => {
  const [isShortcutsOverlayVisible, setIsShortcutsOverlayVisible] = useState(false);
  // Read at the keypress, so a control that changes what its key does
  // draws nothing again here.
  const sources = useRef(new Set<ActionsSource>());

  const registerKeyActions = useCallback((source: ActionsSource) => {
    sources.current.add(source);
    return () => {
      sources.current.delete(source);
    };
  }, []);

  // The popup's own actions, beside the ones its controls hand in.
  const ownActions = useRef<PopupKeyActions>({});
  ownActions.current = { onCycleTheme, onToggleCompactMode, onOpenOnboarding };

  const readActions = useCallback((): PopupKeyActions => {
    const merged: PopupKeyActions = { ...ownActions.current };
    for (const source of sources.current) Object.assign(merged, source.current);
    return merged;
  }, []);

  usePopupKeymap({ helpShown: isShortcutsOverlayVisible, showHelp: setIsShortcutsOverlayVisible, readActions });
  usePopupEscapeGuard(isShortcutsOverlayVisible);

  const value = useMemo<KeyboardNavContextValue>(
    () => ({
      isShortcutsOverlayVisible,
      setIsShortcutsOverlayVisible,
      registerKeyActions,
    }),
    [isShortcutsOverlayVisible, registerKeyActions],
  );

  return <KeyboardNavContext.Provider value={value}>{children}</KeyboardNavContext.Provider>;
};

export function useKeyboardNav(): KeyboardNavContextValue {
  const context = useContext(KeyboardNavContext);
  if (!context) {
    throw new Error('useKeyboardNav must be used within a KeyboardNavProvider');
  }
  return context;
}

/** The keys a control answers while it is mounted. An action left out is a quiet key. */
export function usePopupKeyActions(actions: PopupKeyActions): void {
  const { registerKeyActions } = useKeyboardNav();
  const latest = useRef(actions);
  latest.current = actions;
  useEffect(() => registerKeyActions(latest), [registerKeyActions]);
}
