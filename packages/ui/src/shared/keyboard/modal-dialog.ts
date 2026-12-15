/**
 * Whether an element sits in a modal dialog — one that declares the
 * page beneath it inert (`aria-modal`), as every dialog of the app does.
 */
export function isInModalDialog(el: Element | null): boolean {
  return el !== null && el.closest('[aria-modal="true"]') !== null;
}
