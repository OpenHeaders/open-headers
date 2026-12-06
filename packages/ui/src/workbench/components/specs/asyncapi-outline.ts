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
 * and none for a kind it lacks.
 *
 * A group that holds a part stands where its section is declared, so a
 * caret on the group is on no part of it. A group whose parts are
 * written under another section — a 2.x document's operations, lifted
 * from its channels — stands at its first part, and a group with no
 * part has no place.
 *
 * A group of an AsyncAPI 3 document takes a new part; a 2.x document's
 * takes none — the parts an Add writes are 3's.
 */

import { type AsyncApiCensus, asyncApiMajorVersion, parseAsyncApi } from '@openheaders/core/asyncapi';
import {
  asyncApiChannelKey,
  asyncApiChannelMessageKey,
  asyncApiComponentGroupKey,
  asyncApiComponentKey,
  asyncApiOperationKey,
  asyncApiServerKey,
} from './asyncapi-part-keys';
import type { SpecOutlineNode } from './spec-outline';
import type { SpecInsertTarget } from './spec-outline-insert';

function endOf(end: number | null): { end?: number } {
  return end !== null ? { end } : {};
}

/** Census → outline groups, in document-anatomy order. */
export function asyncApiOutlineGroups(census: AsyncApiCensus): SpecOutlineNode[] {
  const takesParts = asyncApiMajorVersion(census.version) === '3';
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
    ...(takesParts && insert !== undefined ? { insert } : {}),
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
  const channels = census.channels.map(
    (channel): SpecOutlineNode => ({
      key: asyncApiChannelKey(channel.name),
      label: channel.address ?? channel.name,
      kind: 'channel',
      offset: channel.offset,
      ...endOf(channel.end),
      children: channel.messages.map(
        (message): SpecOutlineNode => ({
          key: asyncApiChannelMessageKey(channel.name, message.name),
          label: message.name,
          kind: 'message',
          offset: message.offset,
          ...endOf(message.end),
          children: [],
        }),
      ),
    }),
  );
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
  const kinds = [
    group(
      asyncApiComponentGroupKey('schemas'),
      'schemas',
      placeOf('components.schemas', census.componentSchemas),
      schemas,
      {
        kind: 'asyncSchema',
      },
    ),
    group(
      asyncApiComponentGroupKey('messages'),
      'messages',
      placeOf('components.messages', census.componentMessages),
      messages,
      { kind: 'asyncMessage' },
    ),
    ...census.componentSections.map((section) =>
      group(
        asyncApiComponentGroupKey(section.kind),
        section.kind,
        placeOf(`components.${section.kind}`, section.parts),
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
  const held = kinds.flatMap((kind) => (kind.offset === null ? [] : [{ offset: kind.offset }]));
  return [
    group('servers', 'servers', placeOf('servers', census.servers), servers, { kind: 'asyncServer' }),
    group('channels', 'channels', placeOf('channels', census.channels), channels, { kind: 'asyncChannel' }),
    group('operations', 'operations', placeOf('operations', census.operations), operations, { kind: 'asyncOperation' }),
    group('components', 'components', placeOf('components', held), kinds),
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
