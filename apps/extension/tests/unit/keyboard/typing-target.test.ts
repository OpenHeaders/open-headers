/**
 * The one definition of an element that holds the keyboard for typing.
 */

import { isTypingTarget } from '@openheaders/ui/shared/keyboard';
import { beforeEach, describe, expect, it } from 'vitest';

function mount(html: string): Element {
  document.body.innerHTML = html;
  return document.body.querySelector('[data-target]') as Element;
}

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('a typing target', () => {
  it('is a form control that takes the keyboard', () => {
    expect(isTypingTarget(mount('<input data-target />'))).toBe(true);
    expect(isTypingTarget(mount('<textarea data-target></textarea>'))).toBe(true);
    expect(isTypingTarget(mount('<select data-target></select>'))).toBe(true);
  });

  it('is the plain element a code editor keeps the focus on', () => {
    const focused = mount('<div class="monaco-editor"><div class="native-edit-context" data-target></div></div>');
    expect(isTypingTarget(focused)).toBe(true);
  });

  it('is an element the page made editable', () => {
    const editable = mount('<div contenteditable="true" data-target></div>');
    // The browser's own answer, stood in: the test's document gives none.
    Object.defineProperty(editable, 'isContentEditable', { value: true });
    expect(isTypingTarget(editable)).toBe(true);
  });

  it('is not a button, a row, or nothing', () => {
    expect(isTypingTarget(mount('<button data-target></button>'))).toBe(false);
    expect(isTypingTarget(mount('<div tabindex="0" data-target></div>'))).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});
