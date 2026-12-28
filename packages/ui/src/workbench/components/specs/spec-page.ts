/**
 * A spec read as a page — what a spec tab's Visual face shows, derived
 * from the text and never stored. This is the door: it hands a text's
 * document to its format's page.
 *
 * An AsyncAPI text has a page (`asyncapi-page`) and so has an OpenAPI
 * text (`openapi-page`). A text of another format, and one no reader
 * reads, has none. The page's shapes are `spec-page-shapes`; what it is
 * read from is the cards' own source (`spec-card`), so one text is
 * parsed once for both.
 *
 * A page lists the sections and the kinds of reusable part its text
 * holds none of and takes a first for, each with the Add that writes
 * it. A text that takes no part from its page is shown without them
 * (`specPageHeld`): they would say only what an Add there writes.
 *
 * An open row's body is its part's card (`buildSpecRowCard`), read when
 * the row opens. A row that stands its part's fields in place
 * (`inPlace`) has the card lead with the name the part goes by and list,
 * after what the part says, each plain value it can say and does not
 * yet (`spec-part-fields`); the description it does not say yet is the
 * card's own to stand. A list of names the card says stands among the
 * part's fields (`among`) is one of them there, after what the part
 * says; and an entry the part writes under a name — a server's
 * variable, a channel's parameter — is laid open (`laid`), with what it
 * can say and does not yet under its line.
 */

import { asyncApiPage } from './asyncapi-page';
import { openApiPage } from './openapi-page';
import { buildSpecCardOf, namesAnotherFile, type SpecCard, type SpecCardSource } from './spec-card';
import { factsSection, plainField, type SpecCardField, type SpecCardSection } from './spec-card-shapes';
import type { SpecPage, SpecPageRow, SpecPageSection } from './spec-page-shapes';
import { specFieldSaysValue, specFieldsAt, specPartFields } from './spec-part-fields';
import { fieldsIfAny } from './spec-reading-card';

export type {
  SpecPage,
  SpecPageGroup,
  SpecPageRow,
  SpecPageSection,
  SpecPageTagged,
} from './spec-page-shapes';

export function buildSpecPage(source: SpecCardSource): SpecPage | null {
  const { document, label } = source;
  if (document === null) return null;
  const { head, ...body } =
    document.format === 'asyncapi' ? asyncApiPage(document.reading, label) : openApiPage(document.reading, label);
  return { head: { where: [], ...head, external: namesAnotherFile(head) }, ...body };
}

/** A section with the groups the text holds a part of alone; none for a section the text holds no part of. */
function heldSection(section: SpecPageSection): SpecPageSection[] {
  if (section.none === true) return [];
  const groups = section.groups.filter((group) => group.none !== true);
  if (groups.length === section.groups.length) return [section];
  return groups.length === 0 ? [] : [{ ...section, groups }];
}

/** A page with what its text holds alone: no section and no kind of reusable part the text holds none of. */
export function specPageHeld({ servers, ...page }: SpecPage): SpecPage {
  return {
    ...page,
    ...(servers !== undefined && servers.none !== true ? { servers } : {}),
    sections: page.sections.flatMap(heldSection),
  };
}

/**
 * Sections led by the values a row's line is drawn from: among the
 * part's own facts where its sections start with them, as a section of
 * facts before the others where they do not.
 */
function ledBy(lineFields: SpecCardField[], sections: SpecCardSection[]): SpecCardSection[] {
  const [first, ...rest] = sections;
  return first?.kind === 'fields' && first.heading === null && first.keywords === true
    ? [{ ...first, fields: [...lineFields, ...first.fields] }, ...rest]
    : [factsSection(null, lineFields), ...sections];
}

const DESCRIPTION = 'description';

/**
 * The name a row's part goes by, as the first of its fields, where a
 * page writes that name anew: under the keyword the part says it by,
 * where it says it as a value; under the word for an address, where the
 * part is written under one and goes by it alone. None for a part whose
 * name is no text of its own — an operation its channel writes that
 * says no id: what it could go by is a field it lacks.
 */
function nameField(row: SpecPageRow): SpecCardField[] {
  if (row.renames !== true) return [];
  const type = [{ text: row.name }];
  if (row.named !== undefined) return [plainField(row.named, { type, renames: row.outlineKey })];
  const word = row.under === row.name ? 'address' : 'name';
  return [plainField(word, { type, unkeyed: true, renames: row.outlineKey })];
}

