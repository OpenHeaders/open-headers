/**
 * Mock schema — an address a request can dial, answered by the user's
 * own routes (the mocks plan).
 *
 * A mock is an ordinary entity: it syncs, goes to git and exists on
 * every host. It runs on the desktop app or on the workspace's server,
 * never in the browser. The place it runs at is handed the mock as it
 * is stored here, so every text below holds its `{{…}}` references
 * unresolved; a resolved value is never stored.
 *
 * What the stored text means, pinned by the pure functions in
 * `../mock`:
 *
 *   - `key` is stored with the mock and shown on no surface: a
 *     released build requires it. Two mocks of a workspace with one key
 *     (compared without case) may arrive by sync, an import or a pull;
 *     the one with the lowest uid answers to it.
 *   - `port` is the desktop app's. A server gives its own address.
 *   - Routes are tried by path: a literal segment before a path value
 *     (`/notes/archived` before `/notes/:id`), a tie by stored order.
 *   - A browser's preflight (OPTIONS) is answered by the runner itself,
 *     unless a route declares OPTIONS for that path.
 *   - A route's answers are tried in stored order; the first whose
 *     "when" holds is given. An answer with no "when" always holds, so
 *     an answer stored after it is never given.
 *   - A list route keeps a list in the running mock's store, started
 *     from `seedRows`: GET reads it and POST adds at its path; GET, PUT,
 *     PATCH and DELETE at `<path>/:id` read, change or remove one row.
 *
 * A tolerant reader ships first: a route, an answer or a "when" row
 * whose `kind` this build does not know is stored, synced and written
 * back whole — and never matches, is never given, never holds.
 */

import * as v from 'valibot';
import { MAX_PORT, MIN_UNPRIVILEGED_PORT } from '../utils/port';
import { RelativePathSchema, SchemaVersionSchema, UidSchema } from './common';
import { HttpMethodSchema, RequestHeaderSchema } from './request';

// ── The reference key ─────────────────────────────────────────────

/** The longest a key may be — one DNS label, so an address may carry it. */
export const MOCK_KEY_MAX_LENGTH = 63;

const MOCK_KEY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;

/**
 * The short name a request dials a mock by, separate from its title.
 * Letters, digits, hyphen and underscore, starting with a letter or a
 * digit. No word is reserved: nothing follows the key in a reference.
 */
export const MockKeySchema = v.pipe(
  v.string(),
  v.minLength(1),
  v.maxLength(MOCK_KEY_MAX_LENGTH),
  v.regex(
    MOCK_KEY_PATTERN,
    'Must start with a letter or a digit; only letters, digits, hyphens, and underscores are allowed.',
  ),
);

/** Whether a text reads as a key — shared with the editor, so its row and its save agree with the schema. */
export function isValidMockKey(value: string): boolean {
  return v.is(MockKeySchema, value);
}

// ── The address and who may call ──────────────────────────────────

/** The port a mock listens on at the desktop app. */
export const MockPortSchema = v.pipe(v.number(), v.integer(), v.minValue(MIN_UNPRIVILEGED_PORT), v.maxValue(MAX_PORT));

/** Whether a number is a port a mock may hold. */
export function isValidMockPort(value: number): boolean {
  return v.is(MockPortSchema, value);
}

/**
 * One origin a browser page may call the mock from, written as the
 * browser sends it in `Origin`: scheme, host and port, lower case, no
 * path and no trailing slash.
 */
