/**
 * A spec part's card — its shapes, whatever format the part is of.
 *
 * A name that is a part of the same text carries that part's outline
 * key, so the card can lead there; a key is given only for a part the
 * text holds. A reference to another file is named as written and never
 * read. A plain value says where it is written by the names down to it,
 * never by a place in the text, and so does a name whose reference a
 * page can write anew, and a fact a field says beside its type; a value
 * the card draws as its mark, its box or its quiet line says so as a
 * field too (`lineFields`), and one it draws as its title or as the
 * whole of its quiet line beside it (`titleAt`, `subtitleAt`); a
 * description says so too, however many lines the text writes it over
 * (`descriptionAt`) — a part's, and a field's own. A list
 * of names the part writes itself says where it is written the same
 * way (`listAt`), for a page that ticks them: on the section that
 * lists the names, or on the field that does; so does a list of plain
 * values — the values a schema allows, the tags an operation names — on
 * the fact or the field that reads it, for a page that adds one and
 * takes one. A field its schema can
 * require says where that schema lists the names it requires
 * (`requiredAt`), for a page that marks it, and one that says so itself
 * where it says it (`requiredSaidAt`): a parameter; a field its part writes
 * itself says where (`at`), for a page that writes under it what it
 * does not say yet. A field, and a part by its card, says where it says
 * that it is no longer to be used (`deprecatedSaidAt`), for a page that
 * ticks that too. A field that says more than its line holds says it
 * by sections of its own (`sections`), which stand under the line: the
 * examples a parameter gives. The card
 * holds no sentence of its own: a fixed heading or note is a label the
 * view words, everything else is what the document wrote.
 *
 * A field a part can say and does not yet is a field of the card too,
 * where its host stands every field in place (`lacks`): it says no
 * value, and what would write it. So is the description such a part
 * does not say yet (`describes`), and the name the part goes by
 * (`renames`), which leads its fields. Each is its host's to draw: a
 * view that changes no text draws none of a field that says no value.
 * A section says the same of all it would hold (`lacks`): variables,
 * tags, bindings its part can say and does not yet. It holds nothing,
 * and stands where the section the part would then say stands: its
 * host draws there what writes its first, and a view that changes no
 * text draws none of it. An entry written in place says the description
 * it does not say yet the way a card does (`describes`).
 *
 * A list of names that says where its part itself stands — the servers
 * a channel is on — says so (`among`): a host that stands its part's
 * fields in place stands the list among them, one field whose names are
 * marks, with the sentence the section says under it (`note`). A field
 * such a host lays open (`laid`) has what it says beyond its line under
 * that line with no fold to press, and what it can say and does not yet
 * as fields of a section of its own there.
 *
 * An entry a part writes in place that is no part of the document — a
 * response, a request body — has no card to lead to: the card says it
 * under a heading of its own, with sections of its own (`parts`). So
 * is a parameter that is all of a call's query and no name and value of
 * it said, the name it goes by a mark beside the heading. A
 * field written as a reference says the reusable part it stands for,
 * as a card and a section do (`ref`).
 *
 * How a call may sign in is a section of its own (`ways`): each way one
 * that is accepted by itself, the schemes of a way needed together, a
 * scheme with the scopes asked of it. A part that takes the document's
 * ways unless it says its own says whose they are (`whose`), and where
 * its own list is written (`at`), for a page that says it anew. A way
 * the part writes itself says where it is written too, for a page that
 * takes a scheme out of it and gives it another.
 *
 * Sections that stand in for one another say so (`alternatives`): a
 * view shows one of them, picked by its heading. They are the entries
 * of one list the document writes, each named by its key — an
 * operation's responses by their status, a body's content types — or
 * the kinds of thing one entry says, each under a fixed heading: its
 * schema, its headers, its examples. Entries that go by names their
 * author chose — a content type's examples — say so (`aside`): a view
 * lists the names down the side of the one shown. A section that says
 * what comes back from a call, and not what the call sends, says that
 * too (`back`), for a view with the room to stand the two side by side.
 *
 * The address a call goes to is said in two: what its server gives,
 * then what the part itself adds. A field one list holds with fields
 * carried elsewhere says where a call carries it (`place`): a
 * parameter's. An entry whose heading is the key it is written under
 * says where that key is said again, on a line of its own (`keyed`): a
 * response's status code. Such an entry says where it is written, where
 * its part writes it itself: for a page that names it anew
 * (`headingAt`), and for one that takes it out (`writtenAt`) — which an
 * operation's only response does not say, the format asking every
 * operation for one. The entries together say where their map is
 * written (`at`), for a page that writes one more under it: an
 * operation's responses, and — on the section that lists them one
 * under another — a body's content types and a response's headers,
 * whose map the text may not write yet. Such a section that lists none
 * is its map's place alone. An entry written in place says where its
 * own description is written, as a part does (`descriptionAt`). Fields
 * that are the items of a list, and no entries of a map — a part's
 * parameters — say where that list is written (`itemsAt`), for a page
 * that writes one more as its last, and which of the list's items they
 * are where it holds others too (`carried`); with none, such a section
 * is its list's place alone.
 *
 * An example is read as the JSON it is, whatever the text is written
 * in. One its part writes itself says where its value is written
 * (`at`), for a page that writes it anew whole, and where its own entry
 * is (`writtenAt`), for one that takes it out; the examples a content
 * type names say where their map is written (`at`), for a page that
 * writes one more under a name — a content type that names none yet is
 * then that place alone. One a content type names says where its entry
 * is written for a page that names it anew too (`headingAt`), where its
 * summary is (`summaryAt`), and where it takes what it does not say yet
 * (`moreAt`). One named by a reference is another part's to
 * change: it says that it is defined there, as a schema does. An
 * example that says its value as a call carries it too is read as that
 * text, in no syntax, line for line; one that says both ways says them
 * one over the other, each an entry under its own label.
 *
 * A schema is read as the JSON it is, whole (`spec-json`), whatever
 * the text is written in. One named by a reference is another part's:
 * where it is named the card says that part's JSON (`code`), the name
 * that leads to it, and that it is defined there. One a part writes
 * itself is read two ways (`readings`): as its JSON, and as what the
 * card reads of it — its fields, where a page writes it. Such a schema
 * says where it is written (`at`), for a page that writes a reference
 * to a reusable schema in its place.
 *
 * A section that is one entry of a list the document writes, shown
 * with the entries beside it, says so (`entry`): its heading is the key
 * it is written under — a content type — or the view's word for that
 * key: an example's data, and what it says as sent. A section that says
 * a schema says the schema's type in a word (`typed`).
 *
 * What a document says once for several names it lists elsewhere stands
 * once, under those names together (`names`): the schema of a body or
 * of a response, in a text that lists the content types it is offered
 * in beside it. The names say where their list is written (`listAt`),
 * for a page that adds one and takes one; with no name, such a heading
 * is that list's place alone.
 */

