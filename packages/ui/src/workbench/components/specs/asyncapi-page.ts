/**
 * AsyncAPI's page — an AsyncAPI 3 document as rows, read through its
 * reader (`asyncapi-reading`): its servers, channels and operations,
 * then its reusable parts, a group for each kind the text holds.
 *
 * A row reads only what it shows folded: a server its host and
 * protocol, a channel its address and the operations on it, an
 * operation its direction, its channel's address and the messages it
 * lists, any other part the type it says. A part's card is read when
 * its row is opened, not here.
 *
 * A section and a group say what an Add at their head writes
 * (`asyncapi-insert`); a section or a kind of reusable part the text
 * holds none of is listed as a lack, with the Add that writes its first.
 */

import type { SpecFormat } from '@openheaders/core/types';
import { asyncApiHeadFacts } from './asyncapi-card';
import { type AsyncApiTopSection, asyncApiComponentInsert, asyncApiSectionInsert } from './asyncapi-insert';
import { actionOf, operationLink, operationsOn } from './asyncapi-links';
import { ASYNCAPI_COMPONENT_KINDS, type AsyncApiComponentKind, asyncApiComponentGroupKey } from './asyncapi-part-keys';
import type { AsyncApiFollowed, AsyncApiPart, AsyncApiReading } from './asyncapi-reading';
import type { SpecCardLink } from './spec-card-shapes';
import { list, own, refOf, text } from './spec-doc-values';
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
    ...(protocol !== undefined ? { chip: protocol.toUpperCase() } : {}),
  };
};

const channelFacts: RowFacts = (reading, part, { value }) => {
  const address = text(own(value, 'address'));
  return {
    ...(address !== undefined ? { place: address } : {}),
    relations: operationsOn(reading, part).map((operation) => operationLink(reading, operation, undefined)),
  };
};

const operationFacts: RowFacts = (reading, _part, { value, path }) => {
  const action = actionOf(value);
  const channel = reading.follow(own(value, 'channel'), [...path, 'channel']);
  const address = text(own(channel.value, 'address'));
  const messages = list(own(value, 'messages')).flatMap((entry): SpecCardLink[] => {
    const ref = refOf(entry);
    if (ref === undefined) return [];
    const { text: label, outlineKey, external } = namePart(reading, ref);
    return [{ label, ...(outlineKey !== undefined ? { outlineKey } : {}), ...(external === true ? { external } : {}) }];
  });
  return {
    ...(action !== undefined ? { action } : {}),
    ...(address !== undefined ? { place: address } : {}),
    relations: messages,
  };
};

/** A part with no row reading of its own: a type it says is its mark. */
const plainFacts: RowFacts = (_reading, _part, { value }) => {
  const type = text(own(value, 'type'));
  return type !== undefined ? { chip: type } : {};
};

const ROW_FACTS: Partial<Record<AsyncApiComponentKind, RowFacts>> = {
  servers: serverFacts,
  channels: channelFacts,
  operations: operationFacts,
};

function rowOf(reading: AsyncApiReading, part: AsyncApiPart): SpecPageRow {
  const read = reading.read(part);
  const summary = text(own(read.value, 'summary'));
  return {
    outlineKey: part.outlineKey,
    name: part.name,
    // Every part of the format is written under its name, and named by a reference.
    renames: true,
    relations: [],
    ...(read.ref !== undefined ? { ref: namePart(reading, read.ref) } : {}),
    ...(summary !== undefined ? { summary } : {}),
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
