/**
 * OpenAPI's page — an OpenAPI document as rows, read through its reader
 * (`openapi-reading`): its servers and its tags, its paths and its
 * webhooks — a group for each, its operations the rows — its reusable
 * parts, a group for each kind the text holds, then the schemes every
 * call must carry. The sections stand in the order the sidebar lists
 * them, and one the text holds no part of is left out.
 *
 * A row reads only what it shows folded. An operation: its method, what
 * it is called — its summary, or the path or the webhook it is listed
 * under where it says none — and the tags it names. Any other part its
 * name and its mark: the place a parameter is carried in, the type any
 * other says. Every row says one line of what its part is for: its
 * summary, or the first line of its description, since the format gives
 * most kinds no summary; an operation's summary is its name, so its
 * line is its description's. A part's card is read when its row is
 * opened, not here.
 *
 * The page is read alone as yet: a head says no Add, and no lack is
 * listed.
 */

import type { SpecFormat } from '@openheaders/core/types';
import { openApiHeadFacts } from './openapi-card';
import { tagNames } from './openapi-card-readings';
import { OPENAPI_COMPONENT_KINDS, openApiComponentGroupKey } from './openapi-part-keys';
import type { OpenApiFollowed, OpenApiPart, OpenApiPartKind, OpenApiReading } from './openapi-reading';
import type { SpecCardLink } from './spec-card-shapes';
import { own, text } from './spec-doc-values';
import type { SpecPageBody, SpecPageGroup, SpecPageRow, SpecPageSection } from './spec-page-shapes';
import { namePart } from './spec-reading-card';

type RowFacts = (reading: OpenApiReading, part: OpenApiPart, read: OpenApiFollowed) => Partial<SpecPageRow>;

/** One line of what a part is for: the first it says under one of the keywords, a text of many lines cut to its first. */
function lineOf(value: unknown, ...keywords: string[]): Pick<SpecPageRow, 'summary'> {
  for (const keyword of keywords) {
    const line = text(own(value, keyword))
      ?.split(/\r?\n/)
      .find((written) => written.trim() !== '');
    if (line !== undefined) return { summary: line.trim() };
  }
  return {};
}

const operationFacts: RowFacts = (reading, part, read) => ({
  name: text(own(read.value, 'summary')) ?? part.under?.name ?? part.name,
  method: part.name.toUpperCase(),
  ...lineOf(read.value, 'description'),
  relations: tagNames(reading, read).map(
    ({ text: label, outlineKey }): SpecCardLink => ({ label, ...(outlineKey !== undefined ? { outlineKey } : {}) }),
  ),
});

const parameterFacts: RowFacts = (_reading, _part, { value }) => {
  const place = text(own(value, 'in'));
  return { ...lineOf(value, 'summary', 'description'), ...(place !== undefined ? { chip: place } : {}) };
};

/** A part with no row reading of its own: a type it says is its mark. */
const plainFacts: RowFacts = (_reading, _part, { value }) => {
  const type = text(own(value, 'type'));
  return { ...lineOf(value, 'summary', 'description'), ...(type !== undefined ? { chip: type } : {}) };
};

const ROW_FACTS: Partial<Record<OpenApiPartKind, RowFacts>> = {
  operations: operationFacts,
  parameters: parameterFacts,
};

function rowOf(reading: OpenApiReading, part: OpenApiPart): SpecPageRow {
  const read = reading.read(part);
  return {
    outlineKey: part.outlineKey,
    name: part.name,
    relations: [],
    ...(read.ref !== undefined ? { ref: namePart(reading, read.ref) } : {}),
    ...(own(read.value, 'deprecated') === true ? { deprecated: true } : {}),
    ...(ROW_FACTS[part.kind] ?? plainFacts)(reading, part, read),
  };
}

/** A section whose parts are each a row; none for a section the text holds no part of. */
function listed(reading: OpenApiReading, outlineKey: string, parts: readonly OpenApiPart[]): SpecPageSection[] {
  if (parts.length === 0) return [];
  return [
    { outlineKey, text: outlineKey, count: parts.length, rows: parts.map((part) => rowOf(reading, part)), groups: [] },
  ];
}

/** A section whose parts each list operations: a group for each, counted as what the section is named for. */
function holding(reading: OpenApiReading, outlineKey: string, holders: readonly OpenApiPart[]): SpecPageSection[] {
  if (holders.length === 0) return [];
  const groups = holders.map(
    (holder): SpecPageGroup => ({
      outlineKey: holder.outlineKey,
      text: holder.name,
      rows: reading.operationsOf(holder).map((operation) => rowOf(reading, operation)),
    }),
  );
  return [{ outlineKey, text: outlineKey, count: groups.length, rows: [], groups }];
}

/** The reusable parts: a group for each kind the text holds one of. */
function components(reading: OpenApiReading): SpecPageSection[] {
  const groups = OPENAPI_COMPONENT_KINDS.flatMap((kind): SpecPageGroup[] => {
    const parts = reading.componentsOf(kind);
    if (parts.length === 0) return [];
    return [
      { outlineKey: openApiComponentGroupKey(kind), text: kind, rows: parts.map((part) => rowOf(reading, part)) },
    ];
  });
  if (groups.length === 0) return [];
  return [
    {
      outlineKey: 'components',
      text: 'components',
      count: groups.reduce((count, group) => count + group.rows.length, 0),
      rows: [],
      groups,
    },
  ];
}

export function openApiPage(reading: OpenApiReading, format: SpecFormat): SpecPageBody {
  return {
    head: openApiHeadFacts(reading, format),
    sections: [
      ...listed(reading, 'servers', reading.servers),
      ...listed(reading, 'tags', reading.tags),
      ...holding(reading, 'paths', reading.paths),
      ...holding(reading, 'webhooks', reading.webhooks),
      ...components(reading),
      ...listed(reading, 'security', reading.security),
    ],
    lacks: [],
  };
}