import type { AsyncApiOperationAction } from '@openheaders/core/asyncapi';
import type { SpecPartField } from './spec-insertion';
import type { SpecTextSyntax } from './spec-text-syntax';

/** What lines read as code are written in: a syntax of the text's, or none — a text as a call carries it. */
export type SpecCardCodeSyntax = SpecTextSyntax | 'text';

/** A run of a declared type: plain text, or a part's name. */
export interface SpecCardTypePart {
  text: string;
  /** The outline key of the part this names, when the text holds it. */
  outlineKey?: string;
  /** A reference to another file — named as written, not read. */
  external?: boolean;
  /** The web address the run leads to, where the document wrote one beside it: an http or https one alone. */
  href?: string;
  /** What the document says of the run's name, said when the pointer rests on it: a tag's description. */
  detail?: string;
  /**
   * Where the text writes this run, when the run is a plain value of
   * the part's own that a page can write anew: the names from the
   * text's root down to it. For a part's name it is where the
   * reference to that part is written.
   */
  at?: readonly string[];
  /**
   * Where the text writes the entry this run is the key of, when a page
   * can write the entry under another key: the names from the text's
   * root down to the entry — the word an operation is written under in
   * its channel.
   */
  keyAt?: readonly string[];
}

/** One thing the document says beside a type: a format, a default, the allowed values. */
export interface SpecCardFact {
  /** The document's keyword the fact is said after; absent for one that reads by itself. */
  keyword?: string;
  text: string;
  /**
   * Where the text writes the fact, when it is a plain value of the
   * part's own that a page can write anew: the names from the text's
   * root down to it.
   */
  at?: readonly string[];
  /**
   * Where the text writes the list the fact reads — the values a schema
   * allows — when the part writes it itself and a page can add a value
   * to it and take one from it: the names from the text's root down to
   * its key.
   */
  listAt?: readonly string[];
}

