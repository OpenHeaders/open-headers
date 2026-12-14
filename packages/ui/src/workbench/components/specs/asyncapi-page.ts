/**
 * AsyncAPI's page — an AsyncAPI 3 document as rows, read through its
 * reader (`asyncapi-reading`): its servers, channels and operations,
 * then its reusable parts, a group for each kind the text holds.
 *
 * A row reads only what it shows folded. A server, a channel and an
 * operation are their name and where they are reached, no more: a
 * server its host and its protocol, a channel its address, an operation
 * its direction, its channel's address and that it says a reply. Any
 * other part its summary and the type it says. A part's card is read
 * when its row is opened, not here. A server's, a channel's and an
 * operation's parts start folded there (`folds`), each saying how many
 * it holds: those say more than a row's body has the room to start open.
 *
 * A section and a group say what an Add at their head writes
 * (`asyncapi-insert`); a section or a kind of reusable part the text
 * holds none of is listed as a lack, with the Add that writes its first.
 */

import type { SpecFormat } from '@openheaders/core/types';
import { asyncApiHeadFacts } from './asyncapi-card';
import { type AsyncApiTopSection, asyncApiComponentInsert, asyncApiSectionInsert } from './asyncapi-insert';
import { actionOf } from './asyncapi-links';
import { ASYNCAPI_COMPONENT_KINDS, type AsyncApiComponentKind, asyncApiComponentGroupKey } from './asyncapi-part-keys';
import type { AsyncApiFollowed, AsyncApiPart, AsyncApiReading } from './asyncapi-reading';
import { own, text } from './spec-doc-values';
import type { SpecInsertTarget } from './spec-outline-insert';
import type { SpecPageBody, SpecPageGroup, SpecPageLack, SpecPageRow, SpecPageSection } from './spec-page-shapes';
import { namePart } from './spec-reading-card';

const TOP_SECTIONS: readonly AsyncApiTopSection[] = ['servers', 'channels', 'operations'];

type RowFacts = (reading: AsyncApiReading, part: AsyncApiPart, read: AsyncApiFollowed) => Partial<SpecPageRow>;

const serverFacts: RowFacts = (_reading, _part, { value }) => {
  const host = text(own(value, 'host'));
  const protocol = text(own(value, 'protocol'));
  return {
    ...(host !== undefined ? { place: `${host}${text(own(value, 'pathname')) ?? ''}` } : {}),
    ...(protocol !== undefined ? { protocol } : {}),
  };
};

const channelFacts: RowFacts = (_reading, _part, { value }) => {
  const address = text(own(value, 'address'));
  return address !== undefined ? { place: address } : {};
};

const operationFacts: RowFacts = (reading, _part, { value, path }) => {
  const action = actionOf(value);
  const channel = reading.follow(own(value, 'channel'), [...path, 'channel']);
  const address = text(own(channel.value, 'address'));
  return {
    ...(action !== undefined ? { action } : {}),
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

function rowOf(reading: AsyncApiReading, part: AsyncApiPart): SpecPageRow {
  const read = reading.read(part);
  return {
    outlineKey: part.outlineKey,
    name: part.name,
    // Every part of the format is written under its name, and named by a reference.
    renames: true,
    relations: [],
    ...(read.ref !== undefined ? { ref: namePart(reading, read.ref) } : {}),
    ...(ROW_FACTS[part.kind] !== undefined ? { folds: true } : {}),
    ...(ROW_FACTS[part.kind] ?? plainFacts)(reading, part, read),
  };
}

/** A kind of part as the page lists it: a section or a group where the text holds one, a lack where it holds none. */
interface Listed {
  outlineKey: string;
  text: string;
  insert: SpecInsertTarget;
  rows: SpecPageRow[];
}

function listed(
  reading: AsyncApiReading,
  outlineKey: string,
  text: string,
  insert: SpecInsertTarget,
  parts: readonly AsyncApiPart[],
): Listed {
  return { outlineKey, text, insert, rows: parts.map((part) => rowOf(reading, part)) };
}

function lackOf({ outlineKey, text, insert }: Listed): SpecPageLack {
  return { outlineKey, text, insert };
}

export function asyncApiPage(reading: AsyncApiReading, format: SpecFormat): SpecPageBody {
  const top = TOP_SECTIONS.map((section) =>
    listed(reading, section, section, asyncApiSectionInsert(section), reading[section]),
  );
  const kinds = ASYNCAPI_COMPONENT_KINDS.map((kind) =>
    listed(reading, asyncApiComponentGroupKey(kind), kind, asyncApiComponentInsert(kind), reading.componentsOf(kind)),
  );
  const held = (kind: Listed) => kind.rows.length > 0;
  const groups: SpecPageGroup[] = kinds.filter(held);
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
  return {
    head: asyncApiHeadFacts(reading, format),
    sections: [
      ...top.filter(held).map((section): SpecPageSection => ({ ...section, count: section.rows.length, groups: [] })),
      ...components,
    ],
    lacks: [...top, ...kinds].filter((kind) => !held(kind)).map(lackOf),
  };
}
