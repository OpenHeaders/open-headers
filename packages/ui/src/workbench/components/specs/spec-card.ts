/**
 * A spec part's card — what the preview shows for the part the caret is
 * in, derived from the text and never stored. This is the door: it
 * reads a text once for all its cards and hands a part to its format.
 *
 * Every part has a card. An OpenAPI part and an AsyncAPI 3 part read
 * their document's reader (`openapi-card` and `openapi-reading`,
 * `asyncapi-card` and `asyncapi-reading`); a part of the other formats,
 * and any part the document says nothing more about, reads the outline
 * alone (`outline-card`): its name, a declared type, what it holds. The
 * card's shapes are `spec-card-shapes`.
 */

import type { SpecFormat } from '@openheaders/core/types';
import { asyncApiHeadCard, asyncApiPartCard } from './asyncapi-card';
import { type AsyncApiReading, readAsyncApiDocument } from './asyncapi-reading';
import { openApiHeadCard, openApiPartCard } from './openapi-card';
import { type OpenApiReading, readOpenApiDocument } from './openapi-reading';
import { findOutlineChain, type OutlineStep, outlineCard, outlineHeadCard, walkOutlineChain } from './outline-card';
import type { SpecCard, SpecCardBody, SpecCardCrumb, SpecCardSection } from './spec-card-shapes';
import { parseSpecDocument } from './spec-doc-path';
import type { SpecOutlineNode } from './spec-outline';
import { specTextLabel } from './spec-said-version';

export type {
  SpecCard,
  SpecCardAddress,
  SpecCardCodeSyntax,
  SpecCardCrumb,
  SpecCardFact,
  SpecCardField,
  SpecCardHeading,
  SpecCardHeadingLabel,
  SpecCardKeyLabel,
  SpecCardLink,
  SpecCardNote,
  SpecCardScheme,
  SpecCardSection,
  SpecCardTypePart,
  SpecCardWay,
  SpecCardWaysOf,
} from './spec-card-shapes';

/** A text's document as its format's cards read it: through the format's reader. */
export type SpecCardDocument =
  | { format: 'openapi'; reading: OpenApiReading }
  | { format: 'asyncapi'; reading: AsyncApiReading };

export interface SpecCardSource {
  format: SpecFormat;
  /** The format as the text says it: its family's name and the version the text declares. */
  label: string;
  groups: readonly SpecOutlineNode[];
  /** Null for a format whose cards read the outline alone, and for a text no reader reads. */
  document: SpecCardDocument | null;
}

function readDocument(
  content: string,
  format: SpecFormat,
  groups: readonly SpecOutlineNode[],
): SpecCardDocument | null {
  if (format !== 'openapi-3.0' && format !== 'openapi-3.1' && format !== 'asyncapi') return null;
  try {
    const doc = parseSpecDocument(content);
    if (doc === null) return null;
    if (format === 'asyncapi') {
      const reading = readAsyncApiDocument(doc, content, groups);
      return reading === null ? null : { format: 'asyncapi', reading };
    }
    const reading = readOpenApiDocument(doc, content, groups);
    return reading === null ? null : { format: 'openapi', reading };
  } catch {
    // A document whose aliases cannot be written out reads as the outline alone.
    return null;
  }
}

/**
 * What the cards of one text are read from. An OpenAPI or AsyncAPI text
 * is parsed here, once for all its cards; the other formats bring their
 * outline.
 */
export function readSpecCardSource(
  content: string,
  format: SpecFormat,
  groups: readonly SpecOutlineNode[],
): SpecCardSource {
  return {
    format,
    label: specTextLabel(content, format),
    groups,
    document: readDocument(content, format, groups),
  };
}

function headCard({ label, groups, document }: SpecCardSource): SpecCardBody {
  if (document === null) return outlineHeadCard(label, groups);
  return document.format === 'openapi'
    ? openApiHeadCard(document.reading, label)
    : asyncApiHeadCard(document.reading, label);
}

function partCard({ document }: SpecCardSource, steps: readonly OutlineStep[]): SpecCardBody {
  const { node } = steps[steps.length - 1];
  const base = outlineCard(node, steps[steps.length - 2]?.node.label ?? '');
  if (document === null) return base;
  return document.format === 'openapi'
    ? openApiPartCard(document.reading, node.key, base)
    : asyncApiPartCard(document.reading, node.key, base);
}

/** Whether a card names a reference to another file. */
export function namesAnotherFile(body: SpecCardBody): boolean {
  const elsewhere = (section: SpecCardSection): boolean => {
    if (section.ref?.external === true) return true;
    if (section.kind === 'links') return section.links.some((link) => link.external === true);
    // A scheme is named by its name, never by a reference.
    if (section.kind === 'lines' || section.kind === 'ways') return false;
    if (section.kind === 'parts' || section.kind === 'alternatives' || section.kind === 'readings') {
      return section.sections.some(elsewhere);
    }
    return (
      section.of.some((part) => part.external === true) ||
      section.fields.some((field) => field.ref?.external === true || field.type.some((part) => part.external === true))
    );
  };
  return body.ref?.external === true || body.sections.some(elsewhere);
}

/**
 * The card of the part at the end of a chain of outline keys — the
 * caret's part. An empty chain is the document's head; a chain the
 * outline holds only the start of gives the card of the part it does
 * hold.
 */
export function buildSpecCard(source: SpecCardSource, chain: readonly string[]): SpecCard {
  const steps = walkOutlineChain(source.groups, chain);
  const where = steps.map(
    ({ node }): SpecCardCrumb => ({ text: node.label, ...(node.kind === 'group' ? { group: node.key } : {}) }),
  );
  const body = steps.length === 0 ? headCard(source) : partCard(source, steps);
  return { where, ...body, external: namesAnotherFile(body) };
}

/** The card of the part an outline key is the row of; null for a key the outline does not hold. */
export function buildSpecCardOf(source: SpecCardSource, outlineKey: string): SpecCard | null {
  const chain = findOutlineChain(source.groups, outlineKey);
  return chain.length === 0 ? null : buildSpecCard(source, chain);
}
