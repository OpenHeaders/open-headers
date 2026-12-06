/**
 * A spec read as a page — what a spec tab's Visual face shows, derived
 * from the text and never stored. This is the door: it hands a text's
 * document to its format's page.
 *
 * An AsyncAPI 3 text has a page (`asyncapi-page`). A text of another
 * format, and one no reader reads, has none. The page's shapes are
 * `spec-page-shapes`; what it is read from is the cards' own source
 * (`spec-card`), so one text is parsed once for both.
 */

import { asyncApiPage } from './asyncapi-page';
import { namesAnotherFile, type SpecCardSource } from './spec-card';
import type { SpecPage } from './spec-page-shapes';

export type { SpecPage, SpecPageGroup, SpecPageLack, SpecPageRow, SpecPageSection } from './spec-page-shapes';

export function buildSpecPage(source: SpecCardSource): SpecPage | null {
  const { document, format } = source;
  if (document?.format !== 'asyncapi') return null;
  const { head, ...body } = asyncApiPage(document.reading, format);
  return { head: { where: [], ...head, external: namesAnotherFile(head) }, ...body };
}
