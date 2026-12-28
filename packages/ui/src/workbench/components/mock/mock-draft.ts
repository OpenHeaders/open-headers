/**
 * mock-draft — what a mock's editor holds between saves, what it tells
 * of where another surface saved over one of its changes, the rows a
 * press adds, and what the editor says about a row as it stands.
 *
 * The draft is the mock's own stored shape: a route, an answer and a
 * "when" row of a kind this build does not know stay in it as they
 * came and are written back whole.
 */

import { mockOriginOf } from '@openheaders/core/mock';
import { canonicalJson } from '@openheaders/core/sync';
import type {
  AnswersMockRoute,
  FixedMockAnswer,
  KnownMockWhenRow,
  ListMockRoute,
  Mock,
  MockRoute,
} from '@openheaders/core/types';
import { generateUid } from '@openheaders/core/utils';

export interface MockDraft {
  key: string;
  port: number;
  /** The pages the mock names, one value: the list as it stands. */
  allowedOrigins: string[];
  /**
   * The reference of the key the mock asks of its callers; absent where
   * it asks none. Empty while a key is asked and no secret is picked —
   * a draft that does not save.
   */
  callerKey?: string;
  routes: MockRoute[];
}

/** A draft of these fields, the caller key left out where none is asked. */
function draftOf(
  key: string,
  port: number,
  allowedOrigins: string[],
  callerKey: string | undefined,
  routes: MockRoute[],
): MockDraft {
  return { key, port, allowedOrigins, ...(callerKey !== undefined ? { callerKey } : {}), routes };
}

export function draftFromMock(mock: Mock): MockDraft {
  return draftOf(mock.key, mock.port, mock.allowedOrigins, mock.callerKey, mock.routes);
}

/** The mock as a draft's save would leave it — the caller key gone where the draft asks none. */
export function mockWithDraft(mock: Mock, draft: MockDraft): Mock {
  const { schemaVersion, uid, path, name } = mock;
  return { schemaVersion, uid, path, name, ...draft };
}

/** Key-order-insensitive: a stored mock comes back with its keys sorted, a draft keeps the order it was built in. */
export function draftFingerprint(draft: MockDraft): string {
  return canonicalJson(draft);
}

function sameRoute(a: MockRoute, b: MockRoute): boolean {
  return a === b || canonicalJson(a) === canonicalJson(b);
}

/** Whether two lists of pages are one value: the same pages in the same order. */
export function sameOrigins(a: readonly string[], b: readonly string[]): boolean {
  return a === b || (a.length === b.length && a.every((origin, i) => origin === b[i]));
}

/** `rows` with each of `added` set after the row it follows in `order` — first where it follows none. */
function standAfter(rows: readonly MockRoute[], added: readonly MockRoute[], order: readonly MockRoute[]): MockRoute[] {
  const out = [...rows];
  for (const route of added) {
    const before = order[order.findIndex((held) => held.uid === route.uid) - 1];
    const at = before === undefined ? -1 : out.findIndex((held) => held.uid === before.uid);
    out.splice(at + 1, 0, route);
  }
  return out;
}

/**
 * Bring a draft up to what is saved now, keeping what the draft
 * changed. `base` is what the draft was last held against, `saved` what
 * another surface has saved since.
 *
 * The grain is the write's: a field of the mock, a whole route. A field
 * or a route the draft left as `base` had it takes the saved one — a
 * route saved elsewhere appears, one removed elsewhere goes; a field or
 * a route the draft changed stays the draft's, and its save is the
 * later write. The routes stand in the saved order unless the draft
 * moved one; then in the draft's, with a route saved elsewhere last.
 */
export function rebaseDraft(base: MockDraft, draft: MockDraft, saved: MockDraft): MockDraft {
  const baseByUid = new Map(base.routes.map((route) => [route.uid, route]));
  const draftByUid = new Map(draft.routes.map((route) => [route.uid, route]));
  const savedByUid = new Map(saved.routes.map((route) => [route.uid, route]));
  const touched = (route: MockRoute) => {
    const was = baseByUid.get(route.uid);
    return was === undefined || !sameRoute(was, route);
  };

  // Each route of the draft as it stands after the rebase: the saved one where the draft did not touch it.
  const kept = draft.routes.flatMap((route) => {
    if (touched(route)) return [route];
    const now = savedByUid.get(route.uid);
    return now === undefined ? [] : [now];
  });
  const keptByUid = new Map(kept.map((route) => [route.uid, route]));
  // Saved elsewhere since: never in the base, so never removed by the draft.
  const arrived = saved.routes.filter((route) => !baseByUid.has(route.uid) && !draftByUid.has(route.uid));

  const stayed = base.routes.filter((route) => draftByUid.has(route.uid)).map((route) => route.uid);
  const standing = draft.routes.filter((route) => baseByUid.has(route.uid)).map((route) => route.uid);
  const moved = stayed.some((uid, i) => uid !== standing[i]);

  let routes: MockRoute[];
  if (moved) {
    routes = [...kept, ...arrived];
  } else {
    const inSavedOrder = saved.routes.flatMap((route) => {
      if (keptByUid.has(route.uid)) return [keptByUid.get(route.uid) ?? route];
      return baseByUid.has(route.uid) ? [] : [route];
    });
    const placed = new Set(inSavedOrder.map((route) => route.uid));
    routes = standAfter(
      inSavedOrder,
      kept.filter((route) => !placed.has(route.uid)),
      draft.routes,
    );
  }

  return draftOf(
    draft.key === base.key ? saved.key : draft.key,
    draft.port === base.port ? saved.port : draft.port,
    sameOrigins(draft.allowedOrigins, base.allowedOrigins) ? saved.allowedOrigins : draft.allowedOrigins,
    draft.callerKey === base.callerKey ? saved.callerKey : draft.callerKey,
    routes,
  );
}

