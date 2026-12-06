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
 */

import type { SpecFormat } from '@openheaders/core/types';
import { asyncApiHeadFacts } from './asyncapi-card';
import { actionOf, namePart, operationLink, operationsOn } from './asyncapi-links';
import { ASYNCAPI_COMPONENT_KINDS, type AsyncApiComponentKind, asyncApiComponentGroupKey } from './asyncapi-part-keys';
import type { AsyncApiFollowed, AsyncApiPart, AsyncApiReading } from './asyncapi-reading';
import type { SpecCardLink } from './spec-card-shapes';
import { list, own, refOf, text } from './spec-doc-values';
import type { SpecPageBody, SpecPageGroup, SpecPageRow, SpecPageSection } from './spec-page-shapes';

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
    relations: [],
    ...(read.ref !== undefined ? { ref: namePart(reading, read.ref) } : {}),
    ...(summary !== undefined ? { summary } : {}),
    ...(ROW_FACTS[part.kind] ?? plainFacts)(reading, part, read),
  };
}

function sectionOf(
  reading: AsyncApiReading,
  keyword: string,
  parts: readonly AsyncApiPart[],
  groups: SpecPageGroup[] = [],
): SpecPageSection[] {
  const count = parts.length + groups.reduce((held, group) => held + group.rows.length, 0);
  if (count === 0) return [];
  return [{ outlineKey: keyword, text: keyword, count, rows: parts.map((part) => rowOf(reading, part)), groups }];
}

export function asyncApiPage(reading: AsyncApiReading, format: SpecFormat): SpecPageBody {
  const groups = ASYNCAPI_COMPONENT_KINDS.flatMap((kind): SpecPageGroup[] => {
    const parts = reading.componentsOf(kind);
    return parts.length === 0
      ? []
      : [{ outlineKey: asyncApiComponentGroupKey(kind), text: kind, rows: parts.map((part) => rowOf(reading, part)) }];
  });
  return {
    head: asyncApiHeadFacts(reading, format),
    sections: [
      ...sectionOf(reading, 'servers', reading.servers),
      ...sectionOf(reading, 'channels', reading.channels),
      ...sectionOf(reading, 'operations', reading.operations),
      ...sectionOf(reading, 'components', [], groups),
    ],
  };
}
