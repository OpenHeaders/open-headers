/**
 * OpenAPI's page — an OpenAPI document as rows, read through its reader
 * (`openapi-reading`): its paths and its webhooks — a group for each,
 * its operations the rows — its reusable parts, a group for each kind
 * the text holds, its tags, then the schemes every call must carry. Its
 * servers are the head's, not a section: a page shows them beside what
 * the document says of itself. The sections stand in the order the sidebar lists
 * them, and one the text holds no part of is left out. The section of
 * paths says its operations a second way, by the tags they name, where
 * one names a tag.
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

const operationFacts: RowFacts = (reading, part, read) => {
  const summary = text(own(read.value, 'summary'));
  return {
    name: summary ?? part.under?.name ?? part.name,
    method: part.name.toUpperCase(),
    // The path it is written under: what leads its row under a tag, and its name where it says no summary.
    ...(part.under?.kind === 'paths' ? { under: part.under.name } : {}),
    ...lineOf(read.value, 'description'),
    // The tags it names, and no other part: what its section lists it by (`taggedBy`).
    relations: tagNames(reading, read).map(
      ({ text: label, outlineKey }): SpecCardLink => ({ label, ...(outlineKey !== undefined ? { outlineKey } : {}) }),
    ),
  };
};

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
 * them writes; `address` that each is named by an address, as a path is.
 */
function holdersSection(
  reading: OpenApiReading,
  kind: Listed,
  takes: (holder: OpenApiPart) => SpecInsertTarget | undefined,
  address = false,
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
      ...(address ? { address: true } : {}),
    };
  });
  return { ...head, count: groups.length, rows: [], groups };
}

/**
 * A section of paths with its operations by the tags they name too: a
 * group for each tag the document lists, in its order, then for each
 * name an operation says that the document lists none for; an operation
 * under every tag it names. None where no operation names a tag.
 */
function taggedBy(reading: OpenApiReading, section: SpecPageSection): SpecPageSection {
  const rows = section.groups.flatMap((group) => group.rows);
  const names = new Set([
    ...reading.tags.map((tag) => tag.name),
    ...rows.flatMap((row) => row.relations.map((tag) => tag.label)),
  ]);
  const groups = [...names].flatMap((name): SpecPageGroup[] => {
    const tagged = rows.filter((row) => row.relations.some((tag) => tag.label === name));
    return tagged.length > 0 ? [{ outlineKey: `${section.outlineKey}:tag:${name}`, text: name, rows: tagged }] : [];
  });
  if (groups.length === 0) return section;
  return { ...section, tagged: { groups, untagged: rows.filter((row) => row.relations.length === 0) } };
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
    // The head holds the servers: where a call goes is said beside what the document says of itself.
    ...(held(servers) ? { servers: rowsSection(reading, servers) } : {}),
    sections: [
      ...(held(paths) ? [taggedBy(reading, holdersSection(reading, paths, pathTakes, true))] : []),
      ...(held(webhooks) ? [holdersSection(reading, webhooks, () => undefined)] : []),
      ...componentsSection(reading, kinds),
      ...[tags, security].filter(held).map((kind) => rowsSection(reading, kind)),
    ],
    lacks: lacksOf([servers, paths, ...kinds, tags, security]),
  };
}
