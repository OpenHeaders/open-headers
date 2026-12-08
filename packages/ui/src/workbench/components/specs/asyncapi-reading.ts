/**
 * The reader of an AsyncAPI 3 document — what a part is, what it names
 * and what names it, read off the text and never stored.
 *
 * A part is an entry the outline has a row for: a server, a channel,
 * a channel's message, an operation, a reusable part of any kind. It is
 * known by where it is written and by its row's outline key, so a name
 * in the document leads to its part only where the outline holds one.
 * A reference inside the text is followed; one to another file is kept
 * as written and never read. A 2.x document writes its parts another
 * way and has no reader here.
 */

import { asyncApiMajorVersion } from '@openheaders/core/asyncapi';
import type { Document } from 'yaml';
import { isMap, isScalar, isSeq } from 'yaml';
import {
  ASYNCAPI_COMPONENT_KINDS,
  type AsyncApiComponentKind,
  asyncApiChannelKey,
  asyncApiChannelMessageKey,
  asyncApiComponentKey,
  asyncApiOperationKey,
  asyncApiServerKey,
} from './asyncapi-part-keys';
import {
  isLocalRef,
  isRecord,
  type Json,
  MAX_REFERENCE_HOPS,
  own,
  pointerOf,
  pointerSegments,
  refOf,
  text,
  valueAt,
} from './spec-doc-values';
import type { SpecOutlineNode } from './spec-outline';
import { yamlListAt } from './yaml-list';
import { yamlMappingAt } from './yaml-mapping';
import { type YamlPlainItems, yamlPlainItemsAt, yamlPlainListAt } from './yaml-plain-list';
import { yamlTextAt } from './yaml-text';
import { type YamlValueKind, yamlValueAt } from './yaml-value';

export interface AsyncApiPart {
  /** What the part is, by the section its kind is written under — a channel's own message is of `messages`. */
  kind: AsyncApiComponentKind;
  name: string;
  /** Where the part is written: the names from the document's root down to it. */
  path: readonly string[];
  outlineKey: string;
}

export interface AsyncApiFollowed {
  /** What is said once every reference inside the text is followed; undefined behind one to another file or to nowhere. */
  value: unknown;
  /** Where that value is written. */
  path: readonly string[];
  /** The first reference followed, as written. */
  ref?: string;
}

/** What refers to a part: a part, or a place that is none, named by the section it is in. */
export interface AsyncApiUse {
  name: string;
  part?: AsyncApiPart;
}

export interface AsyncApiReading {
  root: Json;
  servers: readonly AsyncApiPart[];
  channels: readonly AsyncApiPart[];
  operations: readonly AsyncApiPart[];
  /** The reusable parts of one kind, in the order the document writes them. */
  componentsOf(kind: AsyncApiComponentKind): readonly AsyncApiPart[];
  /** The part an outline key is the row of. */
  partOf(outlineKey: string): AsyncApiPart | undefined;
  /** The part written at a place. */
  partAt(path: readonly string[]): AsyncApiPart | undefined;
  /** A value written at `path`, its references followed. */
  follow(value: unknown, path: readonly string[]): AsyncApiFollowed;
  read(part: AsyncApiPart): AsyncApiFollowed;
  /** The messages a channel lists; `channel` is the channel as `follow` gave it. */
  messagesOf(channel: AsyncApiFollowed): { name: string; path: readonly string[] }[];
  /** Everything whose text refers to the part, the part itself left out. */
  usesOf(part: AsyncApiPart): AsyncApiUse[];
  /** Everything whose text refers to the part or to anything written under it, the part itself left out. */
  usesUnder(part: AsyncApiPart): AsyncApiUse[];
  /** The lines of the file a value is written in, set against its own margin. */
  linesAt(path: readonly string[]): string | undefined;
  /**
   * What the text writes at a place where it writes a plain value, one
   * a page can write anew by itself (`yaml-value`); null where it
   * writes none.
   */
  plainKindAt(path: readonly string[]): YamlValueKind | null;
  /**
   * Whether the text writes at a place a text a page can write anew by
   * itself, however it writes it — on its key's line, over lines, as a
   * block (`yaml-text`).
   */
  takesTextAt(path: readonly string[]): boolean;
  /**
   * Whether the text writes at a place a list a page can add an item to
   * and take one from by itself (`yaml-list`): one in block style, or
   * none yet under a part written in block style.
   */
  takesItemsAt(path: readonly string[]): boolean;
  /**
   * Whether the text writes at a place a list of plain values a page
   * can add a word to and take one from by itself, as lines or in flow
   * style on one line (`yaml-plain-list`), or none yet under a mapping
   * written in block style.
   */
  takesWordsAt(path: readonly string[]): boolean;
  /**
   * What the items of such a list say, where the text writes one at a
   * place that holds an item at least, all of one kind — words,
   * numbers, or true and false; null where it writes none such.
   */
  plainItemsAt(path: readonly string[]): YamlPlainItems | null;
  /**
   * Whether the text writes at a place a mapping a page can write a
   * field under by itself, as its last lines (`yaml-mapping`): one in
   * block style that holds an entry at least.
   */
  takesFieldsAt(path: readonly string[]): boolean;
}

