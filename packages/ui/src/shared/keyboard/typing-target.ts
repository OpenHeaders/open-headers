/**
 * Whether an element holds the keyboard for typing: a character pressed
 * there is the element's own.
 */
export function isTypingTarget(el: Element | null): boolean {
  if (el === null) return false;
  const tag = el.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (el instanceof HTMLElement && el.isContentEditable) return true;
  // A code editor focuses a plain element of its own (Chrome's
  // EditContext): neither a form control nor contentEditable.
  return el.closest('.monaco-editor') !== null;
}
