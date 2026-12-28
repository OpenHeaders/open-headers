/**
 * AsyncAPI outline derivation — the structure pane's groups for an
 * `asyncapi` spec, computed from the source text through the census
 * parser (`@openheaders/core/asyncapi`) on the same parse-on-idle tick
 * as validation. Groups mirror the vendor anatomy (user-captured
 * screenshot, 2026-07-18): Servers (with a protocol chip per server) /
 * Channels (nesting their messages) / Operations (send/receive
 * glyphs) / Components with Schemas and Messages subgroups, with
 * declaration offsets for editor navigation. Components lists a
 * subgroup too for every other kind of reusable part the text holds,
 * and none for a kind it lacks. After Components stand the document's
 * own tags, a row each, by the name each says.
 *
 * A group that holds a part stands where its section is declared, so a
 * caret on the group is on no part of it. A group whose parts are
 * written under another section — a 2.x document's operations, lifted
 * from its channels — stands at its first part, and a group with no
 * part has no place.
 *
 * A group takes a new part, the one its section's Add writes
 * (`asyncapi-insert`), the way the text's version writes it
 * (`asyncapi-rule`): a group of a kind of reusable part the version
 * keeps no section for takes none, and in a text whose channels write
 * their operations themselves Operations takes one while a channel has
 * room for it. Tags takes one in a text of either form.
 */

import { type AsyncApiCensus, parseAsyncApi } from '@openheaders/core/asyncapi';
import {
  ASYNCAPI_TAG_INSERT,
  type AsyncApiTopSection,
  asyncApiComponentInsert,
  asyncApiSectionInsert,
  asyncApiTakesOperation,
} from './asyncapi-insert';
import {
  type AsyncApiComponentKind,
  asyncApiChannelKey,
  asyncApiChannelMessageKeys,
  asyncApiComponentGroupKey,
  asyncApiComponentKey,
  asyncApiOperationKey,
  asyncApiServerKey,
  asyncApiTagKey,
} from './asyncapi-part-keys';
import { asyncApiRuleSaid } from './asyncapi-rule';
import type { SpecOutlineNode } from './spec-outline';
import type { SpecInsertTarget } from './spec-outline-insert';

function endOf(end: number | null): { end?: number } {
  return end !== null ? { end } : {};
}

/** Census → outline groups, in document-anatomy order. */
export function asyncApiOutlineGroups(census: AsyncApiCensus): SpecOutlineNode[] {
  const rule = asyncApiRuleSaid(census.version);
  const group = (
    key: string,
    label: string,
    offset: number | null,
    children: SpecOutlineNode[],
    insert?: SpecInsertTarget,
  ): SpecOutlineNode => ({
    key,
    label,
    kind: 'group',
    offset,
    ...(insert !== undefined ? { insert } : {}),
    children,
  });
  const placeOf = (section: string, parts: readonly { offset: number }[]): number | null =>
    parts.length === 0 ? null : (census.sectionOffsets[section] ?? parts[0].offset);

  const servers = census.servers.map(
    (server): SpecOutlineNode => ({
      key: asyncApiServerKey(server.name),
      label: server.name,
      kind: 'server',
      offset: server.offset,
      ...endOf(server.end),
      ...(server.protocol !== null ? { protocol: server.protocol } : {}),
      children: [],
    }),
  );
  const channels = census.channels.map((channel): SpecOutlineNode => {
    const keys = asyncApiChannelMessageKeys(
      channel.name,
      channel.messages.map((message) => message.name),
    );
    return {
      key: asyncApiChannelKey(channel.name),
      label: channel.address ?? channel.name,
      kind: 'channel',
      offset: channel.offset,
      ...endOf(channel.end),
      children: channel.messages.map(
        (message, index): SpecOutlineNode => ({
          key: keys[index],
          label: message.name,
          kind: 'message',
          offset: message.offset,
          ...endOf(message.end),
          children: [],
        }),
      ),
    };
  });
  const operations = census.operations.map(
    (operation): SpecOutlineNode => ({
      key: asyncApiOperationKey(operation.name),
      label: operation.name,
      kind: 'operation',
      offset: operation.offset,
      ...endOf(operation.end),
      action: operation.action,
      children: [],
    }),
  );
  const messages = census.componentMessages.map(
    (message): SpecOutlineNode => ({
      key: asyncApiComponentKey('messages', message.name),
      label: message.name,
      kind: 'message',
      offset: message.offset,
      ...endOf(message.end),
      children: [],
    }),
  );
  const schemas = census.componentSchemas.map(
    (schema): SpecOutlineNode => ({
      key: asyncApiComponentKey('schemas', schema.name),
      label: schema.name,
      kind: 'schema',
      offset: schema.offset,
      ...endOf(schema.end),
      children: [],
    }),
  );
  const kindGroup = (kind: AsyncApiComponentKind, parts: readonly { offset: number }[], children: SpecOutlineNode[]) =>
    group(
      asyncApiComponentGroupKey(kind),
      kind,
      placeOf(`components.${kind}`, parts),
      children,
      kind === 'schemas' || kind === 'messages' || rule.namedKinds.includes(kind)
        ? asyncApiComponentInsert(kind)
        : undefined,
    );
  const kinds = [
    kindGroup('schemas', census.componentSchemas, schemas),
    kindGroup('messages', census.componentMessages, messages),
    ...census.componentSections.map((section) =>
      kindGroup(
        section.kind,
        section.parts,
        section.parts.map(
          (part): SpecOutlineNode => ({
            key: asyncApiComponentKey(section.kind, part.name),
            label: part.name,
            kind: 'component',
            offset: part.offset,
            ...endOf(part.end),
            children: [],
          }),
        ),
      ),
    ),
  ];
  const tags = census.tags.map(
    (tag, index): SpecOutlineNode => ({
      key: asyncApiTagKey(tag.name, index),
      label: tag.name ?? `tags[${index}]`,
      kind: 'tag',
      offset: tag.offset,
      ...endOf(tag.end),
      children: [],
    }),
  );
  const held = kinds.flatMap((kind) => (kind.offset === null ? [] : [{ offset: kind.offset }]));
  const takesOperation = asyncApiTakesOperation(
    rule,
    census.channels.map(
      (channel) => census.operations.filter((operation) => operation.channelName === channel.name).length,
    ),
  );
  const topGroup = (section: AsyncApiTopSection, parts: readonly { offset: number }[], children: SpecOutlineNode[]) =>
    group(
      section,
      section,
      placeOf(section, parts),
      children,
      section !== 'operations' || takesOperation ? asyncApiSectionInsert(section) : undefined,
    );
  return [
    topGroup('servers', census.servers, servers),
    topGroup('channels', census.channels, channels),
    topGroup('operations', census.operations, operations),
    group('components', 'components', placeOf('components', held), kinds),
    group('tags', 'tags', placeOf('tags', census.tags), tags, ASYNCAPI_TAG_INSERT),
  ];
}

/**
 * Derive the outline groups from AsyncAPI source text. Returns null
 * when the text does not parse — the caller keeps the last good tree
 * on screen (same posture as the OpenAPI outline).
 */
export function buildAsyncApiOutline(content: string): SpecOutlineNode[] | null {
  try {
    return asyncApiOutlineGroups(parseAsyncApi(content));
  } catch {
    return null;
  }
}