/** A fact as one text: after its keyword, or by itself. */
export function factText({ keyword, text }: SpecCardFact): string {
  return keyword !== undefined ? `${keyword}: ${text}` : text;
}

export interface SpecCardField {
  name: string;
  type: SpecCardTypePart[];
  /** What the document says beside the type, in its own keywords. */
  facts: SpecCardFact[];
  required: boolean;
  deprecated: boolean;
  /** The type's runs are names of a list, each a mark of its own: the tags a part has. */
  marks?: true;
  /** The name is the card's own word for what the part says under no keyword of its own: its label says none. */
  unkeyed?: true;
  /**
   * The field is one the part can say and does not yet: it says no
   * value, and this is what a page asks the text to write for it.
   */
  lacks?: SpecPartField;
  /**
   * The field is the name its part goes by, which a page writes anew
   * with every reference to the part: the part's outline key.
   */
  renames?: string;
  /** A fixed sentence under the field's line, worded by the view: what a list that names no part yet stands for. */
  note?: SpecCardNote;
  /**
   * What the field says beyond its line stands open under it, with no
   * fold of its own: its host stands there, too, what the field can say
   * and does not yet — the fields of a section of its own (`sections`).
   */
  laid?: true;
  /** The reusable part the field stands for, where the document wrote a reference: a parameter, a header. */
  ref?: SpecCardTypePart;
  /**
   * Where a call carries the field, as the document names the place,
   * said where its list holds fields carried in more than one: a
   * parameter in the path, in the query or in a cookie.
   */
  place?: string;
  /**
   * Where the text writes the field, when the part writes it itself and
   * a page can write under it what the field can say and does not yet:
   * the names from the text's root down to it.
   */
  at?: readonly string[];
  /** Markdown, as the document wrote it. */
  description?: string;
  /**
   * Where the text writes the description, when the part writes the
   * field itself and a page can write it anew: the names from the
   * text's root down to it.
   */
  descriptionAt?: readonly string[];
  /**
   * Where the text writes the list the type reads — the names it lists,
   * the values a schema allows — when the part writes it itself and a
   * page can add to it and take from it: the names from the text's root
   * down to its key. A field with no type that says it is the list's
   * place alone.
   */
  listAt?: readonly string[];
  /**
   * Where the text writes the list that says whether the field is
   * required — its schema's, of its properties' names — when a page can
   * add the field's name to it and take it out: the names from the
   * text's root down to the list's key, which may not be written yet.
   */
  requiredAt?: readonly string[];
  /**
   * Where the text writes that the field is required as a word of the
   * field's own — a parameter's, a header's — when the part writes the
   * field itself and a page can say it and say it no longer: the names
   * from the text's root down to the keyword, which may not be written
   * yet.
   */
  requiredSaidAt?: readonly string[];
  /**
   * Where the text writes that the field is no longer to be used, as a
   * word of the field's own, when the part writes the field itself and
   * a page can say it and say it no longer: the names from the text's
   * root down to the keyword, which may not be written yet.
   */
  deprecatedSaidAt?: readonly string[];
  /**
   * What the field says by sections of its own, which stand under its
   * line and its description: the examples a parameter and a header
   * give, by their names.
   */
  sections?: SpecCardSection[];
}

