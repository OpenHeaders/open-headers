/**
 * Mock codec (`mock.yaml`).
 *
 * A mock persists as a single file under
 * `mocks/<slug>-<uid>/mock.yaml`. Its routes, their answers and each
 * answer's body are carried inline, as a rule's response body is: a
 * multi-line body is written as a block and read back to the letter.
 *
 * Field order is {@link MOCK_FIELD_ORDER}; a route, an answer and a
 * "when" row follow the schema's own entry order. A row of a kind this
 * build does not know is written back whole, in the key order it came
 * with — its value carries its keys, so nothing beneath it is captured.
 */

import * as v from 'valibot';
import * as YAML from 'yaml';
import { makeParsed, type ParsedDocument, type WriteableDocument } from '../../schemas/document';
import { MockSchema } from '../../schemas/mock';
import type { Mock } from '../../types/mock';
import { emitCanonicalYaml } from './canonical-emit';
import { MOCK_FIELD_ORDER } from './ordering';
import { extractUnknownFields, unknownFieldsOf } from './unknown-fields';

export interface MockCodecContext {
  /** Workspace-relative folder path, e.g. "mocks/notes-a1b2c3d4". */
  path: string;
}

export function parseMock(yaml: string, context: MockCodecContext): ParsedDocument<Mock> {
  const doc = YAML.parseDocument(yaml);
  const raw = doc.toJS() as Record<string, unknown>;
  const value = v.parse(MockSchema, { ...raw, path: context.path });
  return makeParsed(value, extractUnknownFields(raw, MockSchema, MOCK_FIELD_ORDER));
}

export function serializeMock(write: WriteableDocument<Mock>): string {
  return emitCanonicalYaml(write.value, MockSchema, MOCK_FIELD_ORDER, unknownFieldsOf(write));
}

/** What a person's text of a mock reads as: the mock, or the first thing that keeps it from reading. */
export type WrittenMock = { reads: true; mock: Mock } | { reads: false; line: number | null; message: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

type RowWithin = (row: Record<string, unknown>, place: string) => Record<string, unknown>;

/**
 * `rows` with an id on each: a row's own, unless it has none or a row
 * before it holds the same one — then `uidAt`'s for the place it stands
 * at.
 */
function rowsWithIds(rows: unknown, place: string, uidAt: (place: string) => string, within?: RowWithin): unknown {
  if (!Array.isArray(rows)) return rows;
  const held = new Set<unknown>();
  return rows.map((row: unknown, index) => {
    if (!isRecord(row)) return row;
    const at = `${place}.${index}`;
    const uid = row.uid === undefined || row.uid === null || held.has(row.uid) ? uidAt(at) : row.uid;
    held.add(uid);
    const withId = { ...row, uid };
    return within ? within(withId, at) : withId;
  });
}

function writtenWithIds(raw: Record<string, unknown>, uidAt: (place: string) => string): Record<string, unknown> {
  if (!('routes' in raw)) return raw;
  const answerWithin: RowWithin = (answer, at) => ({
    ...answer,
    ...('when' in answer ? { when: rowsWithIds(answer.when, `${at}.when`, uidAt) } : {}),
    ...('headers' in answer ? { headers: rowsWithIds(answer.headers, `${at}.headers`, uidAt) } : {}),
  });
  const routeWithin: RowWithin = (route, at) =>
    'answers' in route
      ? { ...route, answers: rowsWithIds(route.answers, `${at}.answers`, uidAt, answerWithin) }
      : route;
  return { ...raw, routes: rowsWithIds(raw.routes, 'routes', uidAt, routeWithin) };
}

/** The line the text says `keys` at — the nearest part above it the text does say, where it says less. */
function lineOf(doc: YAML.Document, lines: YAML.LineCounter, keys: readonly (string | number)[]): number | null {
  for (let depth = keys.length; depth >= 0; depth--) {
    const node = doc.getIn(keys.slice(0, depth), true);
    if (YAML.isNode(node) && node.range) return lines.linePos(node.range[0]).line;
  }
  return null;
}

/**
 * A mock's text as a person writes it, read without a throw. A route,
 * an answer, a "when" row or a header row written with no id — or with
 * the id of a row before it, as a pasted copy has — is given `uidAt`'s
 * for the place it stands at (`routes.0.answers.1`). What keeps the
 * text from reading is said with its line, where the text has one.
 */
export function readWrittenMock(
  yaml: string,
  context: MockCodecContext,
  uidAt: (place: string) => string,
): WrittenMock {
  const lines = new YAML.LineCounter();
  const doc = YAML.parseDocument(yaml, { lineCounter: lines });
  const syntax = doc.errors[0];
  if (syntax !== undefined) {
    const said = syntax.message.split('\n')[0].replace(/ at line \d+, column \d+:?$/, '');
    return { reads: false, line: syntax.linePos?.[0].line ?? null, message: said };
  }
  const raw: unknown = doc.toJS();
  const result = v.safeParse(MockSchema, isRecord(raw) ? { ...writtenWithIds(raw, uidAt), path: context.path } : raw);
  if (result.success) return { reads: true, mock: result.output };
  const issue = result.issues[0];
  const keys = (issue.path ?? []).flatMap((item) =>
    typeof item.key === 'string' || typeof item.key === 'number' ? [item.key] : [],
  );
  const where = v.getDotPath(issue);
  return {
    reads: false,
    line: lineOf(doc, lines, keys),
    message: where === null ? issue.message : `${where}: ${issue.message}`,
  };
}
