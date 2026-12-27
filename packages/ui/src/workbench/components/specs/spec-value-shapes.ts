/**
 * What a plain value of a spec's text can be written as, what a list of
 * names holds and can hold, what a list of plain values holds — the
 * values a schema allows, the words a part names others by — which
 * schemes a way to sign in can be given, what the name an entry goes by
 * can be written as, which reusable parts a list can be given a
 * reference to, and what a schema written in place can be written as a
 * reference to — the shapes, whatever format the text is of. The doors
 * that answer by a place are `spec-value-kinds`, `spec-value-lists`,
 * `spec-value-members`, `spec-value-schemes`, `spec-value-names`,
 * `spec-value-items` and `spec-value-shared`.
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
  /**
   * Any text; `known` where the place takes one of an open set: the
   * members a person is likeliest to mean; `address` where the text is
   * an address that may hold names in braces, which variables give.
   */
  | { kind: 'text'; known?: readonly string[]; address?: true }
  /** A number, as the text's syntax writes one. */
  | { kind: 'number' }
  /** One of a set and no other, each as the text writes it. */
  | { kind: 'oneOf'; values: readonly string[] }
  /** One of the text's own parts, in the order the text writes them. */
  | { kind: 'part'; parts: readonly SpecValuePart[] };

/** A part of the text a list can name. */
export interface SpecListPart {
  /** What the list writes to name the part: a pointer to it, or its name where the list names by name. */
  written: string;
  name: string;
  /** The key of the part's row, where the outline has one: its name leads there. */
  outlineKey?: string;
  /** Whether the list names it now. */
  said: boolean;
}

/** A reference — or a name — a list holds that names none of the parts it can, as the text writes it. */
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

/** A part of the text a member of a list of words names by its word: a tag an operation names. */
export interface SpecMemberPart {
  /** The key of the part's row: the member's word leads there. */
  outlineKey: string;
  /** What the text says of the part, said when the pointer rests on the member: a tag's description. */
  detail?: string;
}

/** What a list of plain values holds: its members, all of one kind. */
export interface SpecValueMembers {
  /** What every member is, and a new one is written as: a word, a number, true or false. */
  kind: 'string' | 'number' | 'boolean';
  /**
   * What each member says, in the order the list writes them: a word
   * its own text, a number and true or false as the text writes them.
   * None for a list of words that holds none yet, where the place takes
   * a first.
   */
  members: readonly string[];
  /**
   * The parts of the text the members name, each by the word it is
   * named by, where any of them names one; a list of values names none.
   */
  parts?: ReadonlyMap<string, SpecMemberPart>;
  /**
   * Where a member is one of an open set: the set's members a person is
   * likeliest to mean by a new one, none of them held, a text before
   * every longer one that starts with it. Left out where none is known.
   */
  known?: readonly string[];
}

/**
 * What the name an entry of the text goes by can be written as, where
 * it is one of an open set — a content type, a status — or one its
 * author chooses: an example's, for which no member is known.
 */
export interface SpecValueName {
  /** The names the entries beside it go by: none of them is one it can take. */
  taken: readonly string[];
  /**
   * The set's members a person is likeliest to mean, none of them
   * taken, a text before every longer one that starts with it.
   */
  known: readonly string[];
  /** Whether a text is a member of the set at all, where not every text is: a status. */
  fits?: (name: string) => boolean;
  /**
   * The names the entry can go by, the one it has among them, where
   * they are a set the format closes and no other is one: the words an
   * operation of an AsyncAPI text is written under in its channel.
   */
  oneOf?: readonly string[];
}

/** A reusable part of the text a list can be given a reference to: a parameter an operation names. */
export interface SpecValueOffer {
  /** The pointer to the part, as the text writes one. */
  written: string;
  name: string;
  /** Quiet text beside the name: where a call carries a parameter, as the text says it. */
  detail?: string;
}

/**
 * What a schema a part writes in place can be written as a reference
 * to: a reusable schema made of it, under a name, and the reusable
 * schemas the text holds already.
 */
export interface SpecValueShared {
  /** What the name of a reusable schema made of it can be written as; none is known for it. */
  name: SpecValueName;
  /** The reusable schemas the text holds, in the order it writes them. */
  offers: readonly SpecValueOffer[];
}

/** A scheme of the text a way to sign in can be given, by its name. */
export interface SpecValueScheme {
  name: string;
  /** Quiet text beside the name: the scheme's type, as the text says it. */
  detail?: string;
}