export interface SpecCardLink {
  label: string;
  /** The part's outline key; absent for a name the text holds no part for. */
  outlineKey?: string;
  /** The outline key of the group this names — worded as the sidebar words it. */
  group?: string;
  /** An operation's method. */
  method?: string;
  /** An operation's direction, where it has one in place of a method. */
  action?: AsyncApiOperationAction;
  /** Quiet text after the label: a declared type, a count, the scopes asked. */
  detail?: string;
  /** A reference to another file — named as written, not read. */
  external?: boolean;
}

/** A scheme a way to sign in needs, by its name. */
export interface SpecCardScheme {
  name: string;
  /** The outline key of the scheme's own part, when the text holds it. */
  outlineKey?: string;
  /** The document defines no scheme by the name: it reads as written. */
  unknown?: true;
  /** The scheme says it is no longer to be used. */
  deprecated?: true;
  /** The scopes asked of it, as the document wrote them. */
  scopes: string[];
}

/**
 * One accepted way to sign in: the schemes it needs, all together. A
 * way that needs none says a call with no sign-in is accepted too.
 */
export interface SpecCardWay {
  schemes: SpecCardScheme[];
  /**
   * Where the text writes the way, when the part writes it itself and a
   * page can take a scheme out of it: the names from the text's root
   * down to the list it is of, then its index in that list.
   */
  at?: readonly string[];
}

/**
 * Whose the ways a part says are, where the part takes the document's
 * unless it says its own: the document's, its own, or none — it says
 * no sign-in is asked.
 */
export type SpecCardWaysOf = 'document' | 'own' | 'none';

export type SpecCardHeadingLabel =
  | 'authorization'
  | 'parameters'
  | 'queryString'
  | 'headerParameters'
  | 'body'
  | 'schema'
  | 'payload'
  | 'example'
  | 'data'
  | 'asSent'
  | 'eachItem'
  | 'responses'
  | 'reply'
  | 'operations'
  | 'variables'
  | 'bindings'
  | 'usedBy';

export type SpecCardHeading =
  /** A fixed heading, worded by the view. */
  | { kind: 'label'; label: SpecCardHeadingLabel }
  /** A group's name, worded as the sidebar words it; `text` where it has no wording. */
  | { kind: 'group'; outlineKey: string; text: string }
  /** What the document wrote: a path, a flow, a place, a keyword. */
  | { kind: 'text'; text: string }
  /**
   * The names the document lists, where it says the section's own once
   * for them all: the content types a body or a response is offered in.
   * `listAt` is where their list is written, when the part writes it
   * itself and a page can add a name to it and take one from it: the
   * names from the text's root down to its key, which may not be
   * written yet.
   */
  | { kind: 'names'; names: readonly string[]; listAt?: readonly string[] };

/** A fixed sentence under a heading, worded by the view. */
export type SpecCardNote =
  | 'everyServer'
  | 'everyMessage'
  | 'madeFromSchema'
  | 'sharedParameters'
  | 'definedByReference';

/** What the key an entry is written under is, where the entry says it again on a line of its own; worded by the view. */
export type SpecCardKeyLabel = 'statusCode';

/** The address a call goes to: what its server gives, where one does, then what the part itself adds. */
export interface SpecCardAddress {
  server?: string;
  path: string;
}

