/**
 * What an outline row's Add writes into a spec's text — the shapes
 * every format's planner shares: the text of a part as its format
 * words it (`SpecSnippet`), and the one answer the spec's tab applies
 * as a single undoable edit (`SpecInsertion`).
 */

import type { SpecCardWaysOf } from './spec-card-shapes';

/** The text of a part — its lines at a 2-space relative indent. */
export interface SpecSnippet {
  lines: string[];
  /** The editable token — its first appearance in the lines is what ends up selected. */
  token: string;
  /**
   * The part the lines write starts at their first line though its
   * token stands further in: a part that goes by a name it says, not by
   * the key it is written under.
   */
  headed?: true;
}

export interface SpecInsertion {
  /** Character offset the text inserts at. */
  offset: number;
  text: string;
  /** Editable token's absolute offsets after insertion — the caller
   *  selects it so the user can type the real name straight away. */
  selectionStart: number;
  selectionEnd: number;
  /** Where the part written starts, after insertion, where that is not where its token does. */
  part?: number;
}

/** A stretch of a spec's text written anew — what an edit of a part that is no Add gives the tab, applied as a single undoable edit. */
export interface SpecReplacement {
  /** Character offsets of the stretch: from `offset` up to `end`. */
  offset: number;
  end: number;
  text: string;
}

/**
 * Something a part of a spec's text can say and does not yet: the part
 * by the names from the text's root down to it, the field by the
 * keyword the text would write it under.
 */
export interface SpecPartField {
  path: readonly string[];
  keyword: string;
  /**
   * What the field says, where a page had it typed before it was
   * written: it is written in the place of the field's first text.
   */
  text?: string;
}

/**
 * A plain value a part of a spec's text says, written anew: the value
 * by the names from the text's root down to it, and what it says next.
 */
export interface SpecPartValue {
  path: readonly string[];
  text: string;
  /** The value is a text that may run over lines — a description: given lines, it is written as a block under its key. */
  lines?: boolean;
}

/**
 * A part a list of a spec's text names from now on, or names no longer:
 * the list by the names from the text's root down to it, the part by
 * what the text writes for it there: a reference, or its name where the
 * list names its parts by name.
 */
export interface SpecPartListed {
  path: readonly string[];
  written: string;
  listed: boolean;
}

/**
 * A plain value a list of a spec's text holds from now on, or holds no
 * longer — a property's name among those its schema requires, a value
 * among those it allows: the list by the names from the text's root
 * down to it, the value by its text.
 */
export interface SpecPartMember {
  path: readonly string[];
  text: string;
  held: boolean;
  /** What the value is where it is no word: a number, or true or false, as the text's syntax reads the text. */
  kind?: 'number' | 'boolean';
}

/**
 * Whose the ways to sign in a part of a spec's text says are, said
 * anew — the document's, its own, or none: the part's own list by the
 * names from the text's root down to its key, which the text may not
 * write yet.
 */
export interface SpecPartWays {
  path: readonly string[];
  whose: SpecCardWaysOf;
}

/**
 * A scheme the ways to sign in of a spec's text need from now on, or
 * need no longer. The place says which: a way — by the names from the
 * text's root down to its list, then its index there — needs the scheme
 * together with those it names, or needs it no longer; a list of ways,
 * by the names down to its key, takes the scheme as a way more. No name
 * for a way that needs no scheme, which is held no longer.
 */
export interface SpecPartScheme {
  path: readonly string[];
  name: string | null;
  held: boolean;
}

/**
 * The name an entry of a spec's text goes by, written anew, for an
 * entry that is no part with a row of its own — the content type a body
 * is written under, the word an operation is written under in its
 * channel: the entry by the names from the text's root down to it, and
 * the name it goes by next.
 */
export interface SpecPartName {
  path: readonly string[];
  name: string;
}

/**
 * An entry a part of a spec's text holds from now on, or holds no
 * longer, for an entry that is no part with a row of its own — a
 * response an operation writes under its status, a body under its
 * content type, a header of a response under its name, an example of a
 * content type under the name its author gives it, or with no name: the
 * entry by the names from the text's root down to it, its own last.
 */
export interface SpecPartEntry {
  path: readonly string[];
  held: boolean;
}

/**
 * An item a list of a spec's text holds from now on, for an item that is
 * no part with a row of its own and names none — a parameter an
 * operation writes in place: the list by the names from the text's root
 * down to its key, which the text may not write yet, and the name the
 * item goes by. `carried` where the item is given among those of the
 * list a call carries in one place: a header.
 */
export interface SpecPartItem {
  path: readonly string[];
  name: string;
  carried?: string;
}

/**
 * A value of data a part of a spec's text says, written anew whole — an
 * example's: the value by the names from the text's root down to it,
 * and what it says next, as the JSON it was typed as.
 */
export interface SpecPartData {
  path: readonly string[];
  json: string;
}

/**
 * A schema a part of a spec's text writes in place, written from now on
 * as a reference to a reusable schema: the schema by the names from the
 * text's root down to it, the reusable one by its name. `made` where
 * the text holds none by that name yet: what the schema says is then
 * written under it, as the text writes it now.
 */
export interface SpecPartShared {
  path: readonly string[];
  name: string;
  made: boolean;
}

/** A snippet written under a key of its own: the key's line, then the snippet's lines a step in. */
export function snippetUnder(key: string, { lines, token }: SpecSnippet): SpecSnippet {
  return { lines: [`${key}:`, ...lines.map((line) => `  ${line}`)], token };
}

/** A snippet whose editable token says another text: `written` is that text as the snippet's syntax writes it. */
export function snippetSaying({ lines, token, ...rest }: SpecSnippet, written: string): SpecSnippet {
  const at = lines.findIndex((line) => line.includes(token));
  if (at < 0) return { lines, token, ...rest };
  const said = lines.map((line, index) => (index === at ? line.replace(token, () => written) : line));
  return { lines: said, token: written, ...rest };
}

/** A name no entry has yet: the base, then the base with a number, so a second Add never repeats a name. */
export function uniqueName(base: string, taken: ReadonlySet<string>, separator: string): string {
  if (!taken.has(base)) return base;
  for (let i = 2; ; i++) {
    const candidate = `${base}${separator}${i}`;
    if (!taken.has(candidate)) return candidate;
  }
}