/**
 * The names a section says stand among its part's fields, as one of
 * them: under the keyword the section is of, each name the link it was,
 * saying where the list is written and the sentence the section says.
 * None for any other section.
 */
function amongField(section: SpecCardSection): SpecCardField[] {
  if (section.kind !== 'links' || section.among !== true || section.heading?.kind !== 'group') return [];
  const type = section.links.map(({ label, outlineKey }) => ({
    text: label,
    ...(outlineKey !== undefined ? { outlineKey } : {}),
  }));
  return [
    plainField(section.heading.text, {
      type,
      marks: true,
      ...(section.listAt !== undefined ? { listAt: section.listAt } : {}),
      ...(section.note !== undefined ? { note: section.note } : {}),
    }),
  ];
}

/**
 * An entry a part writes under a name, laid open: what it can say and
 * does not yet stands under its line, each a field that says no value,
 * after what it says by sections of its own. One the text takes no
 * field under reads as it did.
 */
function laidOpen(source: SpecCardSource, field: SpecCardField): SpecCardField {
  if (field.at === undefined) return field;
  const lacked = specFieldsAt(source, field.at).map((lack) => plainField(lack.keyword, { lacks: lack }));
  const sections = [...(field.sections ?? []), ...fieldsIfAny(lacked)];
  return { ...field, laid: true, ...(sections.length > 0 ? { sections } : {}) };
}

/** A section with the entries it lists by their names laid open; what a part itself says has none. */
function withEntriesLaid(source: SpecCardSource, section: SpecCardSection): SpecCardSection {
  if (section.kind !== 'fields' || section.keywords === true) return section;
  return { ...section, fields: section.fields.map((field) => laidOpen(source, field)) };
}

/**
 * A row's card with its part's fields in place: the name first, then
 * what the part says, the names that stand among its fields, then each
 * plain value it can say and does not yet, in the order its format
 * lists them. A description is no fact: one the part lacks is the
 * card's to say apart. The entries its sections list by name are laid
 * open.
 */
function inPlace(source: SpecCardSource, card: SpecCard, row: SpecPageRow): SpecCard {
  const lacked = specPartFields(source, row.outlineKey).filter((field) => specFieldSaysValue(source, field));
  const describes = lacked.find((field) => field.keyword === DESCRIPTION);
  const prompts = lacked
    .filter((field) => field.keyword !== DESCRIPTION)
    .map((field) => plainField(field.keyword, { lacks: field }));
  const among = card.sections.flatMap(amongField);
  const [first, ...rest] = card.sections
    .filter((section) => amongField(section).length === 0)
    .map((section) => withEntriesLaid(source, section));
  const sections =
    first?.kind === 'fields' && first.heading === null && first.keywords === true
      ? [{ ...first, fields: [...nameField(row), ...first.fields, ...among, ...prompts] }, ...rest]
      : [...fieldsIfAny([...nameField(row), ...among, ...prompts]), ...(first !== undefined ? [first] : []), ...rest];
  return { ...card, sections, ...(describes !== undefined ? { describes } : {}) };
}

/** A card led by the values its row's line is drawn from. */
function lineLed(card: SpecCard | null): SpecCard | null {
  if (card === null || card.lineFields === undefined) return card;
  const [first, ...rest] = card.sections;
  const sections =
    first?.kind === 'readings'
      ? [{ ...first, sections: ledBy(card.lineFields, first.sections) }, ...rest]
      : ledBy(card.lineFields, card.sections);
  return { ...card, sections };
}

/**
 * The card an open row's body draws; null for a key the outline does
 * not hold. The row's own line holds the mark and the box, so the
 * values they are drawn from lead the part's fields, each under its own
 * keyword: the body is where a page writes a value anew. What a card's
 * quiet line says is among them — a schema's facts — so a row's body
 * draws the fields and no quiet line. A part read two ways — a schema,
 * as its JSON and as its fields — has them lead its fields, where a
 * page writes them. `row` where the row stands its part's fields in
 * place.
 */
export function buildSpecRowCard(source: SpecCardSource, outlineKey: string, row?: SpecPageRow): SpecCard | null {
  const card = lineLed(buildSpecCardOf(source, outlineKey));
  return card !== null && row?.inPlace === true ? inPlace(source, card, row) : card;
}