/**
 * What the draft changed and another surface saved since: the key, the
 * port, the pages, the caller key and each route, as each stood when
 * the draft's change began. The draft keeps its own — its save is the
 * later write — and these are what the editor tells of until the person
 * picks, or saves.
 */
export interface DraftConflicts {
  key?: string;
  port?: number;
  allowedOrigins?: string[];
  /** `null` where the mock asked no key when the draft's change began. */
  callerKey?: string | null;
  /** By uid. A route here that the saved mock lacks was removed elsewhere. */
  routes: Readonly<Record<string, MockRoute>>;
}

export const NO_CONFLICTS: DraftConflicts = { routes: {} };

export function conflictCount(conflicts: DraftConflicts): number {
  return (
    (conflicts.key === undefined ? 0 : 1) +
    (conflicts.port === undefined ? 0 : 1) +
    (conflicts.allowedOrigins === undefined ? 0 : 1) +
    (conflicts.callerKey === undefined ? 0 : 1) +
    Object.keys(conflicts.routes).length
  );
}

/**
 * The conflicts that still stand: one ends where the draft and the
 * saved mock have come to agree, and a route's where the draft no
 * longer holds the route.
 */
export function standingConflicts(held: DraftConflicts, draft: MockDraft, saved: MockDraft): DraftConflicts {
  const savedByUid = new Map(saved.routes.map((route) => [route.uid, route]));
  const routes: Record<string, MockRoute> = {};
  for (const mine of draft.routes) {
    const was = held.routes[mine.uid];
    if (was === undefined) continue;
    const now = savedByUid.get(mine.uid);
    if (now === undefined || !sameRoute(mine, now)) routes[mine.uid] = was;
  }
  return {
    ...(held.key !== undefined && draft.key !== saved.key ? { key: held.key } : {}),
    ...(held.port !== undefined && draft.port !== saved.port ? { port: held.port } : {}),
    ...(held.allowedOrigins !== undefined && !sameOrigins(draft.allowedOrigins, saved.allowedOrigins)
      ? { allowedOrigins: held.allowedOrigins }
      : {}),
    ...(held.callerKey !== undefined && draft.callerKey !== saved.callerKey ? { callerKey: held.callerKey } : {}),
    routes,
  };
}

/**
 * The conflicts once another surface has saved: those that still stand,
 * and each field and route the draft had changed from `base` that
 * `saved` now holds otherwise, or lacks. One already held keeps what it
 * first began on. A route the draft removed is no conflict: its removal
 * is the later write. Read before the draft is rebased, against the
 * same `base`.
 */
export function conflictsAfter(
  held: DraftConflicts,
  base: MockDraft,
  draft: MockDraft,
  saved: MockDraft,
): DraftConflicts {
  const standing = standingConflicts(held, draft, saved);
  const draftByUid = new Map(draft.routes.map((route) => [route.uid, route]));
  const savedByUid = new Map(saved.routes.map((route) => [route.uid, route]));
  const routes: Record<string, MockRoute> = { ...standing.routes };
  for (const was of base.routes) {
    if (routes[was.uid] !== undefined) continue;
    const mine = draftByUid.get(was.uid);
    if (mine === undefined || sameRoute(mine, was)) continue;
    const now = savedByUid.get(was.uid);
    if (now !== undefined && (sameRoute(now, was) || sameRoute(now, mine))) continue;
    routes[was.uid] = was;
  }
  const crossed = <T>(was: T, mine: T, now: T, same: (a: T, b: T) => boolean = Object.is) =>
    !same(mine, was) && !same(now, was) && !same(mine, now);
  return {
    ...(standing.key !== undefined
      ? { key: standing.key }
      : crossed(base.key, draft.key, saved.key)
        ? { key: base.key }
        : {}),
    ...(standing.port !== undefined
      ? { port: standing.port }
      : crossed(base.port, draft.port, saved.port)
        ? { port: base.port }
        : {}),
    ...(standing.allowedOrigins !== undefined
      ? { allowedOrigins: standing.allowedOrigins }
      : crossed(base.allowedOrigins, draft.allowedOrigins, saved.allowedOrigins, sameOrigins)
        ? { allowedOrigins: base.allowedOrigins }
        : {}),
    ...(standing.callerKey !== undefined
      ? { callerKey: standing.callerKey }
      : crossed(base.callerKey, draft.callerKey, saved.callerKey)
        ? { callerKey: base.callerKey ?? null }
        : {}),
    routes,
  };
}

