/**
 * mock-draft — what a mock's editor holds between saves, the rows a
 * press adds, and what the editor says about a row as it stands.
 *
 * The draft is the mock's own stored shape: a route, an answer and a
 * "when" row of a kind this build does not know stay in it as they
 * came and are written back whole.
 */

import { mockForKey } from '@openheaders/core/mock';
import { isValidMockKey, isValidMockPort } from '@openheaders/core/schemas';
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
  routes: MockRoute[];
}

export function draftFromMock(mock: Mock): MockDraft {
  return { key: mock.key, port: mock.port, routes: mock.routes };
}

/** Key-order-insensitive: a stored mock comes back with its keys sorted, a draft keeps the order it was built in. */
export function draftFingerprint(draft: MockDraft): string {
  return canonicalJson(draft);
}

function sameRoute(a: MockRoute, b: MockRoute): boolean {
  return a === b || canonicalJson(a) === canonicalJson(b);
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

  return {
    key: draft.key === base.key ? saved.key : draft.key,
    port: draft.port === base.port ? saved.port : draft.port,
    routes,
  };
}

/** What the Settings tab edits. */
export type MockSettings = Pick<MockDraft, 'key' | 'port'>;

/**
 * The first of the key and the port the schema would refuse, or `null`
 * where both read. A save is held back over one: it would be refused
 * whole at the write.
 */
export function firstInvalidMockSetting(settings: MockSettings): keyof MockSettings | null {
  if (!isValidMockKey(settings.key)) return 'key';
  return isValidMockPort(settings.port) ? null : 'port';
}

/**
 * How a key stands among the workspace's other mocks: held by none; a
 * `duplicate`, where another mock answers to it; or `shared`, where
 * this mock answers to it and another reads as the duplicate.
 */
export type KeyStanding = { is: 'alone' } | { is: 'duplicate' | 'shared'; other: Pick<Mock, 'uid' | 'name'> };

export function keyStanding(mocks: readonly Mock[], mockUid: string, key: string): KeyStanding {
  const other = mockForKey(
    mocks.filter((held) => held.uid !== mockUid),
    key,
  );
  if (other === null) return { is: 'alone' };
  return { is: other.uid < mockUid ? 'duplicate' : 'shared', other };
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
