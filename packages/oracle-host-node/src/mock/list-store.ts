/**
 * One store a running mock (the mocks plan — ruling 3): a list a list
 * route, in memory, started from the route's seed rows.
 *
 * A row is found by its `id`, compared as text — a path names a row by
 * text, whether the row writes its id as text or as a number. A row
 * added without an id is given the next number: one more than the
 * highest numeric id the list has held, written as the seed rows write
 * theirs. A number once given is not given again, so a removed row's id
 * never comes back on another row.
 *
 * The store is bounded: a write that would take it past its cap is
 * refused and changes nothing.
 */

import type { JsonObject, JsonValue, ListMockRoute } from '@openheaders/core/types';

export type ListWriteRefusal = 'id-taken' | 'no-row' | 'store-full';

export type ListWrite = { ok: true; row: JsonObject } | { ok: false; reason: ListWriteRefusal };

export interface MockListState {
  routeUid: string;
  rows: JsonValue[];
}

export interface MockListStore {
  /** Start every list from its seed rows — what Start and Clear do. */
  seed(routes: readonly ListMockRoute[]): void;
  /** Keep the rows of the lists still there, seed the new ones, drop the rest — what Update does. */
  adopt(routes: readonly ListMockRoute[]): void;
  rows(routeUid: string): JsonValue[];
  row(routeUid: string, id: string): JsonObject | null;
  add(routeUid: string, row: JsonObject): ListWrite;
  replace(routeUid: string, id: string, row: JsonObject): ListWrite;
  merge(routeUid: string, id: string, patch: JsonObject): ListWrite;
  remove(routeUid: string, id: string): boolean;
  state(): MockListState[];
}

interface HeldRow {
  value: JsonValue;
  bytes: number;
}

interface HeldList {
  rows: HeldRow[];
  highestId: number;
  idsAsText: boolean;
}

function isJsonObject(value: JsonValue): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function idText(value: JsonValue | undefined): string | null {
  if (typeof value === 'string') return value;
  return typeof value === 'number' ? String(value) : null;
}

function numericId(value: JsonValue | undefined): number | null {
  if (typeof value === 'number') return Number.isSafeInteger(value) && value >= 0 ? value : null;
  return typeof value === 'string' && /^\d{1,15}$/.test(value) ? Number(value) : null;
}

function held(value: JsonValue): HeldRow {
  return { value, bytes: Buffer.byteLength(JSON.stringify(value)) };
}

function parseSeedRows(text: string): JsonValue[] {
  try {
    const parsed: JsonValue = JSON.parse(text);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function seeded(route: ListMockRoute): HeldList {
  const rows = parseSeedRows(route.seedRows);
  let highestId = 0;
  let idsAsText: boolean | null = null;
  for (const row of rows) {
    const id = isJsonObject(row) ? row.id : undefined;
    const n = numericId(id);
    if (n === null) continue;
    highestId = Math.max(highestId, n);
    idsAsText ??= typeof id === 'string';
  }
  return { rows: rows.map(held), highestId, idsAsText: idsAsText ?? false };
}

function withoutId(row: JsonObject): JsonObject {
  const { id: _id, ...rest } = row;
  return rest;
}

export function createMockListStore(capBytes: number): MockListStore {
  let lists = new Map<string, HeldList>();

  function size(): number {
    let total = 0;
    for (const list of lists.values()) for (const row of list.rows) total += row.bytes;
    return total;
  }

  function indexOf(list: HeldList, id: string): number {
    return list.rows.findIndex((row) => isJsonObject(row.value) && idText(row.value.id) === id);
  }

  function find(routeUid: string, id: string): { list: HeldList; index: number; row: JsonObject } | null {
    const list = lists.get(routeUid);
    if (list === undefined) return null;
    const index = indexOf(list, id);
    const value = list.rows[index]?.value;
    return value !== undefined && isJsonObject(value) ? { list, index, row: value } : null;
  }

  /** Put `next` at `index`, or last when `index` is past the end — unless the store would pass its cap. */
  function put(list: HeldList, index: number, next: JsonObject): ListWrite {
    const row = held(next);
    if (size() - (list.rows[index]?.bytes ?? 0) + row.bytes > capBytes) return { ok: false, reason: 'store-full' };
    list.rows[index] = row;
    return { ok: true, row: next };
  }

  return {
    seed(routes) {
      lists = new Map(routes.map((route) => [route.uid, seeded(route)]));
    },
    adopt(routes) {
      lists = new Map(routes.map((route) => [route.uid, lists.get(route.uid) ?? seeded(route)]));
    },
    rows(routeUid) {
      return lists.get(routeUid)?.rows.map((row) => row.value) ?? [];
    },
    row(routeUid, id) {
      return find(routeUid, id)?.row ?? null;
    },
    add(routeUid, row) {
      const list = lists.get(routeUid);
      if (list === undefined) return { ok: false, reason: 'no-row' };
      const given = idText(row.id);
      if (given !== null && indexOf(list, given) !== -1) return { ok: false, reason: 'id-taken' };
      const next = list.highestId + 1;
      const written = put(
        list,
        list.rows.length,
        given === null ? { id: list.idsAsText ? String(next) : next, ...withoutId(row) } : row,
      );
      if (written.ok) list.highestId = Math.max(list.highestId, numericId(written.row.id) ?? 0);
      return written;
    },
    replace(routeUid, id, row) {
      const found = find(routeUid, id);
      if (found === null) return { ok: false, reason: 'no-row' };
      return put(found.list, found.index, { id: found.row.id, ...withoutId(row) });
    },
    merge(routeUid, id, patch) {
      const found = find(routeUid, id);
      if (found === null) return { ok: false, reason: 'no-row' };
      return put(found.list, found.index, { ...found.row, ...patch, id: found.row.id });
    },
    remove(routeUid, id) {
      const found = find(routeUid, id);
      if (found === null) return false;
      found.list.rows.splice(found.index, 1);
      return true;
    },
    state() {
      return [...lists].map(([routeUid, list]) => ({ routeUid, rows: list.rows.map((row) => row.value) }));
    },
  };
}
