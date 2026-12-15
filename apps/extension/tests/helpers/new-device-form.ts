/**
 * Test helper — the form both dialogs of the Paired devices page open
 * on, driven as a person drives it: a press on the tile of what is
 * being connected, and a press on the line of who it is for. `testId`
 * is the dialog's own (`server-admin-pair`, `server-admin-generate`).
 */

import { fireEvent, screen } from '@testing-library/react';

export function pickKind(testId: string, kind: 'extension' | 'desktop' | 'cli'): void {
  fireEvent.click(screen.getByTestId(`${testId}-kind-${kind}`));
}

/** `owner` is a user's id, or the value that stands for nobody. */
export function pickOwner(testId: string, owner: string): void {
  fireEvent.click(screen.getByTestId(`${testId}-owner-option-${owner}`));
}

function offered(prefix: string): string[] {
  return [...document.querySelectorAll(`[data-testid^="${prefix}"]`)].map((line) =>
    (line.getAttribute('data-testid') ?? '').slice(prefix.length),
  );
}

/** The kinds a dialog's tiles offer, in order. */
export function kindsOffered(testId: string): string[] {
  return offered(`${testId}-kind-`);
}

/** Who a dialog's open list offers, in order, each by the value its line picks. */
export function ownersOffered(testId: string): string[] {
  return offered(`${testId}-owner-option-`);
}