interface SpecCardSectionBase {
  heading: SpecCardHeading | null;
  /** The outline key of the part the heading names, when the text holds it. */
  headingKey?: string;
  /**
   * Where the text writes the entry the heading is the name of, when
   * the part writes it itself and a page can name it anew: the names
   * from the text's root down to it — the content type a body is
   * written under, the status a response is.
   */
  headingAt?: readonly string[];
  /**
   * Where the text writes the entry the section says, when the part
   * writes it itself and a page can take it out: the names from the
   * text's root down to it — a response under its status, an example
   * under its name.
   */
  writtenAt?: readonly string[];
  /** Marks beside the heading: a media type. */
  chips: string[];
  /** The reusable part the section's own stands for, where the document wrote a reference. */
  ref?: SpecCardTypePart;
  /** One line under the heading, as the document wrote it. */
  summary?: string;
  /**
   * Where the text writes that line, when the part writes the entry
   * itself and a page can write it anew: the names from the text's root
   * down to it — the summary of an example a content type names.
   */
  summaryAt?: readonly string[];
  /**
   * Where the text writes the entry the section says, when the part
   * writes it itself and a page can write under it what the entry can
   * say and does not yet: the names from the text's root down to it —
   * an example a content type names, for its summary.
   */
  moreAt?: readonly string[];
  note?: SpecCardNote;
  /** How many of what its heading names the section holds, said beside the heading where the section is picked by it. */
  count?: number;
  /**
   * The section says what comes back from a call, and not what the
   * call sends: a view with the room stands it beside the others.
   */
  back?: true;
  /**
   * The section is one entry of a list the document writes, shown with
   * the entries beside it: its heading is the key it is written under,
   * which a view sets as a label and not as a heading over a rule — a
   * content type, and each of the two ways an example says its value.
   */
  entry?: true;
  /**
   * The section is of what the part can say and does not yet: it holds
   * nothing, and this is what a page asks the text to write for its
   * first.
   */
  lacks?: SpecPartField;
  /** The type of the schema the section says, in a word a view sets beside the heading. */
  typed?: string;
  /**
   * That type is the type of each item of a body that is a sequence of
   * them, and not of the whole body: a view says so before the word.
   */
  each?: true;
}

