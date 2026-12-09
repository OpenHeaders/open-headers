/**
 * The reader of an AsyncAPI 3 document — which of its entries are
 * parts, read off the text and never stored. How a part is found, what
 * it names and what names it is every format's reader's
 * (`spec-reading`).
 *
 * A part is an entry the outline has a row for: a server, a channel,
 * a channel's message, an operation, a reusable part of any kind. It is
 * known by where it is written and by its row's outline key, so a name
 * in the document leads to its part only where the outline holds one.
 * A 2.x document writes its parts another way and has no reader here.
 */

import { asyncApiMajorVersion } from '@openheaders/core/asyncapi';
import type { Document } from 'yaml';
import {
  ASYNCAPI_COMPONENT_KINDS,
  type AsyncApiComponentKind,
  asyncApiChannelKey,
  asyncApiChannelMessageKey,
  asyncApiComponentKey,
  asyncApiOperationKey,
  asyncApiServerKey,
} from './asyncapi-part-keys';
import { isRecord, type Json, own, text, valueAt } from './spec-doc-values';
import type { SpecOutlineNode } from './spec-outline';
import {
  heldOutlineKeys,
  SpecDocumentReading,
  type SpecFollowed,
  type SpecPart,
  type SpecReading,
  type SpecUse,
} from './spec-reading';

/** A part by the section its kind is written under — a channel's own message is of `messages`. */
export type AsyncApiPart = SpecPart<AsyncApiComponentKind>;

export type AsyncApiFollowed = SpecFollowed;

export type AsyncApiUse = SpecUse<AsyncApiPart>;

export interface AsyncApiReading extends SpecReading<AsyncApiPart> {
  servers: readonly AsyncApiPart[];
  channels: readonly AsyncApiPart[];
  operations: readonly AsyncApiPart[];
  /** The reusable parts of one kind, in the order the document writes them. */
  componentsOf(kind: AsyncApiComponentKind): readonly AsyncApiPart[];
  /** The messages a channel lists; `channel` is the channel as `follow` gave it. */
  messagesOf(channel: AsyncApiFollowed): { name: string; path: readonly string[] }[];
}

/** The sections whose entries are parts, each entry a name under the section. */
const TOP_SECTIONS = ['servers', 'channels', 'operations'] as const;

function entryNames(value: unknown): string[] {
  return isRecord(value) ? Object.keys(value) : [];
}

class Reading extends SpecDocumentReading<AsyncApiPart> implements AsyncApiReading {
  readonly servers: AsyncApiPart[] = [];
  readonly channels: AsyncApiPart[] = [];
  readonly operations: AsyncApiPart[] = [];
  private readonly components = new Map<AsyncApiComponentKind, AsyncApiPart[]>();

  constructor(doc: Document, content: string, root: Json, held: ReadonlySet<string>) {
    super(doc, content, root, held);
    for (const name of entryNames(root.servers)) {
      this.add(this.servers, 'servers', name, ['servers', name], asyncApiServerKey(name));
    }
    for (const name of entryNames(root.channels)) {
      const path = ['channels', name];
      this.add(this.channels, 'channels', name, path, asyncApiChannelKey(name));
      for (const message of this.messagesOf(this.follow(valueAt(root, path), path))) {
        this.add(null, 'messages', message.name, message.path, asyncApiChannelMessageKey(name, message.name));
      }
    }
    for (const name of entryNames(root.operations)) {
      this.add(this.operations, 'operations', name, ['operations', name], asyncApiOperationKey(name));
    }
    for (const kind of ASYNCAPI_COMPONENT_KINDS) {
      const listed: AsyncApiPart[] = [];
      for (const name of entryNames(own(root.components, kind))) {
        this.add(listed, kind, name, ['components', kind, name], asyncApiComponentKey(kind, name));
      }
      this.components.set(kind, listed);
    }
  }

  componentsOf(kind: AsyncApiComponentKind): readonly AsyncApiPart[] {
    return this.components.get(kind) ?? [];
  }

  private add(
    listed: AsyncApiPart[] | null,
    kind: AsyncApiComponentKind,
    name: string,
    path: readonly string[],
    outlineKey: string,
  ): void {
    const part: AsyncApiPart = { kind, name, path, outlineKey };
    if (this.hold(part)) listed?.push(part);
  }

  messagesOf(channel: AsyncApiFollowed): { name: string; path: readonly string[] }[] {
    return entryNames(own(channel.value, 'messages')).map((name) => ({
      name,
      path: [...channel.path, 'messages', name],
    }));
  }

  /** The part a place is inside: a reusable part, or an entry of a top section. */
  protected holderOf(path: readonly string[]): AsyncApiUse {
    const depth = path[0] === 'components' ? 3 : TOP_SECTIONS.some((section) => section === path[0]) ? 2 : 0;
    const part = depth > 0 && path.length >= depth ? this.partAt(path.slice(0, depth)) : undefined;
    return part !== undefined ? { name: part.name, part } : { name: path[0] ?? '' };
  }
}

/**
 * Read an AsyncAPI document for its parts. `groups` is the outline of
 * the same text: a part is one only where the outline has its row. Null
 * for a text that is not an AsyncAPI 3 document.
 */
export function readAsyncApiDocument(
  doc: Document,
  content: string,
  groups: readonly SpecOutlineNode[],
): AsyncApiReading | null {
  const root: unknown = doc.toJS();
  if (!isRecord(root)) return null;
  const version = text(root.asyncapi);
  if (version === undefined || asyncApiMajorVersion(version) !== '3') return null;
  return new Reading(doc, content, root, heldOutlineKeys(groups));
}
