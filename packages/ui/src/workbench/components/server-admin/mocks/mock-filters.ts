/**
 * What the Mocks columns filter by: the workspace a mock belongs to,
 * the person whose values it answers with, and when it was started. The
 * keys are the table's columns'. A workspace and a person lead with the
 * mark their column draws them with (`filter-marks`).
 */

import type { Translate } from '@openheaders/ui/context/LocaleContext';
import { compareNames } from '../compare-names';
import { personMark, workspaceMark } from '../filter-marks';
import type { FilterValue, ListFilters } from '../list-filter';
import { momentFilter } from '../moment-filter';
import { isDeactivated, isServiceAccount } from '../users/user-facts';
import { type MockLine, valuesByName } from './mock-line';

function workspacesOffered(lines: readonly MockLine[], locale: string): FilterValue[] {
  const held = new Map(lines.map((line) => [line.workspace.id, line.workspace]));
  return [...held.values()]
    .sort((a, b) => compareNames(a.name, b.name, locale))
    .map((workspace) => ({ value: workspace.id, label: workspace.name, mark: workspaceMark(workspace) }));
}

function peopleOffered(lines: readonly MockLine[], t: Translate, locale: string): FilterValue[] {
  const named = new Map<string, MockLine>();
  for (const line of lines) if (line.mock.valuesBy !== undefined) named.set(line.mock.valuesBy.userId, line);
  return [...named]
    .map(([value, line]) => {
      const label = valuesByName(line, t) ?? value;
      const { user } = line;
      return {
        value,
        label,
        mark: personMark({
          userId: value,
          name: user?.displayName ?? label,
          service: user !== undefined && isServiceAccount(user),
          deactivated: user !== undefined && isDeactivated(user),
        }),
      };
    })
    .sort((a, b) => compareNames(a.label, b.label, locale));
}

/** `lines` is the whole list: a value picked keeps its name when its last line leaves what a search found. */
export function mockFilters(
  lines: readonly MockLine[],
  now: number,
  t: Translate,
  locale: string,
): ListFilters<MockLine> {
  return {
    workspace: { values: workspacesOffered(lines, locale), has: (line, value) => line.workspace.id === value },
    valuesBy: {
      values: peopleOffered(lines, t, locale),
      has: (line, value) => line.mock.valuesBy?.userId === value,
    },
    started: momentFilter((line) => line.mock.startedAt, now, t),
  };
}