export type SpecCardSection =
  | (SpecCardSectionBase & {
      kind: 'fields';
      /** The schema the fields are of, when it has a name. */
      of: SpecCardTypePart[];
      fields: SpecCardField[];
      /**
       * The fields are what the part itself says, each named by the
       * document's own keyword and not by a name its author chose: a
       * view draws them as a label and its value.
       */
      keywords?: true;
      /**
       * Where the text writes the map the fields are the entries of,
       * when the part writes it itself and a page can write an entry
       * more under it: the names from the text's root down to its key,
       * which may not be written yet — a response's headers. A section
       * with no field that says it is the map's place alone.
       */
      at?: readonly string[];
      /**
       * Where the text writes the list the fields are items of, when
       * the part writes it itself and a page can write an item more as
       * its last: the names from the text's root down to its key, which
       * may not be written yet — an operation's parameters. A section
       * with no field that says it is the list's place alone.
       */
      itemsAt?: readonly string[];
      /**
       * Which of that list's items the section lists, where the list
       * holds others too: the place a call carries them in, as the
       * document names it — the parameters a header carries.
       */
      carried?: string;
    })
  | (SpecCardSectionBase & {
      kind: 'links';
      links: SpecCardLink[];
      /**
       * Where the text writes the list the links are the items of, when
       * the part writes it itself and a page can add to it and take
       * from it: the names from the text's root down to its key. A
       * section with no link and no note that says it is the list's
       * place alone.
       */
      listAt?: readonly string[];
      /**
       * The names say where the part itself stands — the servers a
       * channel is on: a host that stands its part's fields in place
       * stands them among those fields, on one line.
       */
      among?: true;
    })
  /**
   * The accepted ways to sign in, any one of them enough, in the order
   * the document wrote them.
   */
  | (SpecCardSectionBase & {
      kind: 'ways';
      ways: SpecCardWay[];
      /** Whose the ways are, said by a part that takes the document's unless it says its own: an operation. */
      whose?: SpecCardWaysOf;
      /** The outline key of the document's own list, where the ways are the document's and the text holds it. */
      documentKey?: string;
      /**
       * Where the text writes the part's own list, when the part writes
       * itself and a page can say anew whose its ways are: the names
       * from the text's root down to the list's key, which may not be
       * written yet. A section that says it with no way, and not that
       * no sign-in is asked, is that place alone. Under its own ways it
       * is where a page gives the list one more — and so under the ways
       * of a part that says its own alone (no `whose`), whose list it
       * gives its first too.
       */
      at?: readonly string[];
    })
  /** Lines of text kept as they are: the part's own lines of the file, or an example. */
  | (SpecCardSectionBase & {
      kind: 'lines';
      text: string;
      /**
       * Where the text writes the value the lines read — an example's,
       * read as JSON, or as the text a call carries it as — when the
       * part writes it itself and a page can write it anew whole: the
       * names from the text's root down to it.
       */
      at?: readonly string[];
      /**
       * The lines are those the text writes another part in, read where
       * that part is named — the schema a body is of — and to be read
       * as the code they are, in the syntax they are written in; or
       * what an example says as sent, a text in no syntax.
       */
      code?: SpecCardCodeSyntax;
    })
  /**
   * Sections under one heading: what an entry written in place says by
   * parts of its own — a response its headers, its bodies and its
   * links — where the entry is no part of the document.
   */
  | (SpecCardSectionBase & {
      kind: 'parts';
      /** Markdown, as the document wrote it: the entry's own description. */
      description?: string;
      /**
       * Where the text writes the description, when the part writes
       * the entry itself and a page can write it anew: the names from
       * the text's root down to it.
       */
      descriptionAt?: readonly string[];
      /**
       * The description the entry can say and does not yet, where its
       * host stands every field in place: what a page asks the text to
       * write for it.
       */
      describes?: SpecPartField;
      /**
       * Where the text writes the map the sections are the entries of,
       * when the part writes it itself and a page can write an entry
       * more under it: the names from the text's root down to its key,
       * which may not be written yet — a body's content types. A
       * section with no entry that says it is the map's place alone.
       */
      at?: readonly string[];
      /**
       * The heading is the key the entry is written under, and the
       * entry says it again on a line of its own, under this label: a
       * response its status code.
       */
      keyed?: SpecCardKeyLabel;
      sections: SpecCardSection[];
    })
  /**
   * A schema read two ways: as the JSON it is, whole, and as what the
   * card reads of it — its fields, where a page writes it. A view shows
   * one at a time, the JSON first; with no section to read it has the
   * JSON alone.
   */
  | (SpecCardSectionBase & {
      kind: 'readings';
      text: string;
      sections: SpecCardSection[];
      /**
       * Where the text writes the schema, when the part writes it
       * itself and a page can write a reference to a reusable schema in
       * its place: the names from the text's root down to it — a body's
       * under its content type, a parameter's own.
       */
      at?: readonly string[];
    })
  /**
   * Sections that stand in for one another, under no heading of their
   * own: a view shows one, picked by its heading. One with no heading
   * can be picked by none and is never shown.
   */
  | (SpecCardSectionBase & {
      kind: 'alternatives';
      sections: SpecCardSection[];
      /**
       * The alternatives are the entries of one list the document
       * writes, each named by its key: an operation's responses, a
       * body's content types. Absent where they are the kinds of thing
       * one entry says, each under a heading the view words.
       */
      entries?: true;
      /**
       * The entries go by names their author chose, of any length — a
       * content type's examples: a view lists the names down the side
       * of the one shown, and not in a row over it.
       */
      aside?: true;
      /**
       * Where the text writes the map the entries are of, when the part
       * writes it itself and a page can write an entry more under it:
       * the names from the text's root down to its key — an operation's
       * responses, and the examples a content type names, whose map the
       * text may not write yet. Alternatives that hold none and say it
       * are the map's place alone.
       */
      at?: readonly string[];
    });