export const MockOriginSchema = v.pipe(
  v.string(),
  v.regex(
    /^[a-z][a-z0-9+.-]*:\/\/[^\s/?#A-Z]+$/,
    'Must be an origin as a browser sends it, e.g. https://openheaders.io',
  ),
);

/**
 * The key a caller must send, as ONE reference to a vault secret. The
 * mock holds the reference; the value never enters it.
 */
export const MockCallerKeySchema = v.pipe(
  v.string(),
  v.regex(/^\{\{\s*vault\.[^{}]+\}\}$/, 'Must be one reference to a vault secret, e.g. {{vault.mockKey}}'),
);

// ── An answer ─────────────────────────────────────────────────────

/** The longest an answer may be held back. */
export const MAX_MOCK_DELAY_MS = 60_000;

/** A row's `kind`, where it has one. */
function kindOf(row: unknown): string | null {
  if (typeof row !== 'object' || row === null || !('kind' in row)) return null;
  return typeof row.kind === 'string' ? row.kind : null;
}

const UnknownKindSchema = v.pipe(v.string(), v.minLength(1));

/**
 * A "when" row this build knows: one value of the call — named as
 * `{{call.…}}` names it, without the namespace — and what it is held
 * to. `value` is a template; `pattern` is a JavaScript `RegExp` source
 * taken as written. A value the call does not carry holds no row.
 */
export const KnownMockWhenRowSchema = v.variant('kind', [
  v.object({ kind: v.literal('exists'), uid: UidSchema, of: v.string() }),
  v.object({ kind: v.literal('equals'), uid: UidSchema, of: v.string(), value: v.string() }),
  v.object({ kind: v.literal('matches'), uid: UidSchema, of: v.string(), pattern: v.string() }),
]);

export const MOCK_WHEN_KINDS = ['exists', 'equals', 'matches'] as const;

/** A "when" row of a kind this build does not know — kept whole, never holds. */
export const UnknownMockWhenRowSchema = v.looseObject({ uid: UidSchema, kind: UnknownKindSchema });

/** Whether a "when" row names a kind this build does not know. */
export function hasUnknownWhenKind(row: unknown): boolean {
  const kind = kindOf(row);
  return kind === null || !MOCK_WHEN_KINDS.some((known) => known === kind);
}

export const MockWhenRowSchema = v.lazy((row) =>
  hasUnknownWhenKind(row) ? UnknownMockWhenRowSchema : KnownMockWhenRowSchema,
);

const MockStatusSchema = v.pipe(v.number(), v.integer(), v.minValue(200), v.maxValue(599));

/** Whether a number is a status an answer may hold. */
export function isValidMockStatus(value: number): boolean {
  return v.is(MockStatusSchema, value);
}

/**
 * A fixed answer — an answer with no `kind`. `when` rows must all hold;
 * none means the answer always holds. `headers` and `body` are text
 * with `{{…}}` references, `{{call.…}}` among them.
 */
export const FixedMockAnswerSchema = v.object({
  uid: UidSchema,
  name: v.string(),
  when: v.array(MockWhenRowSchema),
  status: MockStatusSchema,
  headers: v.array(RequestHeaderSchema),
  body: v.string(),
  delayMs: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(MAX_MOCK_DELAY_MS))),
});

/** An answer of a kind this build does not know — kept whole, never given. */
export const UnknownMockAnswerSchema = v.looseObject({ uid: UidSchema, kind: UnknownKindSchema });

/** Whether an answer names a kind — every kind is one this build does not know. */
export function hasUnknownAnswerKind(answer: unknown): boolean {
  return kindOf(answer) !== null;
}

export const MockAnswerSchema = v.lazy((answer) =>
  hasUnknownAnswerKind(answer) ? UnknownMockAnswerSchema : FixedMockAnswerSchema,
);

// ── A route ───────────────────────────────────────────────────────

/** A method and a path, answered by the first answer whose "when" holds. */
export const AnswersMockRouteSchema = v.object({
  uid: UidSchema,
  kind: v.literal('answers'),
  method: HttpMethodSchema,
  /** A path as `../mock/route-path.ts` reads it; one that does not read matches nothing. */
  path: v.string(),
  answers: v.array(MockAnswerSchema),
});

/**
 * A list at a path. It has no method of its own: the path and
 * `<path>/:id` answer the methods the header names.
 */
export const ListMockRouteSchema = v.object({
  uid: UidSchema,
  kind: v.literal('list'),
  path: v.string(),
  /** The rows the list starts from, as the text of a JSON array. */
  seedRows: v.string(),
});

export const MOCK_ROUTE_KINDS = ['answers', 'list'] as const;

/** A route of a kind this build does not know — kept whole, never matches. */
export const UnknownMockRouteSchema = v.looseObject({ uid: UidSchema, kind: UnknownKindSchema });

/** Whether a route names a kind this build does not know. */
export function hasUnknownRouteKind(route: unknown): boolean {
  const kind = kindOf(route);
  return kind === null || !MOCK_ROUTE_KINDS.some((known) => known === kind);
}

export const MockRouteSchema = v.lazy((route) => {
  switch (kindOf(route)) {
    case 'answers':
      return AnswersMockRouteSchema;
    case 'list':
      return ListMockRouteSchema;
    default:
      return UnknownMockRouteSchema;
  }
});

// ── The mock ──────────────────────────────────────────────────────

export const MockSchema = v.object({
  schemaVersion: SchemaVersionSchema,
  uid: UidSchema,
  path: RelativePathSchema,
  /** The title. */
  name: v.pipe(v.string(), v.minLength(1), v.maxLength(256)),
  key: MockKeySchema,
  port: MockPortSchema,
  /** The origins named on the mock. What a place allows by default is its own rule and is not stored. */
  allowedOrigins: v.array(MockOriginSchema),
  callerKey: v.optional(MockCallerKeySchema),
  routes: v.array(MockRouteSchema),
});
