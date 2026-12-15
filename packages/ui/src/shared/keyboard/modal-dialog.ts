/**
 * The modal dialog on top — one that declares everything beneath it
 * inert (`aria-modal`), as every dialog of the app does. It is asked of
 * the document, not of the focus: a dropdown or a popover opened from a
 * dialog is drawn outside it, and the page is as inert with the focus
 * there. A dialog that stays in the document once it is closed keeps
 * the mark and is only not drawn, so the mark alone does not say shown.
 *
 * Of two dialogs shown at once the one on top is the one painted over
 * the other: the higher stacking level, and at one level the later in
 * the document.
 */

const MODAL_DIALOG = '[aria-modal="true"]';

/**
 * The stacking level a dialog is painted at — the one its outermost
 * levelled element sets — or `null` when the dialog is not drawn.
 */
function paintLevel(dialog: Element): number | null {
  let level = 0;
  for (let at: Element | null = dialog; at !== null; at = at.parentElement) {
    const style = getComputedStyle(at);
    if (style.display === 'none') return null;
    const own = Number.parseInt(style.zIndex, 10);
    if (!Number.isNaN(own)) level = own;
  }
  return level;
}

export function topModalDialog(): Element | null {
  let top: Element | null = null;
  let topLevel = Number.NEGATIVE_INFINITY;
  for (const dialog of document.querySelectorAll(MODAL_DIALOG)) {
    const level = paintLevel(dialog);
    if (level === null || level < topLevel) continue;
    top = dialog;
    topLevel = level;
  }
  return top;
}

export function isModalDialogShown(): boolean {
  return topModalDialog() !== null;
}
