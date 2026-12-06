/**
 * What a plain value of a spec's text can be written as — asked by
 * where the value is written, when a page draws it as something to
 * press. This is the door: it hands the place to the text's syntax and
 * to its format.
 *
 * The text says what it writes there (`yaml-value`): true or false is
 * one of those two, a number takes a number. Where it writes a string,
 * the format says whether the place takes one of a set and no other
 * (`asyncapi-fields`); anywhere else a value is a text. A card says
 * what the document wrote and where, and no more: a view that changes
 * no text asks nothing here.
 */

import { asyncApiFieldValues } from './asyncapi-fields';
import type { SpecCardSource } from './spec-card';
import { yamlPlain } from './yaml-value';

export type SpecValueKind =
  /** Any text. */
  | { kind: 'text' }
  /** A number, as the text's syntax writes one. */
  | { kind: 'number' }
  /** One of a set and no other, each as the text writes it. */
  | { kind: 'oneOf'; values: readonly string[] };

const TEXT: SpecValueKind = { kind: 'text' };
const NUMBER: SpecValueKind = { kind: 'number' };
const TRUE_OR_FALSE: SpecValueKind = { kind: 'oneOf', values: ['true', 'false'] };

/** What the value written at `at` can be written as; a text for a place no reader reads. */
export function specValueKind(source: SpecCardSource, at: readonly string[]): SpecValueKind {
  const { document } = source;
  if (document?.format !== 'asyncapi') return TEXT;
  const written = document.reading.plainKindAt(at);
  if (written === 'boolean') return TRUE_OR_FALSE;
  if (written === 'number') return NUMBER;
  const values = written === 'string' ? asyncApiFieldValues(document.reading, at) : null;
  return values === null ? TEXT : { kind: 'oneOf', values };
}

/** Whether a text typed for a value of a kind is one the text would not take as that kind. */
export function specValueRefuses(kind: SpecValueKind, typed: string): boolean {
  return kind.kind === 'number' && yamlPlain(typed, 'number') === null;
}