/** The draft with each conflict taken as saved: the field, the route in its place — gone where it was removed. */
export function draftWithSaved(conflicts: DraftConflicts, draft: MockDraft, saved: MockDraft): MockDraft {
  const savedByUid = new Map(saved.routes.map((route) => [route.uid, route]));
  return draftOf(
    conflicts.key === undefined ? draft.key : saved.key,
    conflicts.port === undefined ? draft.port : saved.port,
    conflicts.allowedOrigins === undefined ? draft.allowedOrigins : saved.allowedOrigins,
    conflicts.callerKey === undefined ? draft.callerKey : saved.callerKey,
    draft.routes.flatMap((route) => {
      if (conflicts.routes[route.uid] === undefined) return [route];
      const now = savedByUid.get(route.uid);
      return now === undefined ? [] : [now];
    }),
  );
}

/**
 * What the draft's changes were made over: the saved mock with each
 * conflict put back as it stood when the draft's change began — a route
 * removed elsewhere after the route before it in the draft.
 */
export function draftAncestor(conflicts: DraftConflicts, draft: MockDraft, saved: MockDraft): MockDraft {
  const savedUids = new Set(saved.routes.map((route) => route.uid));
  return draftOf(
    conflicts.key ?? saved.key,
    conflicts.port ?? saved.port,
    conflicts.allowedOrigins ?? saved.allowedOrigins,
    conflicts.callerKey === undefined ? saved.callerKey : (conflicts.callerKey ?? undefined),
    standAfter(
      saved.routes.map((route) => conflicts.routes[route.uid] ?? route),
      draft.routes.flatMap((route) => {
        const was = conflicts.routes[route.uid];
        return was === undefined || savedUids.has(route.uid) ? [] : [was];
      }),
      draft.routes,
    ),
  );
}

/** What the Settings tab edits. */
export type MockSettings = Pick<MockDraft, 'port' | 'allowedOrigins' | 'callerKey'>;

/** A draft with the Settings tab's fields as they now stand. */
export function draftWithSettings(draft: MockDraft, settings: MockSettings): MockDraft {
  return draftOf(draft.key, settings.port, settings.allowedOrigins, settings.callerKey, draft.routes);
}

/**
 * The pages a person wrote, as a mock names them: each as a browser
 * sends it, once. `refused` is the last entry that names no page — it
 * is left out, and the row says so.
 */
export function namedOrigins(entries: readonly string[]): { origins: string[]; refused: string | null } {
  const origins: string[] = [];
  let refused: string | null = null;
  for (const entry of entries) {
    const origin = mockOriginOf(entry);
    if (origin === null) refused = entry;
    else if (!origins.includes(origin)) origins.push(origin);
  }
  return { origins, refused };
}

export function newAnswer(): FixedMockAnswer {
  return { uid: generateUid(), name: '', when: [], status: 200, headers: [], body: '' };
}

export function newAnswersRoute(): AnswersMockRoute {
  return { uid: generateUid(), kind: 'answers', method: 'GET', path: '/', answers: [newAnswer()] };
}

export function newListRoute(): ListMockRoute {
  return { uid: generateUid(), kind: 'list', path: '/', seedRows: '[]' };
}

/** A new "when" row: a header that must be there, its name still to write. */
export function newWhenRow(): KnownMockWhenRow {
  return { kind: 'exists', uid: generateUid(), of: 'headers.' };
}

/** The same row under another comparison: what it reads is kept, and its value or pattern where both have one. */
export function whenRowWithKind(row: KnownMockWhenRow, kind: KnownMockWhenRow['kind']): KnownMockWhenRow {
  const { uid, of } = row;
  if (kind === 'exists') return { kind, uid, of };
  if (kind === 'equals') return { kind, uid, of, value: row.kind === 'equals' ? row.value : '' };
  return { kind, uid, of, pattern: row.kind === 'matches' ? row.pattern : '' };
}

/** Whether a list's seed rows read as a JSON list — text that does not starts the list empty. */
export function seedRowsAreList(text: string): boolean {
  try {
    return Array.isArray(JSON.parse(text));
  } catch {
    return false;
  }
}

/** Whether a "matches" row's pattern compiles — one that does not never holds. */
export function patternCompiles(pattern: string): boolean {
  try {
    new RegExp(pattern);
    return true;
  } catch {
    return false;
  }
}

const HTTP_TOKEN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Why the place leaves a header row out of an answer, where it does. */
export type HeaderLeftOut = 'length' | 'name';

/**
 * A header the place running the mock leaves out: it sets an answer's
 * length itself, and no answer carries a name that is not a header
 * name. A name written with a reference is read once it is resolved.
 */
export function headerLeftOut(name: string): HeaderLeftOut | null {
  const trimmed = name.trim();
  if (trimmed === '' || trimmed.includes('{{')) return null;
  const folded = trimmed.toLowerCase();
  if (folded === 'content-length' || folded === 'transfer-encoding') return 'length';
  return HTTP_TOKEN.test(trimmed) ? null : 'name';
}