export interface SpecCardCrumb {
  text: string;
  /** The outline key of the group this crumb is — worded as the sidebar words it. */
  group?: string;
}

export interface SpecCard {
  /** Where the part sits, from its outermost group down; empty for the document's head. */
  where: SpecCardCrumb[];
  /** The part's name; empty where the document's head gives none. */
  title: string;
  /**
   * Where the text writes the title, when it is a plain value a page
   * can write anew: the document's own. A part's title is its name,
   * which is no value.
   */
  titleAt?: readonly string[];
  /** The outline key of the group the card is of — its title is worded as the sidebar words it. */
  titleGroup?: string;
  method?: string;
  /** An operation's direction, where it has one in place of a method. */
  action?: AsyncApiOperationAction;
  chip?: string;
  /** The reusable part this one stands for, where the document wrote a reference. */
  ref?: SpecCardTypePart;
  deprecated: boolean;
  /**
   * Where the text writes that the part is no longer to be used, when
   * the part writes itself and a page can say it and say it no longer:
   * the names from the text's root down to the keyword, which may not
   * be written yet.
   */
  deprecatedSaidAt?: readonly string[];
  /** One quiet line under the title: a version, an operation's id, a schema's own facts. */
  subtitle?: string;
  /** Where the text writes the quiet line, when it is one plain value a page can write anew: the document's version. */
  subtitleAt?: readonly string[];
  url?: SpecCardAddress;
  /**
   * The plain values the marks, the box and the quiet line are drawn
   * from, each a field under its own keyword: a server's host, pathname
   * and protocol, a channel's address, an operation's direction, a
   * schema's type and what it says beside it. A view that draws the
   * marks, the box and the quiet line says them there alone; a page
   * whose row has a line of its own lists them first among the part's
   * fields, where it writes one anew, and draws no quiet line over
   * them.
   */
  lineFields?: SpecCardField[];
  /** Markdown, as the document wrote it. */
  description?: string;
  /**
   * Where the text writes the description, when the part writes it
   * itself and a page can write it anew: the names from the text's root
   * down to it.
   */
  descriptionAt?: readonly string[];
  /**
   * The description the part can say and does not yet, where its host
   * stands every field in place: what a page asks the text to write
   * for it.
   */
  describes?: SpecPartField;
  sections: SpecCardSection[];
  /** The card names a reference to another file. */
  external: boolean;
}

/** A card before the door says where its part sits. */
export type SpecCardBody = Omit<SpecCard, 'where' | 'external'>;

export function fieldsSection(
  heading: SpecCardHeading | null,
  fields: SpecCardField[],
  more: {
    chips?: string[];
    of?: SpecCardTypePart[];
    at?: readonly string[];
    itemsAt?: readonly string[];
    carried?: string;
  } = {},
): SpecCardSection {
  return {
    kind: 'fields',
    heading,
    chips: more.chips ?? [],
    of: more.of ?? [],
    fields,
    ...(more.at !== undefined ? { at: more.at } : {}),
    ...(more.itemsAt !== undefined ? { itemsAt: more.itemsAt } : {}),
    ...(more.carried !== undefined ? { carried: more.carried } : {}),
  };
}

/** What a part itself says, each value a field under the document's keyword for it. */
export function factsSection(
  heading: SpecCardHeading | null,
  fields: SpecCardField[],
  more: { of?: SpecCardTypePart[] } = {},
): SpecCardSection {
  return { kind: 'fields', heading, chips: [], of: more.of ?? [], fields, keywords: true };
}

/** A section of what a part can say and does not yet, in the place of the one it would then say: it holds nothing. */
export function lackedSection(heading: SpecCardHeading, lacks: SpecPartField): SpecCardSection {
  return { kind: 'fields', heading, chips: [], of: [], fields: [], lacks };
}

