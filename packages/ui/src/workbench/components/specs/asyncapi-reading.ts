/**
 * The reader of an AsyncAPI document — which of its entries are parts,
 * read off the text and never stored. How a part is found, what it
 * names and what names it is every format's reader's (`spec-reading`).
 *
 * A part is an entry the outline has a row for: a server, a channel,
 * a channel's message, an operation, a reusable part of any kind, a tag
 * the document lists as its own. It is
 * known by where it is written and by its row's outline key, so a name
 * in the document leads to its part only where the outline holds one.
 *
 * Where each is written goes by the version the text declares
 * (`asyncapi-rule`). A text that writes its operations in a section of
 * their own has each an entry there, and a channel lists its messages
 * under their names. A text whose channels write their operations
 * themselves has each written in its channel, under the word for its
 * direction (`AsyncApiPart.written`), and says the channel it is in
 * (`under`); a channel's messages are then the ones its operations
 * write, each where its operation writes it. Such a text names a server
 * and a security scheme by name where it writes no reference
 * (`@openheaders/core/asyncapi`), and what names one so refers to it as
 * a reference does.
 *
 * The document's own tags are a list, kept where a text of its version
 * keeps it: each item is a part of the kind a reusable tag is, known by
 * the name it says — one written as a reference by the name its
 * reusable tag says.
 */

import {
  ASYNCAPI_CHANNEL_SERVERS,
  ASYNCAPI_MESSAGE_CHOICE,
  ASYNCAPI_OPERATION_ID,
  ASYNCAPI_OPERATION_MESSAGE,
  ASYNCAPI_SECURITY,
  type AsyncApiChannelOperation,
  type AsyncApiRule,
  asyncApiAsksSchemes,
  asyncApiChannelOperationName,
  asyncApiChannelOperations,
  asyncApiNamesServers,
  asyncApiOperationMessageName,
  asyncApiOperationMessageSteps,
  asyncApiOwnTagsAt,
  asyncApiRule,
} from '@openheaders/core/asyncapi';
import { readDeclaredSpecVersion, type SpecVersion } from '@openheaders/core/spec-version';
import type { Document } from 'yaml';
import {
  ASYNCAPI_COMPONENT_KINDS,
  type AsyncApiComponentKind,
  asyncApiChannelKey,
  asyncApiChannelMessageKeys,
  asyncApiComponentKey,
  asyncApiOperationKey,
  asyncApiServerKey,
  asyncApiTagKey,
} from './asyncapi-part-keys';
import { isLocalRef, isRecord, type Json, list, own, pointerSegments, refOf, valueAt } from './spec-doc-values';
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
export interface AsyncApiPart extends SpecPart<AsyncApiComponentKind> {
  /** The channel an operation is written in, where its channel writes it itself. */
  under?: AsyncApiPart;
  /** The word such an operation is written under, and the direction it says. */
  written?: AsyncApiChannelOperation;
}

export type AsyncApiFollowed = SpecFollowed;

export type AsyncApiUse = SpecUse<AsyncApiPart>;

/** A message as a channel or an operation holds it: the name it goes by there, and where it is written. */
export interface AsyncApiMessagePlace {
  name: string;
  path: readonly string[];
}

export interface AsyncApiReading extends SpecReading<AsyncApiPart> {
  /** The version the text declares; null where it declares none a reader numbers. */
  declared: SpecVersion | null;
  /** How the text writes its parts: its declared version's way. */
  rule: AsyncApiRule;
  servers: readonly AsyncApiPart[];
  channels: readonly AsyncApiPart[];
  operations: readonly AsyncApiPart[];
  /** The tags the document lists as its own, in the order their list writes them. */
  tags: readonly AsyncApiPart[];
  /** The reusable parts of one kind, in the order the document writes them. */
  componentsOf(kind: AsyncApiComponentKind): readonly AsyncApiPart[];
  /**
   * The messages a channel holds: the ones it lists, or — where it
   * writes its operations itself — the ones those write, in their
   * order; `channel` is the channel as `follow` gave it.
   */
  messagesOf(channel: AsyncApiFollowed): AsyncApiMessagePlace[];
  /** The messages an operation its channel writes is of, each where the operation writes it. */
  messagesIn(operation: AsyncApiPart): AsyncApiMessagePlace[];
}

