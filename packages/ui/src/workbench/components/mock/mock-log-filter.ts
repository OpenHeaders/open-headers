/**
 * What narrows a mock's Log (the mocks plan, ruling 40): the text its
 * path box holds, and what its menus picked — methods, statuses, a span
 * of time, header names. A call is listed while its path holds the text
 * and every menu holds it; a menu with nothing picked holds every call.
 * A header's name holds the calls that carried it, whatever its value.
 *
 * The menus read as the Administration lists' do (`list-filter`): each
 * offers what the log holds, with how many calls it would list beside
 * the box and the other menus. The spans of time overlap, so one is
 * picked at a time. Pure: the bar, the tab and their suite derive from
 * here.
 */

import type { MockCallRowWire } from '@openheaders/core/bridge';
import type { MessageKey } from '@openheaders/i18n';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import { HTTP_METHODS } from '../rule/condition-types';
import {
  type FilterPicks,
  type ListFilter,
  type ListFilters,
  narrowRows,
  type OfferedValue,
  offeredValues,
} from '../server-admin/list-filter';

export type MockLogMenu = 'method' | 'status' | 'time' | 'header';

/** The menus, in the bar's order. */
export const MOCK_LOG_MENUS: readonly MockLogMenu[] = ['method', 'status', 'time', 'header'];

export interface MockLogFilter {
  /** What the path box holds, as typed. */
  path: string;
  /** Menu → the values picked there. */
  picks: FilterPicks;
}

export const NO_LOG_FILTER: MockLogFilter = { path: '', picks: {} };

const SPANS: ReadonlyArray<{ span: string; ms: number; label: MessageKey }> = [
  { span: 'minute', ms: 60_000, label: 'workbench.editors.mock.log.filter.lastMinute' },
  { span: 'five', ms: 300_000, label: 'workbench.editors.mock.log.filter.last5Minutes' },
  { span: 'hour', ms: 3_600_000, label: 'workbench.editors.mock.log.filter.lastHour' },
];

const picksOf = (filter: MockLogFilter, menu: MockLogMenu): readonly string[] => filter.picks[menu] ?? [];

const textOf = (filter: MockLogFilter): string => filter.path.trim().toLowerCase();

/** Whether anything narrows the Log. */
export function isLogFiltered(filter: MockLogFilter): boolean {
  return textOf(filter) !== '' || MOCK_LOG_MENUS.some((menu) => picksOf(filter, menu).length > 0);
}

/** Whether a span of time is picked: what the Log lists then changes as the clock runs. */
export function isLogFilteredByTime(filter: MockLogFilter): boolean {
  return picksOf(filter, 'time').length > 0;
}

/** The methods to offer: the usual ones in their usual order, then any other by name. */
function methodValues(calls: readonly MockCallRowWire[], picked: readonly string[]): string[] {
  const held = new Set([...calls.map((row) => row.method), ...picked]);
  const usual = HTTP_METHODS.filter((method) => held.has(method));
  const others = [...held].filter((method) => !HTTP_METHODS.includes(method)).sort();
  return [...usual, ...others];
}

/** The statuses to offer, rising. */
function statusValues(calls: readonly MockCallRowWire[], picked: readonly string[]): string[] {
  const held = new Set([...calls.map((row) => String(row.status)), ...picked]);
  return [...held].sort((a, b) => Number(a) - Number(b));
}

/** The header names to offer, by name. None from a place that sends none. */
function headerValues(calls: readonly MockCallRowWire[], picked: readonly string[]): string[] {
  const held = new Set(picked);
  for (const row of calls) {
    for (const name of row.headerNames ?? []) held.add(name);
  }
  return [...held].sort();
}

function menuFilters(
  calls: readonly MockCallRowWire[],
  filter: MockLogFilter,
  now: number,
  t: Translate,
): ListFilters<MockCallRowWire> {
  const method: ListFilter<MockCallRowWire> = {
    values: methodValues(calls, picksOf(filter, 'method')).map((value) => ({ value, label: value })),
    has: (row, value) => row.method === value,
  };
  const status: ListFilter<MockCallRowWire> = {
    values: statusValues(calls, picksOf(filter, 'status')).map((value) => ({ value, label: value })),
    has: (row, value) => String(row.status) === value,
  };
  const time: ListFilter<MockCallRowWire> = {
    single: true,
    values: SPANS.map(({ span, label }) => ({ value: span, label: t(label) })),
    has: (row, value) => {
      const span = SPANS.find((each) => each.span === value);
      return span !== undefined && now - row.at <= span.ms;
    },
  };
  const header: ListFilter<MockCallRowWire> = {
    values: headerValues(calls, picksOf(filter, 'header')).map((value) => ({ value, label: value })),
    has: (row, value) => row.headerNames?.includes(value) === true,
  };
  return { method, status, time, header };
}

export interface NarrowedMockLog {
  /** The calls to list, in the order given. */
  shown: readonly MockCallRowWire[];
  /** Whether a menu picks one value at a time. */
  single(menu: MockLogMenu): boolean;
  /** Whether a menu has a value to offer: one the log holds, or one picked that can be let go. */
  offers(menu: MockLogMenu): boolean;
  /** A value as its menu words it. */
  labelOf(menu: MockLogMenu, value: string): string;
  /** A menu's values, counted when asked, so the Log pays for it while a menu is open alone. */
  offered(menu: MockLogMenu): readonly OfferedValue[];
}

/** The Log under its filter at `now`: the calls it lists, and what each menu offers. */
export function narrowMockLog(
  calls: readonly MockCallRowWire[],
  filter: MockLogFilter,
  now: number,
  t: Translate,
): NarrowedMockLog {
  const text = textOf(filter);
  const found = text === '' ? calls : calls.filter((row) => row.path.toLowerCase().includes(text));
  const filters = menuFilters(calls, filter, now, t);
  return {
    shown: narrowRows(found, filters, filter.picks),
    single: (menu) => filters[menu].single === true,
    offers: (menu) =>
      picksOf(filter, menu).length > 0 ||
      filters[menu].values.some(({ value }) => calls.some((row) => filters[menu].has(row, value))),
    labelOf: (menu, value) => filters[menu].values.find((each) => each.value === value)?.label ?? value,
    offered: (menu) => offeredValues(calls, found, filters, filter.picks, menu),
  };
}
