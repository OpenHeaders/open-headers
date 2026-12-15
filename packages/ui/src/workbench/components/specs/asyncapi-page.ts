/**
 * AsyncAPI's page — an AsyncAPI document as rows, read through its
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
 * A channel written under its address goes by it alone: its row is
 * named by where it is written and has no box. An operation such a
 * channel writes says the word it is written under (`said`), which its
 * mark then reads in place of the page's own word for its direction.
 *
 * A section and a group say what an Add at their head writes
 * (`asyncapi-insert`); a section or a kind of reusable part the text
 * holds none of is listed as a lack, with the Add that writes its first.
 * A text the page writes nothing into (`asyncapi-rule`) says no Add
 * and lists no lack.
 */

import { asyncApiHeadFacts } from './asyncapi-card';
import { type AsyncApiTopSection, asyncApiComponentInsert, asyncApiSectionInsert } from './asyncapi-insert';
import { actionOf, addressOf, channelOf } from './asyncapi-links';
import { ASYNCAPI_COMPONENT_KINDS, type AsyncApiComponentKind, asyncApiComponentGroupKey } from './asyncapi-part-keys';
import type { AsyncApiFollowed, AsyncApiPart, AsyncApiReading } from './asyncapi-reading';
import { asyncApiPageWrites } from './asyncapi-rule';
import { own, text } from './spec-doc-values';
import type { SpecInsertTarget } from './spec-outline-insert';
import type { SpecPageBody, SpecPageGroup, SpecPageLack, SpecPageRow, SpecPageSection } from './spec-page-shapes';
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
 * Whether a part's name is the key it is written under, which every
 * reference to it follows: not an operation its channel writes, which
 * goes by a name it says; nor, in a text that names so, a server or a
 * security scheme, which another part names by its name.
 */
function renames(reading: AsyncApiReading, part: AsyncApiPart): boolean {
  if (part.written !== undefined) return false;
  return !(reading.rule.byName && (part.kind === 'servers' || part.kind === 'securitySchemes'));
}

function rowOf(reading: AsyncApiReading, part: AsyncApiPart): SpecPageRow {
  const read = reading.read(part);
  return {
    outlineKey: part.outlineKey,
    name: part.name,
    ...(renames(reading, part) ? { renames: true } : {}),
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
  /** What an Add at its head writes. */
  writes: SpecInsertTarget;
  rows: SpecPageRow[];
}

function listed(
  reading: AsyncApiReading,
  outlineKey: string,
  text: string,
  writes: SpecInsertTarget,
  parts: readonly AsyncApiPart[],
): Listed {
  return { outlineKey, text, writes, rows: parts.map((part) => rowOf(reading, part)) };
}

function lackOf({ outlineKey, text, writes }: Listed): SpecPageLack {
  return { outlineKey, text, insert: writes };
}

export function asyncApiPage(reading: AsyncApiReading, label: string): SpecPageBody {
  const top = TOP_SECTIONS.map((section) =>
    listed(reading, section, section, asyncApiSectionInsert(section), reading[section]),
  );
  const kinds = ASYNCAPI_COMPONENT_KINDS.map((kind) =>
    listed(reading, asyncApiComponentGroupKey(kind), kind, asyncApiComponentInsert(kind), reading.componentsOf(kind)),
  );
  const held = (kind: Listed) => kind.rows.length > 0;
  const takesParts = asyncApiPageWrites(reading.rule);
  const headed = ({ writes, ...kind }: Listed) => (takesParts ? { ...kind, insert: writes } : kind);
  const groups: SpecPageGroup[] = kinds.filter(held).map(headed);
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
    head: asyncApiHeadFacts(reading, label),
    sections: [
      ...top
        .filter(held)
        .map((section): SpecPageSection => ({ ...headed(section), count: section.rows.length, groups: [] })),
      ...components,
    ],
    lacks: takesParts ? [...top, ...kinds].filter((kind) => !held(kind)).map(lackOf) : [],
  };
}