/** How deep a document is walked for its references. */
const MAX_WALK_DEPTH = 64;

/** The sections whose entries are parts, each entry a name under the section. */
const TOP_SECTIONS = ['servers', 'channels', 'operations'] as const;

function heldKeys(groups: readonly SpecOutlineNode[]): Set<string> {
  const keys = new Set<string>();
  const pending = [...groups];
  for (let node = pending.pop(); node !== undefined; node = pending.pop()) {
    if (node.offset !== null) keys.add(node.key);
    pending.push(...node.children);
  }
  return keys;
}

function entryNames(value: unknown): string[] {
  return isRecord(value) ? Object.keys(value) : [];
}

class Reading implements AsyncApiReading {
  readonly servers: AsyncApiPart[] = [];
  readonly channels: AsyncApiPart[] = [];
  readonly operations: AsyncApiPart[] = [];
  private readonly components = new Map<AsyncApiComponentKind, AsyncApiPart[]>();
  private readonly byKey = new Map<string, AsyncApiPart>();
  private readonly byPlace = new Map<string, AsyncApiPart>();
  private uses: Map<string, AsyncApiUse[]> | null = null;

  constructor(
    private readonly doc: Document,
    private readonly content: string,
    readonly root: Json,
    private readonly held: ReadonlySet<string>,
  ) {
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

  /** A part is one only where the outline has its row. */
  private add(
    listed: AsyncApiPart[] | null,
    kind: AsyncApiComponentKind,
    name: string,
    path: readonly string[],
    outlineKey: string,
  ): void {
    if (!this.held.has(outlineKey)) return;
    const part: AsyncApiPart = { kind, name, path, outlineKey };
    listed?.push(part);
    this.byKey.set(outlineKey, part);
    this.byPlace.set(pointerOf(path), part);
  }

  partOf(outlineKey: string): AsyncApiPart | undefined {
    return this.byKey.get(outlineKey);
  }

  partAt(path: readonly string[]): AsyncApiPart | undefined {
    return this.byPlace.get(pointerOf(path));
  }

  follow(value: unknown, path: readonly string[]): AsyncApiFollowed {
    let at = value;
    let where = path;
    let first: string | undefined;
    for (let hop = 0; hop < MAX_REFERENCE_HOPS; hop++) {
      const ref = refOf(at);
      if (ref === undefined) return { value: at, path: where, ...(first !== undefined ? { ref: first } : {}) };
      first ??= ref;
      if (!isLocalRef(ref)) break;
      where = pointerSegments(ref);
      at = valueAt(this.root, where);
    }
    return { value: undefined, path: where, ...(first !== undefined ? { ref: first } : {}) };
  }

  read(part: AsyncApiPart): AsyncApiFollowed {
    return this.follow(valueAt(this.root, part.path), part.path);
  }

  messagesOf(channel: AsyncApiFollowed): { name: string; path: readonly string[] }[] {
    return entryNames(own(channel.value, 'messages')).map((name) => ({
      name,
      path: [...channel.path, 'messages', name],
    }));
  }

  usesOf(part: AsyncApiPart): AsyncApiUse[] {
    this.uses ??= this.readUses();
    return (this.uses.get(pointerOf(part.path)) ?? []).filter((use) => use.part !== part);
  }

  usesUnder(part: AsyncApiPart): AsyncApiUse[] {
    this.uses ??= this.readUses();
    const place = pointerOf(part.path);
    const found: AsyncApiUse[] = [];
    for (const [named, uses] of this.uses) {
      if (named !== place && !named.startsWith(`${place}/`)) continue;
      for (const use of uses) {
        if (use.part === part || found.some((held) => held.part === use.part && held.name === use.name)) continue;
        found.push(use);
      }
    }
    return found;
  }

  /** Every reference inside the text, by the place it names, said once for each part that holds one. */
  private readUses(): Map<string, AsyncApiUse[]> {
    const uses = new Map<string, AsyncApiUse[]>();
    const walk = (value: unknown, path: string[], depth: number): void => {
      if (typeof value !== 'object' || value === null || depth > MAX_WALK_DEPTH) return;
      if (Array.isArray(value)) {
        value.forEach((entry, index) => {
          walk(entry, [...path, String(index)], depth + 1);
        });
        return;
      }
      const ref = refOf(value);
      if (ref !== undefined && isLocalRef(ref)) {
        const named = pointerOf(pointerSegments(ref));
        const user = this.holderOf(path);
        const held = uses.get(named) ?? [];
        if (!held.some((use) => use.part === user.part && use.name === user.name)) held.push(user);
        uses.set(named, held);
      }
      for (const [key, entry] of Object.entries(value)) walk(entry, [...path, key], depth + 1);
    };
    walk(this.root, [], 0);
    return uses;
  }

  /** The part a place is inside: a reusable part, or an entry of a top section. */
  private holderOf(path: readonly string[]): AsyncApiUse {
    const depth = path[0] === 'components' ? 3 : TOP_SECTIONS.some((section) => section === path[0]) ? 2 : 0;
    const part = depth > 0 && path.length >= depth ? this.partAt(path.slice(0, depth)) : undefined;
    return part !== undefined ? { name: part.name, part } : { name: path[0] ?? '' };
  }

  linesAt(path: readonly string[]): string | undefined {
    let node: unknown = this.doc.contents;
    for (const segment of path) {
      if (isMap(node)) {
        node = node.items.find((item) => isScalar(item.key) && text(item.key.value) === segment)?.value;
      } else if (isSeq(node)) {
        node = node.items[Number(segment)];
      } else {
        return undefined;
      }
    }
    const range = isMap(node) || isSeq(node) || isScalar(node) ? node.range : undefined;
    if (range === undefined || range === null) return undefined;
    const [start, end] = range;
    // The margin is that of the line the value starts on: a value may start after its key.
    const before = this.content.slice(this.content.lastIndexOf('\n', start - 1) + 1, start);
    const margin = before.length - before.trimStart().length;
    const lines = this.content.slice(start, end).split(/\r?\n/);
    return lines
      .map((line, index) => (index === 0 ? line : line.slice(Math.min(margin, line.length - line.trimStart().length))))
      .join('\n')
      .trimEnd();
  }

  plainKindAt(path: readonly string[]): YamlValueKind | null {
    return yamlValueAt(this.doc.contents, this.content, path)?.kind ?? null;
  }

  takesTextAt(path: readonly string[]): boolean {
    return yamlTextAt(this.doc.contents, this.content, path) !== null;
  }

  takesItemsAt(path: readonly string[]): boolean {
    return yamlListAt(this.doc.contents, this.content, path) !== null;
  }

  takesWordsAt(path: readonly string[]): boolean {
    return yamlPlainListAt(this.doc.contents, this.content, path) !== null;
  }

  plainItemsAt(path: readonly string[]): YamlPlainItems | null {
    return yamlPlainItemsAt(this.doc.contents, this.content, path);
  }

  takesFieldsAt(path: readonly string[]): boolean {
    return yamlMappingAt(this.doc.contents, path) !== null;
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
  return new Reading(doc, content, root, heldKeys(groups));
}