/** The sections whose entries are parts, each entry a name under the section. */
const TOP_SECTIONS = ['servers', 'channels', 'operations'] as const;
const REUSABLE = 'components';
const SCHEMES: AsyncApiComponentKind = 'securitySchemes';

function entryNames(value: unknown): string[] {
  return isRecord(value) ? Object.keys(value) : [];
}

/** A name a part says of itself, as the outline reads one: a word or a number. */
function saidName(value: unknown): string | null {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : null;
}

class Reading extends SpecDocumentReading<AsyncApiPart> implements AsyncApiReading {
  readonly declared: SpecVersion | null;
  readonly rule: AsyncApiRule;
  readonly servers: AsyncApiPart[] = [];
  readonly channels: AsyncApiPart[] = [];
  readonly operations: AsyncApiPart[] = [];
  readonly tags: AsyncApiPart[] = [];
  private readonly tagsAt: readonly string[];
  private readonly components = new Map<AsyncApiComponentKind, AsyncApiPart[]>();

  constructor(doc: Document, content: string, root: Json, held: ReadonlySet<string>) {
    super(doc, content, root, held);
    this.declared = readDeclaredSpecVersion(content, 'asyncapi');
    this.rule = asyncApiRule(this.declared);
    this.tagsAt = asyncApiOwnTagsAt(this.rule);
    for (const name of entryNames(root.servers)) {
      this.add(this.servers, { kind: 'servers', name, path: ['servers', name], outlineKey: asyncApiServerKey(name) });
    }
    for (const name of entryNames(root.channels)) {
      const path = ['channels', name];
      const channel: AsyncApiPart = { kind: 'channels', name, path, outlineKey: asyncApiChannelKey(name) };
      this.add(this.channels, channel);
      for (const written of asyncApiChannelOperations(this.rule, entryNames(valueAt(root, path)))) {
        const at = [...path, written.key];
        const said = saidName(own(valueAt(root, at), ASYNCAPI_OPERATION_ID));
        const operation = asyncApiChannelOperationName(written.key, name, said);
        this.add(this.operations, {
          kind: 'operations',
          name: operation,
          path: at,
          outlineKey: asyncApiOperationKey(operation),
          under: channel,
          written,
        });
      }
      const messages = this.messagesOf(this.follow(valueAt(root, path), path));
      const keys = asyncApiChannelMessageKeys(
        name,
        messages.map((message) => message.name),
      );
      messages.forEach((message, index) => {
        this.add(null, { kind: 'messages', name: message.name, path: message.path, outlineKey: keys[index] });
      });
    }
    for (const name of entryNames(root.operations)) {
      this.add(this.operations, {
        kind: 'operations',
        name,
        path: ['operations', name],
        outlineKey: asyncApiOperationKey(name),
      });
    }
    for (const kind of ASYNCAPI_COMPONENT_KINDS) {
      const listed: AsyncApiPart[] = [];
      for (const name of entryNames(own(root.components, kind))) {
        this.add(listed, { kind, name, path: [REUSABLE, kind, name], outlineKey: asyncApiComponentKey(kind, name) });
      }
      this.components.set(kind, listed);
    }
    list(valueAt(root, this.tagsAt)).forEach((tag, index) => {
      const path = [...this.tagsAt, String(index)];
      const said = saidName(own(this.follow(tag, path).value, 'name'));
      this.add(this.tags, {
        kind: 'tags',
        name: said ?? `tags[${index}]`,
        path,
        outlineKey: asyncApiTagKey(said, index),
      });
    });
  }

  componentsOf(kind: AsyncApiComponentKind): readonly AsyncApiPart[] {
    return this.components.get(kind) ?? [];
  }

