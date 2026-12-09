/**
 * A spec read as a page — what a spec tab's Visual face shows, derived
 * from the text and never stored. This is the door: it hands a text's
 * document to its format's page.
 *
 * An AsyncAPI 3 text has a page (`asyncapi-page`) and so has an OpenAPI
 * text (`openapi-page`). A text of another format, and one no reader
 * reads, has none. The page's shapes are `spec-page-shapes`; what it is
 * read from is the cards' own source (`spec-card`), so one text is
 * parsed once for both.
 *
 * An open row's body is its part's card (`buildSpecRowCard`), read when
 * the row opens.
 *
 * Whether a page also writes its text is its format's to say
 * (`specPageWrites`): AsyncAPI's does, OpenAPI's is read alone as yet.
 */

import type { SpecFormat } from '@openheaders/core/types';
import { asyncApiPage } from './asyncapi-page';
import { openApiPage } from './openapi-page';
import { buildSpecCardOf, namesAnotherFile, type SpecCard, type SpecCardSource } from './spec-card';
import { factsSection } from './spec-card-shapes';
import type { SpecPage } from './spec-page-shapes';

export type { SpecPage, SpecPageGroup, SpecPageLack, SpecPageRow, SpecPageSection } from './spec-page-shapes';

/** Whether a format's page writes its text: adds a part, takes one out, gives one another name or a value another text. */
export function specPageWrites(format: SpecFormat): boolean {
  return format === 'asyncapi';
}

export function buildSpecPage(source: SpecCardSource): SpecPage | null {
  const { document, format } = source;
  if (document === null) return null;
  const { head, ...body } =
    document.format === 'asyncapi' ? asyncApiPage(document.reading, format) : openApiPage(document.reading, format);
  return { head: { where: [], ...head, external: namesAnotherFile(head) }, ...body };
}

/**
 * The card an open row's body draws; null for a key the outline does
 * not hold. The row's own line holds the mark and the box, so the
 * values they are drawn from lead the part's fields, each under its own
 * keyword: the body is where a page writes a value anew. What a card's
 * quiet line says is among them — a schema's facts — so a row's body
 * draws the fields and no quiet line.
 */
export function buildSpecRowCard(source: SpecCardSource, outlineKey: string): SpecCard | null {
  const card = buildSpecCardOf(source, outlineKey);
  if (card === null || card.lineFields === undefined) return card;
  const [first, ...rest] = card.sections;
  const sections =
    first?.kind === 'fields' && first.heading === null && first.keywords === true
      ? [{ ...first, fields: [...card.lineFields, ...first.fields] }, ...rest]
      : [factsSection(null, card.lineFields), ...card.sections];
  return { ...card, sections };
}
