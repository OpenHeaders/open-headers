/**
 * OpenAPI's page — an OpenAPI document as rows, read through its reader
 * (`openapi-reading`): its paths and its webhooks — a group for each,
 * its operations the rows — its reusable parts, a group for each kind,
 * its tags, then the schemes every call must carry. Its
 * servers are the head's, not a section: a page shows them beside what
 * the document says of itself, and a server that goes by a name
 * (`openapi-servers`) says its URL apart, as where it is reached; the servers of a text that says where it is
 * served in parts take no Add, since such a text lists none. The sections stand in the order the sidebar lists
 * them. The section of
 * paths says its operations a second way, by the tags they name, where
 * one names a tag.
 *
 * A row reads only what it shows folded. An operation: its method, what
 * it is called — its summary, or the path or the webhook it is listed
 * under where it says none — and the tags it names. Any other part its
 * name and its mark: the place a parameter is carried in, the type of
 * the schema a reusable content type says, the type any other says. Every row says one line of what its part is for: its
 * summary, or the first line of its description, since the format gives
 * most kinds no summary; an operation's summary is its name, so its
 * line is its description's. A part's card is read when its row is
 * opened, not here.
 *
 * A section, a path and a group say what an Add at their head writes
 * (`openapi-insert`): a path written as a reference takes no operation,
 * which would stand beside its reference. A section or a kind of
 * reusable part that takes a part and holds none stands all the same,
 * saying it holds none, with the Add that writes its first — the
 * servers too, in the head; among the reusable parts the kinds the text
 * holds come first. One that takes none is left out while it holds
 * none.
 *
 * A reusable part goes by the key it is written under and is named by
 * references, so its row takes another name; a security scheme a
 * requirement asks for is named there by its name, which no rename
 * would follow, and takes none while one does (`openapi-relations`). A
 * path and a webhook are parts written under their names too: their
 * group says so, for its head.
 */

import { openApiTagGroupedUnder } from '@openheaders/core/openapi-tags';
import { openApiHeadFacts } from './openapi-card';
import { tagNames } from './openapi-card-readings';
import {
  type OpenApiTopSection,
  openApiComponentInsert,
  openApiPathInsert,
  openApiSectionInsert,
} from './openapi-insert';
import { openApiMediaTyped } from './openapi-media-card';
import { OPENAPI_COMPONENT_KINDS, type OpenApiComponentKind, openApiComponentGroupKey } from './openapi-part-keys';
import { isOpenApiComponentKind } from './openapi-parts';
import type { OpenApiFollowed, OpenApiPart, OpenApiPartKind, OpenApiReading } from './openapi-reading';
import { openApiNamedBy } from './openapi-relations';
import { openApiServerName } from './openapi-servers';
import { openApiTagsOf, openApiTagsStanding } from './openapi-tags';
import type { SpecCardLink } from './spec-card-shapes';
import { own, text } from './spec-doc-values';
import type { SpecInsertTarget } from './spec-outline-insert';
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