export function linksSection(
  heading: SpecCardHeading | null,
  links: SpecCardLink[],
  headingKey?: string,
  listAt?: readonly string[],
  among = false,
): SpecCardSection {
  return {
    kind: 'links',
    heading,
    chips: [],
    links,
    ...(headingKey !== undefined ? { headingKey } : {}),
    ...(listAt !== undefined ? { listAt } : {}),
    ...(among ? { among: true } : {}),
  };
}

/** The accepted ways to sign in; `more` is what a part that takes the document's unless it says its own says of them. */
export function waysSection(
  heading: SpecCardHeading | null,
  ways: SpecCardWay[],
  more: { whose?: SpecCardWaysOf; documentKey?: string; at?: readonly string[] } = {},
): SpecCardSection {
  return {
    kind: 'ways',
    heading,
    chips: [],
    ways,
    ...(more.whose !== undefined ? { whose: more.whose } : {}),
    ...(more.documentKey !== undefined ? { documentKey: more.documentKey } : {}),
    ...(more.at !== undefined ? { at: more.at } : {}),
  };
}

export function linesSection(heading: SpecCardHeading | null, lines: string): SpecCardSection {
  return { kind: 'lines', heading, chips: [], text: lines };
}

/** Lines of text to be read as the code they are, in the syntax they are written in. */
export function codeSection(heading: SpecCardHeading | null, lines: string, code: SpecCardCodeSyntax): SpecCardSection {
  return { kind: 'lines', heading, chips: [], text: lines, code };
}

/**
 * A schema read two ways: its whole JSON, and the sections the card
 * reads of it. `at` is where the text writes the schema, where a page
 * writes a reference in its place.
 */
export function readingsSection(
  heading: SpecCardHeading | null,
  json: string,
  sections: SpecCardSection[],
  at?: readonly string[],
): SpecCardSection {
  return { kind: 'readings', heading, chips: [], text: json, sections, ...(at !== undefined ? { at } : {}) };
}

/** What an entry written in place says, under its own heading: its mark, the part it stands for, its own words, then its sections. */
export function partsSection(
  heading: SpecCardHeading,
  sections: SpecCardSection[],
  more: {
    chips?: string[];
    ref?: SpecCardTypePart;
    summary?: string;
    description?: string;
    descriptionAt?: readonly string[];
    describes?: SpecPartField;
    at?: readonly string[];
    keyed?: SpecCardKeyLabel;
  } = {},
): SpecCardSection {
  return {
    kind: 'parts',
    heading,
    chips: more.chips ?? [],
    sections,
    ...(more.ref !== undefined ? { ref: more.ref } : {}),
    ...(more.summary !== undefined ? { summary: more.summary } : {}),
    ...(more.description !== undefined ? { description: more.description } : {}),
    ...(more.descriptionAt !== undefined ? { descriptionAt: more.descriptionAt } : {}),
    ...(more.describes !== undefined ? { describes: more.describes } : {}),
    ...(more.at !== undefined ? { at: more.at } : {}),
    ...(more.keyed !== undefined ? { keyed: more.keyed } : {}),
  };
}

/**
 * Sections that stand in for one another, each picked by its heading:
 * the kinds of thing one entry says (`kinds`), the entries of one list
 * the document writes, each named by its key (`entries`), or entries
 * that go by names their author chose (`named`). `at` is where the
 * text writes the map of the entries, where a page writes one more
 * under it.
 */
export function alternativesSection(
  sections: SpecCardSection[],
  of: 'kinds' | 'entries' | 'named' = 'kinds',
  at?: readonly string[],
): SpecCardSection {
  return {
    kind: 'alternatives',
    heading: null,
    chips: [],
    sections,
    ...(of !== 'kinds' ? { entries: true } : {}),
    ...(of === 'named' ? { aside: true } : {}),
    ...(at !== undefined ? { at } : {}),
  };
}

/** A field that says a plain value and nothing of a schema. */
export function plainField(name: string, more: Partial<Omit<SpecCardField, 'name'>> = {}): SpecCardField {
  return { name, type: [], facts: [], required: false, deprecated: false, ...more };
}
