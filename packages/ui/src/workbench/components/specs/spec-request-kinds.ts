/**
 * The request kinds a spec feeds — what the create menu's rows map the
 * other way round (a kind to the format that feeds it).
 *
 * An OpenAPI, Protobuf or GraphQL spec feeds one kind, told by its
 * format alone. An AsyncAPI document is written for a transport, and
 * its record does not hold which: its servers' protocols say, as its
 * outline's Servers rows show them — WebSocket, MQTT, both where it
 * has servers of both, and none where its servers speak another
 * protocol or its text does not read. A Socket.IO request links the
 * WebSocket kind's spec, so WebSocket stands for both.
 *
 * The outline is asked for through `readGroups` and only for AsyncAPI:
 * the other formats answer without their text being read.
 */

import type { SpecFormat } from '@openheaders/core/types';
import type { SpecOutlineNode } from './spec-outline';
import type { SpecCreateKind } from './spec-scaffold';
import { isMqttProtocol, isWsProtocol } from './ws-collection-plan';

const KIND_OF_FORMAT: Record<Exclude<SpecFormat, 'asyncapi'>, SpecCreateKind> = {
  'openapi-3.0': 'http',
  'openapi-3.1': 'http',
  protobuf: 'grpc',
  graphql: 'graphql',
};

/** The outline key of an AsyncAPI document's Servers group. */
const SERVERS_GROUP_KEY = 'servers';

export function specRequestKinds(
  format: SpecFormat,
  readGroups: () => readonly SpecOutlineNode[] | null,
): SpecCreateKind[] {
  if (format !== 'asyncapi') return [KIND_OF_FORMAT[format]];
  const servers = readGroups()?.find((group) => group.key === SERVERS_GROUP_KEY)?.children ?? [];
  const protocols = servers.map((server) => server.protocol ?? null);
  const kinds: SpecCreateKind[] = [];
  if (protocols.some(isWsProtocol)) kinds.push('websocket');
  if (protocols.some(isMqttProtocol)) kinds.push('mqtt');
  return kinds;
}