const operationFacts: RowFacts = (reading, part, read) => {
  const summary = text(own(read.value, 'summary'));
  return {
    name: summary ?? part.under?.name ?? part.name,
    ...(part.method !== undefined ? { method: part.method } : {}),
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

/** A reusable content type: the type of its schema is its mark; the format gives it no line to say what it is for. */
const mediaTypeFacts: RowFacts = (reading, _part, { value }) => {
  const { typed } = openApiMediaTyped(reading, value);
  return typed !== undefined ? { chip: typed } : {};
};

/** A part with no row reading of its own: a type it says is its mark. */
const plainFacts: RowFacts = (_reading, _part, { value }) => {
  const type = text(own(value, 'type'));
  return { ...lineOf(value, 'summary', 'description'), ...(type !== undefined ? { chip: type } : {}) };
};

/** A tag: what it says it is for is its mark (`openapi-tags`). */
const tagFacts: RowFacts = (reading, part, { value }) => {
  const kind = openApiTagsOf(reading).byName.get(part.name)?.kind;
  return { ...lineOf(value, 'summary', 'description'), ...(kind !== undefined ? { chip: kind } : {}) };
};

/**
 * A server: one that goes by a name (`openapi-servers`) says its URL
 * apart, as where it is reached. One that goes by none is named by its
 * URL and says no place beside it.
 */
const serverFacts: RowFacts = (reading, part, read) => {
  const url = text(own(read.value, 'url'));
  const named = openApiServerName(reading, part) !== undefined;
  return { ...plainFacts(reading, part, read), ...(named && url !== undefined ? { place: url } : {}) };
};

const ROW_FACTS: Partial<Record<OpenApiPartKind, RowFacts>> = {
  operations: operationFacts,
  parameters: parameterFacts,
  mediaTypes: mediaTypeFacts,
  servers: serverFacts,
  tags: tagFacts,
};

/**
 * Whether a part goes by the key it is written under and every name of
 * it is a reference a rename follows: a reusable part nothing names by
 * its name.
 */
function takesName(reading: OpenApiReading, part: OpenApiPart): boolean {
  return isOpenApiComponentKind(part.kind) && openApiNamedBy(reading, part).length === 0;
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

/** A kind of part as the page lists it: a section or a group, of the parts the text holds of it. */
interface Listed {
  outlineKey: string;
  text: string;
  insert?: SpecInsertTarget;
  parts: readonly OpenApiPart[];
}

const held = (kind: Listed) => kind.parts.length > 0;

/** Whether the page lists a kind: the text holds a part of it, or takes a first. */
const stands = (kind: Listed) => held(kind) || kind.insert !== undefined;

/** That the text holds no part of a kind the page lists. */
const noneOf = (kind: Listed): Pick<SpecPageSection, 'none'> => (held(kind) ? {} : { none: true });

/** A kind's section where the page lists it: as `built` reads it, saying so where the text holds none of the kind. */
function sectionOf(kind: Listed, built: (kind: Listed) => SpecPageSection): SpecPageSection[] {
  return stands(kind) ? [{ ...built(kind), ...noneOf(kind) }] : [];
}

function topSection(reading: OpenApiReading, section: OpenApiTopSection): Listed {
  return { outlineKey: section, text: section, insert: openApiSectionInsert(section), parts: reading[section] };
}

/** The servers: a text that says where it is served in parts lists none, and takes none more. */
function serversListed(reading: OpenApiReading): Listed {
  const { insert, ...listed } = topSection(reading, 'servers');
  return reading.serverRule.inParts ? listed : { ...listed, insert };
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
 * The tags, a row each, in the order they stand: a tag's row after its
 * parent's, saying the tags it stands under (`openapi-tags`).
 */
function tagsSection(reading: OpenApiReading, kind: Listed): SpecPageSection {
  const { parts, ...head } = kind;
  const rows = openApiTagsStanding(reading).map(
    ({ part, parents }): SpecPageRow => ({
      ...rowOf(reading, part),
      ...(parents.length > 0 ? { way: [...parents] } : {}),
    }),
  );
  return { ...head, count: parts.length, rows, groups: [] };
}

/**
 * A section of paths with its operations by the tags they name too: a
 * group for each tag the document lists that operations are listed
 * under (`openapi-tags`), in the order the tags stand — a tag's group
 * after its parent's, read by the tag's summary and saying the way down
 * to it as its parents' own heads read — then for each name an
 * operation says that the document lists none for; an operation under
 * every such tag it names. A tag no operation names is listed where a
 * tag under it is. The operations under no group — those that name no
 * tag, or only tags that mark them — are the rest. None where no
 * operation names a tag that lists them.
 */
function taggedBy(reading: OpenApiReading, section: SpecPageSection): SpecPageSection {
  const rows = section.groups.flatMap((group) => group.rows);
  const tags = openApiTagsOf(reading);
  const said = new Set(rows.flatMap((row) => row.relations.map((tag) => tag.label)));
  const names = [
    ...tags.places.filter((place) => place.groups).map((place) => place.name),
    ...[...said].filter((name) => !tags.byName.has(name)),
  ];
  const taggedWith = (name: string) => rows.filter((row) => row.relations.some((tag) => tag.label === name));
  const listed = new Set<string>();
  for (const name of names) {
    if (!said.has(name)) continue;
    listed.add(name);
    for (const parent of openApiTagGroupedUnder(tags, name)) listed.add(parent);
  }
  const groups = names
    .filter((name) => listed.has(name))
    .map((name): SpecPageGroup => {
      const heading = tags.byName.get(name)?.summary;
      const way = openApiTagGroupedUnder(tags, name).map((parent) => tags.byName.get(parent)?.summary ?? parent);
      return {
        outlineKey: `${section.outlineKey}:tag:${name}`,
        text: name,
        rows: taggedWith(name),
        ...(heading !== undefined ? { heading } : {}),
        ...(way.length > 0 ? { way } : {}),
      };
    });
  if (groups.length === 0) return section;
  const grouped = new Set(groups.flatMap((group) => group.rows));
  return { ...section, tagged: { groups, untagged: rows.filter((row) => !grouped.has(row)) } };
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

/** The reusable parts: a group for each kind the text holds one of, then for each it holds none of and takes a first for. */
function componentsSection(reading: OpenApiReading, kinds: readonly Listed[]): SpecPageSection[] {
  const groups = [...kinds.filter(held), ...kinds.filter((kind) => !held(kind) && stands(kind))].map(
    (kind): SpecPageGroup => {
      const { parts, ...head } = kind;
      return { ...head, rows: parts.map((part) => rowOf(reading, part)), ...noneOf(kind) };
    },
  );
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

export function openApiPage(reading: OpenApiReading, label: string): SpecPageBody {
  const servers = serversListed(reading);
  const tags = topSection(reading, 'tags');
  const paths = topSection(reading, 'paths');
  const webhooks: Listed = { outlineKey: 'webhooks', text: 'webhooks', parts: reading.webhooks };
  const kinds = OPENAPI_COMPONENT_KINDS.map((kind) => componentKind(reading, kind));
  const security = topSection(reading, 'security');
  // A path written as a reference takes no operation: one written under it would stand beside its reference.
  const pathTakes = (path: OpenApiPart) =>
    reading.read(path).ref === undefined ? openApiPathInsert(path.name) : undefined;
  const [headServers] = sectionOf(servers, (kind) => rowsSection(reading, kind));
  return {
    head: openApiHeadFacts(reading, label),
    // The head holds the servers: where a call goes is said beside what the document says of itself.
    ...(headServers !== undefined ? { servers: headServers } : {}),
    sections: [
      ...sectionOf(paths, (kind) => taggedBy(reading, holdersSection(reading, kind, pathTakes, true))),
      ...sectionOf(webhooks, (kind) => holdersSection(reading, kind, () => undefined)),
      ...componentsSection(reading, kinds),
      ...sectionOf(tags, (kind) => tagsSection(reading, kind)),
      ...sectionOf(security, (kind) => rowsSection(reading, kind)),
    ],
  };
}
