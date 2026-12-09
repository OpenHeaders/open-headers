/**
 * Protobuf's scaffolded parts — what an outline row's Add writes into a
 * `.proto` text, and where its census says the part goes. How the text
 * goes in is `block-insert`'s.
 *
 * A service, a message and an enum go at the text's end; an rpc goes
 * before the closing brace of the service named. Top-level names share
 * the package's namespace, and an enum's values share it too, so a new
 * enum's zero value is named after the enum. A new rpc takes after the
 * one it lands under — its request and response types — and, in a
 * service with none, speaks the first message the text defines (the one
 * an Add would write where it has none). A field is written with the
 * label the text's syntax asks for: proto2, and a text that declares no
 * syntax, need one.
 *
 * No plan for a text that does not parse, or an rpc for a service the
 * text no longer holds.
 */

import { type ProtoCensus, parseProto } from '@openheaders/core/proto';
import { appendAtEnd, insertBeforeClose } from './block-insert';
import { type SpecInsertion, type SpecSnippet, uniqueName } from './spec-insertion';

export type ProtoInsertTarget =
  | { kind: 'protoService' }
  | { kind: 'protoMessage' }
  | { kind: 'protoEnum' }
  | { kind: 'protoRpc'; serviceName: string };

const PLACEHOLDER_MESSAGE = 'NewMessage';

function topLevelNames(census: ProtoCensus): Set<string> {
  return new Set([...census.messages, ...census.enums, ...census.services].map((entry) => entry.name));
}

function rpcLine(name: string, inputType: string, outputType: string): string {
  return `rpc ${name}(${inputType}) returns (${outputType});`;
}

/** `NewEnum2` as its zero value's prefix: `NEW_ENUM2`. */
function upperSnake(name: string): string {
  return name.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toUpperCase();
}

function serviceSnippet(census: ProtoCensus): SpecSnippet {
  const token = uniqueName('NewService', topLevelNames(census), '');
  const message = census.messages[0]?.name ?? PLACEHOLDER_MESSAGE;
  return { lines: [`service ${token} {`, `  ${rpcLine('NewMethod', message, message)}`, '}'], token };
}

function messageSnippet(census: ProtoCensus): SpecSnippet {
  const token = uniqueName(PLACEHOLDER_MESSAGE, topLevelNames(census), '');
  const label = census.syntax === null || census.syntax === 'proto2' ? 'optional ' : '';
  return { lines: [`message ${token} {`, `  ${label}string id = 1;`, '}'], token };
}

function enumSnippet(census: ProtoCensus): SpecSnippet {
  const token = uniqueName('NewEnum', topLevelNames(census), '');
  return { lines: [`enum ${token} {`, `  ${upperSnake(token)}_UNSPECIFIED = 0;`, '}'], token };
}

function planRpc(content: string, census: ProtoCensus, serviceName: string): SpecInsertion | null {
  const service = census.services.find((entry) => entry.fullName === serviceName);
  if (service === undefined) return null;
  const last = service.rpcs.at(-1);
  const message = census.messages[0]?.name ?? PLACEHOLDER_MESSAGE;
  const token = uniqueName('NewMethod', new Set(service.rpcs.map((rpc) => rpc.name)), '');
  const line = rpcLine(token, last?.inputType ?? message, last?.outputType ?? message);
  return insertBeforeClose(content, service.closeOffset, last?.offset ?? null, { lines: [line], token });
}

function readCensus(content: string): ProtoCensus | null {
  try {
    return parseProto(content);
  } catch {
    return null;
  }
}

export function planProtoInsertion(content: string, target: ProtoInsertTarget): SpecInsertion | null {
  const census = readCensus(content);
  if (census === null) return null;
  switch (target.kind) {
    case 'protoRpc':
      return planRpc(content, census, target.serviceName);
    case 'protoService':
      return appendAtEnd(content, serviceSnippet(census));
    case 'protoMessage':
      return appendAtEnd(content, messageSnippet(census));
    case 'protoEnum':
      return appendAtEnd(content, enumSnippet(census));
  }
}
