/**
 * Whether a modal dialog is shown — one that declares the page beneath
 * it inert (`aria-modal`), as every dialog of the app does. It is asked
 * of the document, not of the focus: a dropdown or a popover opened from
 * a dialog is drawn outside it, and the page is as inert with the focus
 * there. A dialog that stays in the document once it is closed keeps
 * the mark and is only not drawn, so the mark alone does not say shown.
 */

const MODAL_DIALOG = '[aria-modal="true"]';

function isDrawn(el: Element): boolean {
  for (let at: Element | null = el; at !== null; at = at.parentElement) {
    if (getComputedStyle(at).display === 'none') return false;
  }
  return true;
}

export function isModalDialogShown(): boolean {
  for (const dialog of document.querySelectorAll(MODAL_DIALOG)) {
    if (isDrawn(dialog)) return true;
  }
  return false;
}
