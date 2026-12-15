/**
 * Test helper — a form's fields found by test id and driven as a person
 * drives them: a text field's own element, and a pick from a select's
 * open list. The library hangs a test id on a wrapper of some fields
 * and on the field itself of others; these find it either way.
 */

import { fireEvent, screen } from '@testing-library/react';

const OPTION = '.ant-select-item-option-content';

export function fieldAt(testId: string): HTMLInputElement {
  const found = screen.getByTestId(testId);
  const input = found instanceof HTMLInputElement ? found : found.querySelector('input');
  if (!(input instanceof HTMLInputElement)) throw new Error(`no field at ${testId}`);
  return input;
}

/** Opens the select at a test id and waits for one of its options. */
export async function openSelectAt(testId: string, anOption: string): Promise<void> {
  const found = screen.getByTestId(testId);
  const picker = found.closest('.ant-select') ?? found;
  fireEvent.mouseDown(picker.querySelector('.ant-select-selector') ?? picker);
  await screen.findByText(anOption, { selector: OPTION });
}

export async function pickOptionAt(testId: string, option: string): Promise<void> {
  await openSelectAt(testId, option);
  fireEvent.click(screen.getByText(option, { selector: OPTION }));
}

/** The options an open select offers, in order. */
export function optionsOffered(): string[] {
  return [...document.querySelectorAll(OPTION)].map((option) => option.textContent ?? '');
}
