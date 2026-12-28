/**
 * How the Mocks list is read: what its search finds, and the order a
 * press on each column's head puts the lines in. A line whose address
 * is not said to this reader, and one that names no person, stand after
 * every line that has one.
 */

import type { Translate } from '@openheaders/ui/context/LocaleContext';
import { compareNames } from '../compare-names';
import { type MockLine, valuesByName } from './mock-line';

/** The lines whose mock, workspace or address holds the words typed. */
export function searchLines(lines: readonly MockLine[], query: string): readonly MockLine[] {
  const sought = query.trim().toLocaleLowerCase();
  if (sought === '') return lines;
  return lines.filter((line) =>
    [line.mock.name, line.workspace.name, line.mock.address ?? ''].join('\n').toLocaleLowerCase().includes(sought),
  );
}

export function compareMock(a: MockLine, b: MockLine, locale: string): number {
  return compareNames(a.mock.name, b.mock.name, locale);
}

export function compareWorkspace(a: MockLine, b: MockLine, locale: string): number {
  return compareNames(a.workspace.name, b.workspace.name, locale);
}

export function compareAddress(a: MockLine, b: MockLine, locale: string): number {
  return compareNames(a.mock.address ?? null, b.mock.address ?? null, locale);
}

export function compareValuesBy(a: MockLine, b: MockLine, t: Translate, locale: string): number {
  return compareNames(valuesByName(a, t), valuesByName(b, t), locale);
}

/** The longest running first: what was started and forgotten heads the list. */
export function compareStarted(a: MockLine, b: MockLine): number {
  return a.mock.startedAt - b.mock.startedAt;
}

/** The fewest calls first: a mock nothing calls is the first to stop. */
export function compareCalls(a: MockLine, b: MockLine): number {
  return a.mock.calls - b.mock.calls;
}
