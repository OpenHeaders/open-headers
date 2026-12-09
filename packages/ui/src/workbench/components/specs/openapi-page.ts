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
 * A section, a path and a group say what an Add at their head writes
 * (`openapi-insert`): a path written as a reference takes no operation,
 * which would stand beside its reference. A section or a kind that
 * takes a part and holds none is listed as a lack, with the Add that
 * writes its first.
 *
 * A reusable part goes by the key it is written under and is named by
 * references, so its row takes another name; a security scheme a
 * requirement asks for is named there by its name, which no rename
 * would follow, and takes none while one does (`openapi-relations`). A
 * path and a webhook are parts written under their names too: their
 * group says so, for its head.
 */

import type { SpecFormat } from '@openheaders/core/types';
import { openApiHeadFacts } from './openapi-card';
import { tagNames } from './openapi-card-readings';
import {
  type OpenApiTopSection,
  openApiComponentInsert,
  openApiPathInsert,
  openApiSectionInsert,
} from './openapi-insert';
import { OPENAPI_COMPONENT_KINDS, type OpenApiComponentKind, openApiComponentGroupKey } from './openapi-part-keys';
import type { OpenApiFollowed, OpenApiPart, OpenApiPartKind, OpenApiReading } from './openapi-reading';
import { openApiNamedBy } from './openapi-relations';
import type { SpecCardLink } from './spec-card-shapes';
import { own, text } from './spec-doc-values';
import type { SpecInsertTarget } from './spec-outline-insert';
import type { SpecPageBody, SpecPageGroup, SpecPageLack, SpecPageRow, SpecPageSection } from './spec-page-shapes';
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

/**
 * Whether a part goes by the key it is written under and every name of
 * it is a reference a rename follows: a reusable part nothing names by
 * its name.
 */
function takesName(reading: OpenApiReading, part: OpenApiPart): boolean {
  return part.path[0] === 'components' && part.path.length === 3 && openApiNamedBy(reading, part).length === 0;
}

function rowOf(reading: OpenApiReading, part: OpenApiPart): SpecPageRow {
  const read = reading.read(part);
  return {
    outlineKey: part.outlineKey,
    name: part.name,
    ...(takesName(reading, part) ? { renames: true } : {}),
    relations: [],
    ...(read.ref !== undefined ? { ref: namePart(reading, read.ref) } : {}),
    ...(own(read.value, 'deprecated') === true ? { deprecated: true } : {}),
    ...(ROW_FACTS[part.kind] ?? plainFacts)(reading, part, read),
  };
}

/** A kind of part as the page lists it: a section or a group where the text holds one, a lack where it holds none and takes one. */
interface Listed {
  outlineKey: string;
  text: string;
  insert?: SpecInsertTarget;
  parts: readonly OpenApiPart[];
}

const held = (kind: Listed) => kind.parts.length > 0;

function lacksOf(kinds: readonly Listed[]): SpecPageLack[] {
  return kinds.flatMap(({ outlineKey, text: said, insert, parts }): SpecPageLack[] =>
    parts.length === 0 && insert !== undefined ? [{ outlineKey, text: said, insert }] : [],
  );
}

function topSection(reading: OpenApiReading, section: OpenApiTopSection): Listed {
  return { outlineKey: section, text: section, insert: openApiSectionInsert(section), parts: reading[section] };
}

/** A section whose parts are each a row. */
function rowsSection(reading: OpenApiReading, kind: Listed): SpecPageSection {
  const { parts, ...head } = kind;
  return { ...head, count: parts.length, rows: parts.map((part) => rowOf(reading, part)), groups: [] };
}

/**
 * A section whose parts each list operations: a group for each, counted
 * as what the section is named for. `takes` says what an Add on one of
 * them writes.
 */
function holdersSection(
  reading: OpenApiReading,
  kind: Listed,
  takes: (holder: OpenApiPart) => SpecInsertTarget | undefined,
): SpecPageSection {
  const { parts, ...head } = kind;
  const groups = parts.map((holder): SpecPageGroup => {
    const insert = takes(holder);
    return {
      outlineKey: holder.outlineKey,
      text: holder.name,
      rows: reading.operationsOf(holder).map((operation) => rowOf(reading, operation)),
      renames: true,
      ...(insert !== undefined ? { insert } : {}),
    };
  });
  return { ...head, count: groups.length, rows: [], groups };
}

function componentKind(reading: OpenApiReading, kind: OpenApiComponentKind): Listed {
  const insert = openApiComponentInsert(kind);
  return {
    outlineKey: openApiComponentGroupKey(kind),
    text: kind,
    ...(insert !== undefined ? { insert } : {}),
    parts: reading.componentsOf(kind),
  };
}

/** The reusable parts: a group for each kind the text holds one of. */
function componentsSection(reading: OpenApiReading, kinds: readonly Listed[]): SpecPageSection[] {
  const groups = kinds
    .filter(held)
    .map(({ parts, ...head }): SpecPageGroup => ({ ...head, rows: parts.map((part) => rowOf(reading, part)) }));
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
  const servers = topSection(reading, 'servers');
  const tags = topSection(reading, 'tags');
  const paths = topSection(reading, 'paths');
  const webhooks: Listed = { outlineKey: 'webhooks', text: 'webhooks', parts: reading.webhooks };
  const kinds = OPENAPI_COMPONENT_KINDS.map((kind) => componentKind(reading, kind));
  const security = topSection(reading, 'security');
  // A path written as a reference takes no operation: one written under it would stand beside its reference.
  const pathTakes = (path: OpenApiPart) =>
    reading.read(path).ref === undefined ? openApiPathInsert(path.name) : undefined;
  return {
    head: openApiHeadFacts(reading, format),
    sections: [
      ...[servers, tags].filter(held).map((kind) => rowsSection(reading, kind)),
      ...(held(paths) ? [holdersSection(reading, paths, pathTakes)] : []),
      ...(held(webhooks) ? [holdersSection(reading, webhooks, () => undefined)] : []),
      ...componentsSection(reading, kinds),
      ...(held(security) ? [rowsSection(reading, security)] : []),
    ],
    lacks: lacksOf([servers, tags, paths, ...kinds, security]),
  };
}
