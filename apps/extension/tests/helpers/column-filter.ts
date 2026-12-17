/**
 * A column's filter on an Administration list, as a reader uses it: its
 * funnel pressed open, the values its menu offers with their counts,
 * and a press on one. The menu closes on a second press of the funnel.
 */

import { fireEvent, screen } from '@testing-library/react';

export function funnel(column: string): HTMLElement {
  return screen.getByTestId(`server-admin-filter-${column}`);
}

/** The values the open menu offers, each with its count: "Connected 1". */
export function valuesOffered(column: string): string[] {
  return screen
    .getAllByTestId(new RegExp(`^server-admin-filter-${column}-value-`))
    .map((item) => Array.from(item.querySelectorAll('span span'), (part) => part.textContent ?? ''))
    .map((parts) =>
      parts
        .filter((part) => part !== '')
        .slice(-2)
        .join(' '),
    );
}

/** Opens a column's menu and presses the values named, then closes it. */
export function pickValues(column: string, ...values: string[]): void {
  fireEvent.click(funnel(column));
  for (const value of values) fireEvent.click(screen.getByTestId(`server-admin-filter-${column}-value-${value}`));
  fireEvent.click(funnel(column));
}