  private add(listed: AsyncApiPart[] | null, part: AsyncApiPart): void {
    if (this.hold(part)) listed?.push(part);
  }

  messagesOf(channel: AsyncApiFollowed): AsyncApiMessagePlace[] {
    if (!this.rule.inChannels) {
      return entryNames(own(channel.value, 'messages')).map((name) => ({
        name,
        path: [...channel.path, 'messages', name],
      }));
    }
    const name = channel.path[channel.path.length - 1] ?? '';
    return asyncApiChannelOperations(this.rule, entryNames(channel.value)).flatMap(({ key }) =>
      this.messagesWritten(name, [...channel.path, key]),
    );
  }

  messagesIn(operation: AsyncApiPart): AsyncApiMessagePlace[] {
    return operation.under === undefined ? [] : this.messagesWritten(operation.under.name, operation.path);
  }

  /** The messages the operation written at a place writes itself, each by the name it goes by in its channel. */
  private messagesWritten(channel: string, operation: readonly string[]): AsyncApiMessagePlace[] {
    const message = own(valueAt(this.root, operation), ASYNCAPI_OPERATION_MESSAGE);
    if (message === undefined) return [];
    const choice = own(message, ASYNCAPI_MESSAGE_CHOICE);
    const steps = asyncApiOperationMessageSteps(Array.isArray(choice) ? choice.length : null);
    return steps.map((step, index) => {
      const path = [...operation, ...step];
      const written = valueAt(this.root, path);
      const ref = refOf(written);
      const named = ref !== undefined && isLocalRef(ref) ? (pointerSegments(ref).at(-1) ?? null) : null;
      const name = asyncApiOperationMessageName(channel, saidName(own(written, 'name')) ?? named, index, steps.length);
      return { name, path };
    });
  }

  /**
   * The part a place is inside: a reusable part, an entry of a top
   * section — and, before its channel, the operation a channel writes
   * itself — or a tag of the document's own.
   */
  protected holderOf(path: readonly string[]): AsyncApiUse {
    const ownTag = this.tagsAt.every((name, index) => path[index] === name);
    const depth = ownTag
      ? this.tagsAt.length + 1
      : path[0] === REUSABLE
        ? 3
        : TOP_SECTIONS.some((section) => section === path[0])
          ? 2
          : 0;
    const inner = depth === 2 && path.length > 2 ? this.partAt(path.slice(0, 3)) : undefined;
    const part =
      inner?.written !== undefined
        ? inner
        : depth > 0 && path.length >= depth
          ? this.partAt(path.slice(0, depth))
          : undefined;
    return part !== undefined ? { name: part.name, part } : { name: path[0] ?? '' };
  }

  /**
   * What a mapping names by name, in a text that names so: a channel
   * its servers, and a server, an operation and an operation's trait
   * the security schemes they ask for.
   */
  protected namedBy(record: Json, path: readonly string[]): readonly (readonly string[])[] {
    if (asyncApiNamesServers(this.rule, path)) {
      return list(record[ASYNCAPI_CHANNEL_SERVERS]).flatMap((server) =>
        typeof server === 'string' ? [['servers', server]] : [],
      );
    }
    if (!asyncApiAsksSchemes(this.rule, path)) return [];
    return list(record[ASYNCAPI_SECURITY]).flatMap((requirement) =>
      entryNames(requirement).map((scheme) => [REUSABLE, SCHEMES, scheme]),
    );
  }
}

/**
 * Read an AsyncAPI document for its parts. `groups` is the outline of
 * the same text: a part is one only where the outline has its row. Null
 * for a text whose root is no mapping, and for one that declares no
 * version of the format.
 */
export function readAsyncApiDocument(
  doc: Document,
  content: string,
  groups: readonly SpecOutlineNode[],
): AsyncApiReading | null {
  const root: unknown = doc.toJS();
  if (!isRecord(root) || saidName(root.asyncapi) === null) return null;
  return new Reading(doc, content, root, heldOutlineKeys(groups));
}
