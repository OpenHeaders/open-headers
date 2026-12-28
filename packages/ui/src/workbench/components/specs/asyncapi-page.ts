/**
 * AsyncAPI's page — an AsyncAPI document as rows, read through its
 * reader (`asyncapi-reading`): its servers, channels and operations,
 * then its reusable parts, a group for each kind, then the tags it
 * lists as its own.
 *
 * A row reads only what it shows folded. A server, a channel and an
 * operation are their name and where they are reached, no more: a
 * server its host and its protocol, a channel its address, an operation
 * its direction, its channel's address and that it says a reply. Any
 * other part its summary and the type it says; a tag of the document's
 * own the first line of what it says it is for, and how many parts say
 * it (`asyncapi-tags`). A part's card is read
 * when its row is opened, not here. A server's, a channel's and an
 * operation's parts start folded there (`folds`), each saying how many
 * it holds: those say more than a row's body has the room to start open.
 * Their bodies lead with the part's name and stand what it can say in
 * place (`inPlace`).
 *
 * A channel written under its address goes by it alone: its row is
 * named by where it is written and has no box. An operation such a
 * channel writes says the word it is written under (`said`), which its
 * mark then reads in place of the page's own word for its direction.
 *
 * A section and a group say what an Add at their head writes
 * (`asyncapi-insert`). A section or a kind of reusable part the text
 * holds none of stands all the same where the text takes a first,
 * saying it holds none, with the Add that writes that first; among the
 * reusable parts the kinds the text holds come first. The kinds are the
 * ones the text's version keeps a section for. In a text whose channels
 * write their operations themselves, Operations says an Add while a
 * channel has room for one, and none after: it then stands only while
 * it holds an operation.
 *
 * A tag of the document's own goes by the name it says, which is a
 * value of its own and no key: its row takes no other name.
 */

import { ASYNCAPI_OPERATION_ID } from '@openheaders/core/asyncapi';
import { asyncApiHeadFacts } from './asyncapi-card';
import {
  ASYNCAPI_TAG_INSERT,
  type AsyncApiTopSection,
  asyncApiComponentInsert,
  asyncApiSectionInsert,
  asyncApiTakesOperation,
} from './asyncapi-insert';
import { actionOf, addressOf, channelOf } from './asyncapi-links';
import { ASYNCAPI_COMPONENT_KINDS, type AsyncApiComponentKind, asyncApiComponentGroupKey } from './asyncapi-part-keys';
import type { AsyncApiFollowed, AsyncApiPart, AsyncApiReading } from './asyncapi-reading';
import { asyncApiTagUsers } from './asyncapi-tags';
import { own, text, valueAt } from './spec-doc-values';
import type { SpecInsertTarget } from './spec-outline-insert';
import type { SpecPageBody, SpecPageGroup, SpecPageRow, SpecPageSection } from './spec-page-shapes';
import { namePart } from './spec-reading-card';

const TOP_SECTIONS: readonly AsyncApiTopSection[] = ['servers', 'channels', 'operations'];

type RowFacts = (reading: AsyncApiReading, part: AsyncApiPart, read: AsyncApiFollowed) => Partial<SpecPageRow>;

const serverFacts: RowFacts = (reading, _part, { value }) => {
  const { serverHost, serverPath } = reading.rule;
  const host = text(own(value, serverHost));
  const pathname = serverPath !== null ? text(own(value, serverPath)) : undefined;
  const protocol = text(own(value, 'protocol'));
  return {
    ...(host !== undefined ? { place: `${host}${pathname ?? ''}` } : {}),
    ...(protocol !== undefined ? { protocol } : {}),
  };
};

const channelFacts: RowFacts = (reading, part) => {
  const address = addressOf(reading, part);
  if (address === undefined) return {};
  // A channel written under its address is named by where it is written, and says it once.
  return address === part.name && reading.rule.inChannels ? { under: address } : { place: address };
};

const operationFacts: RowFacts = (reading, part, { value, path }) => {
  const action = actionOf(reading, part);
  const on = channelOf(reading, part);
  const channel = reading.follow(own(value, 'channel'), [...path, 'channel']);
  // A channel named through more than one reference is read where the references end.
  const address = on !== undefined ? addressOf(reading, on) : text(own(channel.value, 'address'));
  return {
    ...(action !== undefined ? { action } : {}),
    ...(part.written !== undefined ? { said: part.written.key } : {}),
    ...(own(value, 'reply') !== undefined ? { reply: true } : {}),
    ...(address !== undefined ? { place: address } : {}),
  };
};

/** A part with no row reading of its own: its summary, and a type it says is its mark. */
const plainFacts: RowFacts = (_reading, _part, { value }) => {
  const summary = text(own(value, 'summary'));
  const type = text(own(value, 'type'));
  return { ...(summary !== undefined ? { summary } : {}), ...(type !== undefined ? { chip: type } : {}) };
};

/** What a server, a channel and an operation say on their line: the parts of each start folded in its open row. */
const ROW_FACTS: Partial<Record<AsyncApiComponentKind, RowFacts>> = {
  servers: serverFacts,
  channels: channelFacts,
  operations: operationFacts,
};

