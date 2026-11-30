/**
 * The call a mock answers, and the names its values are read by.
 *
 * One vocabulary serves both readers — `{{call.<member>}}` inside an
 * answer's text, and a "when" row's `of`:
 *
 *   method            the call's method, upper case
 *   path              the path as called, without the query
 *   path.<name>       the value a `/:name` segment of the route took
 *   query.<name>      the first query value by that name
 *   headers.<name>    the first header by that name, case ignored
 *   body              the body's text
 *   body.<json path>  a value inside a JSON body, in the path dialect of
 *                     the workflow's JSON path extractor without its
 *                     `$.` — `body.items[0].id`, `body[0].id`
 *
 * A name that is none of these — a body path that does not read
 * included — is not a member: a reference to it stays as written, like
 * any name nothing answers. A member THIS call does not carry — no such
 * header, a body that is not JSON — reads as absent: it puts empty text
 * in an answer, holds no "when" row, and says why, so the log can.
 */

import { applyExtractor, isJsonPath } from '../live/extractor';

export interface MockCallPair {
  key: string;
  value: string;
}

/** One call, as the runner hands it to a reader — blind to its socket. */
export interface MockCall {
  method: string;
  /** The path as called, without the query. */
  path: string;
  /** What the matched route's `/:name` segments took, percent-decoded. */
  pathValues: ReadonlyMap<string, string>;
  query: readonly MockCallPair[];
  headers: readonly MockCallPair[];
  /** UTF-8 text verbatim; base64 with `bodyEncoding` set when the bytes are not text. */
  body: string;
  bodyEncoding?: 'base64';
}

export type CallMember =
  | { kind: 'method' }
  | { kind: 'path' }
  | { kind: 'body' }
  | { kind: 'path-value'; name: string }
  | { kind: 'query'; name: string }
  | { kind: 'header'; name: string }
  | { kind: 'body-value'; jsonPath: string };

export type CallMemberKind = CallMember['kind'];

/** How a member is written, in the order a picker lists them: its first word, and whether a name follows it. */
export interface CallMemberForm {
  kind: CallMemberKind;
  text: string;
  takesName: boolean;
}

export const CALL_MEMBER_FORMS: readonly CallMemberForm[] = [
  { kind: 'method', text: 'method', takesName: false },
  { kind: 'path', text: 'path', takesName: false },
  { kind: 'path-value', text: 'path', takesName: true },
  { kind: 'query', text: 'query', takesName: true },
  { kind: 'header', text: 'headers', takesName: true },
  { kind: 'body', text: 'body', takesName: false },
  { kind: 'body-value', text: 'body', takesName: true },
];

/** Whether a member is written with a name after its first word. */
export function callMemberTakesName(kind: CallMemberKind): boolean {
  return CALL_MEMBER_FORMS.some((form) => form.kind === kind && form.takesName);
}

function bodyValue(jsonPath: string): CallMember | null {
  return isJsonPath(jsonPath) ? { kind: 'body-value', jsonPath } : null;
}

/** Read a member's name — the text after `call.` — or `null` when it names none. */
export function parseCallMember(text: string): CallMember | null {
  if (text === 'method' || text === 'path' || text === 'body') return { kind: text };
  if (text.startsWith('body[')) return bodyValue(`$${text.slice('body'.length)}`);
  const dot = text.indexOf('.');
  if (dot === -1) return null;
  const rest = text.slice(dot + 1);
  if (rest === '') return null;
  switch (text.slice(0, dot)) {
    case 'path':
      return { kind: 'path-value', name: rest };
    case 'query':
      return { kind: 'query', name: rest };
    case 'headers':
      return { kind: 'header', name: rest };
    case 'body':
      return bodyValue(`$.${rest}`);
    default:
      return null;
  }
}

/** Why a member has no value in a call. */
export type CallAbsentReason = 'not-in-call' | 'body-not-json' | 'body-not-text';

export type CallReading =
  | { kind: 'value'; value: string }
  | { kind: 'absent'; reason: CallAbsentReason }
  | { kind: 'not-a-member' };

const NOT_IN_CALL: CallReading = { kind: 'absent', reason: 'not-in-call' };

/** Read one member of a call by its name. */
export function readCallMember(call: MockCall, text: string): CallReading {
  const member = parseCallMember(text);
  if (member === null) return { kind: 'not-a-member' };
  switch (member.kind) {
    case 'method':
      return { kind: 'value', value: call.method };
    case 'path':
      return { kind: 'value', value: call.path };
    case 'body':
      return { kind: 'value', value: call.body };
    case 'path-value': {
      const value = call.pathValues.get(member.name);
      return value === undefined ? NOT_IN_CALL : { kind: 'value', value };
    }
    case 'query':
      return firstValue(call.query, (key) => key === member.name);
    case 'header': {
      const name = member.name.toLowerCase();
      return firstValue(call.headers, (key) => key.toLowerCase() === name);
    }
    case 'body-value':
      return readBodyValue(call, member.jsonPath);
  }
}

function firstValue(pairs: readonly MockCallPair[], matches: (key: string) => boolean): CallReading {
  const pair = pairs.find((candidate) => matches(candidate.key));
  return pair === undefined ? NOT_IN_CALL : { kind: 'value', value: pair.value };
}

function readBodyValue(call: MockCall, jsonPath: string): CallReading {
  if (call.bodyEncoding === 'base64') return { kind: 'absent', reason: 'body-not-text' };
  const read = applyExtractor({ kind: 'json-path', path: jsonPath }, { headers: [], body: call.body });
  if (read.ok) return { kind: 'value', value: read.value };
  switch (read.kind) {
    case 'invalid-path':
      return { kind: 'not-a-member' };
    case 'invalid-json':
      return { kind: 'absent', reason: 'body-not-json' };
    default:
      return NOT_IN_CALL;
  }
}
