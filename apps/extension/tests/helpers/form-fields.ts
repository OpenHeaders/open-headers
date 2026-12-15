/**
 * Test helper — a form's text field found by test id. The library hangs
 * a test id on a wrapper of some fields and on the field itself of
 * others; this finds it either way.
 */

import { screen } from '@testing-library/react';

export function fieldAt(testId: string): HTMLInputElement {
  const found = screen.getByTestId(testId);
  const input = found instanceof HTMLInputElement ? found : found.querySelector('input');
  if (!(input instanceof HTMLInputElement)) throw new Error(`no field at ${testId}`);
  return input;
}
