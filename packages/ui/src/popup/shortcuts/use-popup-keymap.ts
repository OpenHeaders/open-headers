import { isTypingTarget, useKeymapBindings } from '@openheaders/ui/shared/keyboard';
import { useMemo, useRef } from 'react';
import { type PopupKeyActions, popupKeymapBindings } from './popup-keymap-bindings';
import { isPopupOverlayOpen } from './popup-overlays';
import { popupShortcutChord } from './popup-shortcuts';

interface PopupKeymapOptions {
  helpShown: boolean;
  showHelp: (update: (shown: boolean) => boolean) => void;
  /** The actions the mounted controls hand in, read at the keypress. */
  readActions: () => PopupKeyActions;
}

/** Declare the popup's keys on the page's keymap. */
export function usePopupKeymap({ helpShown, showHelp, readActions }: PopupKeymapOptions): void {
  const helpShownNow = useRef(helpShown);
  helpShownNow.current = helpShown;
  const bindings = useMemo(
    () =>
      popupKeymapBindings({
        chordOf: popupShortcutChord,
        actions: readActions,
        helpShown: () => helpShownNow.current,
        showHelp,
        overlayOpen: isPopupOverlayOpen,
        typing: () => isTypingTarget(document.activeElement),
      }),
    [readActions, showHelp],
  );
  useKeymapBindings(bindings);
}