/**
 * Whether a part's name is one a page writes anew: the key it is
 * written under, which every reference to it follows, and what names it
 * by its name where the text names so (`asyncapi-names`) — or, of an
 * operation its channel writes, the id it says, where it says one.
 */
function renames(reading: AsyncApiReading, part: AsyncApiPart): boolean {
  if (reading.tags.includes(part)) return false;
  return part.written === undefined || text(own(valueAt(reading.root, part.path), ASYNCAPI_OPERATION_ID)) !== undefined;
}

function rowOf(reading: AsyncApiReading, part: AsyncApiPart): SpecPageRow {
  const read = reading.read(part);
  const renamed = renames(reading, part);
  return {
    outlineKey: part.outlineKey,
    name: part.name,
    ...(renamed ? { renames: true } : {}),
    // An operation its channel writes goes by the id it says, which is a value of its own.
    ...(renamed && part.written !== undefined ? { named: ASYNCAPI_OPERATION_ID } : {}),
    relations: [],
    ...(read.ref !== undefined ? { ref: namePart(reading, read.ref) } : {}),
    ...(ROW_FACTS[part.kind] !== undefined ? { folds: true, inPlace: true } : {}),
    ...(ROW_FACTS[part.kind] ?? plainFacts)(reading, part, read),
  };
}

/** The document's own tags, a row each: the first line of what it is for, and how many parts say it. */
function tagRows(reading: AsyncApiReading): SpecPageRow[] {
  return reading.tags.map((tag): SpecPageRow => {
    const line = text(own(reading.read(tag).value, 'description'))
      ?.split(/\r?\n/)
      .find((written) => written.trim() !== '');
    return {
      ...rowOf(reading, tag),
      ...(line !== undefined ? { summary: line.trim() } : {}),
      uses: asyncApiTagUsers(reading, tag.name).length,
    };
  });
}

/** A kind of part as the page lists it: a section or a group, of the parts the text holds of it. */
interface Listed {
  outlineKey: string;
  text: string;
  /** What an Add at its head writes; none where the text takes no such part. */
  writes?: SpecInsertTarget;
  rows: SpecPageRow[];
}

function listed(
  reading: AsyncApiReading,
  outlineKey: string,
  text: string,
  writes: SpecInsertTarget | undefined,
  parts: readonly AsyncApiPart[],
): Listed {
  return {
    outlineKey,
    text,
    ...(writes !== undefined ? { writes } : {}),
    rows: parts.map((part) => rowOf(reading, part)),
  };
}

const held = (kind: Listed) => kind.rows.length > 0;

/** Whether the page lists a kind: the text holds a part of it, or takes a first. */
const stands = (kind: Listed) => held(kind) || kind.writes !== undefined;

/** A kind's head: what its Add writes, and that the text holds none of it. */
function headed({ writes, ...kind }: Listed): SpecPageGroup {
  return {
    ...kind,
    ...(writes !== undefined ? { insert: writes } : {}),
    ...(kind.rows.length === 0 ? { none: true } : {}),
  };
}

/** What an Add at the head of a top section writes; none for an operation where no channel has room for one. */
function sectionWrites(reading: AsyncApiReading, section: AsyncApiTopSection): SpecInsertTarget | undefined {
  const takes =
    section !== 'operations' ||
    asyncApiTakesOperation(
      reading.rule,
      reading.channels.map((channel) => reading.operations.filter((operation) => operation.under === channel).length),
    );
  return takes ? asyncApiSectionInsert(section) : undefined;
}

/** Whether a text of the reader's rule keeps a section for a kind of reusable part. */
function keeps(reading: AsyncApiReading, kind: AsyncApiComponentKind): boolean {
  return kind === 'schemas' || kind === 'messages' || reading.rule.namedKinds.includes(kind);
}

export function asyncApiPage(reading: AsyncApiReading, label: string): SpecPageBody {
  const top = TOP_SECTIONS.map((section) =>
    listed(reading, section, section, sectionWrites(reading, section), reading[section]),
  );
  const kinds = ASYNCAPI_COMPONENT_KINDS.map((kind) =>
    listed(
      reading,
      asyncApiComponentGroupKey(kind),
      kind,
      keeps(reading, kind) ? asyncApiComponentInsert(kind) : undefined,
      reading.componentsOf(kind),
    ),
  );
  const tags: Listed = { outlineKey: 'tags', text: 'tags', writes: ASYNCAPI_TAG_INSERT, rows: tagRows(reading) };
  // The kinds the text holds, then those it holds none of and takes a first for.
  const groups = [...kinds.filter(held), ...kinds.filter((kind) => !held(kind) && stands(kind))].map(headed);
  const components: SpecPageSection[] =
    groups.length === 0
      ? []
      : [
          {
            outlineKey: 'components',
            text: 'components',
            count: groups.reduce((count, group) => count + group.rows.length, 0),
            rows: [],
            groups,
          },
        ];
  const rowsSection = (section: Listed): SpecPageSection => ({
    ...headed(section),
    count: section.rows.length,
    groups: [],
  });
  return {
    head: asyncApiHeadFacts(reading, label),
    sections: [...top.filter(stands).map(rowsSection), ...components, ...[tags].filter(stands).map(rowsSection)],
  };
}
