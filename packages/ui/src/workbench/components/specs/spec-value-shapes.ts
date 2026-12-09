/**
 * What a plain value of a spec's text can be written as, what a list of
 * names holds and can hold, and what a list of plain values holds — the
 * shapes, whatever format the text is of. The doors that answer by a
 * place are `spec-value-kinds`, `spec-value-lists` and
 * `spec-value-members`.
 */

/** A part of the text a value can name: read by its name, written as a pointer to where it is. */
export interface SpecValuePart {
  /** The pointer to the part, as the text writes one. */
  written: string;
  name: string;
  /** Quiet text beside the name: where a channel is reached. */
  detail?: string;
  /** Whether the value names it now. */
  said: boolean;
}

export type SpecValueKind =
  /** Any text; `known` where the place takes one of an open set: the members a person is likeliest to mean. */
  | { kind: 'text'; known?: readonly string[] }
  /** A number, as the text's syntax writes one. */
  | { kind: 'number' }
  /** One of a set and no other, each as the text writes it. */
  | { kind: 'oneOf'; values: readonly string[] }
  /** One of the text's own parts, in the order the text writes them. */
  | { kind: 'part'; parts: readonly SpecValuePart[] };

/** A part of the text a list can name. */
export interface SpecListPart {
  /** The pointer to the part, as the text writes one. */
  written: string;
  name: string;
  /** The key of the part's row, where the outline has one: its name leads there. */
  outlineKey?: string;
  /** Whether the list names it now. */
  said: boolean;
}

/** A reference a list holds that names none of the parts it can, as the text writes it. */
export interface SpecListStray {
  written: string;
  /** Whether the format says the list names those parts and no other. */
  ruledOut: boolean;
}

/** What a list of names holds and can hold. */
export interface SpecValueList {
  /** The parts it can name, in the order the text writes them. */
  parts: readonly SpecListPart[];
  /** What else it lists, in the order the list writes them. */
  strays: readonly SpecListStray[];
}

/** What a list of plain values holds: its members, all of one kind. */
export interface SpecValueMembers {
  /** What every member is, and a new one is written as: a word, a number, true or false. */
  kind: 'string' | 'number' | 'boolean';
  /**
   * What each member says, in the order the list writes them: a word
   * its own text, a number and true or false as the text writes them.
   */
  members: readonly string[];
}
