import { isTypingTarget } from '@openheaders/ui/shared/keyboard';
import { useEffect } from 'react';
import { isPopupOverlayOpen } from './popup-overlays';

/**
 * Escape is the browser's in a popup: it closes it. The press is kept
 * from the browser while something of the popup's own would take it —
 * the shortcut list, an open dropdown or dialog, a focused field. Read
 * in the capture phase, ahead of an overlay that stops the press.
 */
export function usePopupEscapeGuard(helpShown: boolean): void {
  useEffect(() => {
    const onEscape = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return;
      if (helpShown || isPopupOverlayOpen() || isTypingTarget(document.activeElement)) event.preventDefault();
    };
    document.addEventListener('keydown', onEscape, true);
    return () => document.removeEventListener('keydown', onEscape, true);
  }, [helpShown]);
}
