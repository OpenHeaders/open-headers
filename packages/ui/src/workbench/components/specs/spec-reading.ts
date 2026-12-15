/**
 * The reader of a spec's document — what any text written in YAML or
 * JSON says once it is read for its parts, whatever its format: a part
 * by its outline row and by where it is written, a reference inside the
 * text followed, what refers to a part, and what the text takes at a
 * place where a page writes by itself. Read off the text and never
 * stored.
 *
 * What is read says whether the part that reads it writes it itself
 * (`writesItself`): a value reached through a reference is another
 * part's to change, and so is everything read under it — a word each
 * value read under a holder is given as it is read (`heldBy`). The
 * reference itself is its holder's: what was read through one says
 * where it is written (`namedAt`), for a page that names another part
 * in its place.
 *
 * Which entries of a document are parts, and which part a place is
 * inside, is its format's to say (`asyncapi-reading`,
 * `openapi-reading`): a format's reader holds each part it reads, and
 * a part is one only where the outline of the same text has its row. A
 * reference to another file is kept as written and never read.
 *
 * What refers to a part does so by a reference. A format whose text
 * names a part another way too — by its name alone — says which places
 * a mapping names so (`namedBy`), and those read as its references do.
 */

import type { Document } from 'yaml';
import { isMap, isScalar, isSeq } from 'yaml';
import {
  eachRecord,
  isLocalRef,
  type Json,
  MAX_REFERENCE_HOPS,
  pointerOf,
  pointerSegments,
  refOf,
  text,
  valueAt,
} from './spec-doc-values';
import type { SpecOutlineNode } from './spec-outline';
import { yamlEntryTakesAt } from './yaml-entry-lines';
import { yamlListAt } from './yaml-list';
import { yamlMappingAt } from './yaml-mapping';
import { type YamlPlainItems, yamlPlainItemsAt, yamlPlainListAt } from './yaml-plain-list';
import { yamlRenamesAt } from './yaml-rename';
import { yamlTextAt } from './yaml-text';
import { type YamlValueKind, yamlValueAt } from './yaml-value';

export interface SpecPart<Kind extends string = string> {
  /** What the part is, as its format names its kinds. */
  kind: Kind;
  name: string;
  /** Where the part is written: the names from the document's root down to it. */
  path: readonly string[];
  outlineKey: string;
}

export interface SpecFollowed {
  /** What is said once every reference inside the text is followed; undefined behind one to another file or to nowhere. */
  value: unknown;
  /** Where that value is written. */
  path: readonly string[];
  /** The first reference followed, as written. */
  ref?: string;
  /** Where that reference is written: the names from the text's root down to it. */
  refAt?: readonly string[];
  /**
   * The value is another part's to change though no reference was
   * followed to it: what holds it was read through one (`heldBy`), or
   * what reads it is written under the part that writes it — an
   * operation its path's parameters.
   */
  ofAnother?: true;
}

/**
 * Whether what was read is written by the part that reads it: through
 * no reference, itself and everything it is written under. What a
 * reference names is another part's to change, and so is all that part
 * holds.
 */
export function writesItself(read: SpecFollowed): boolean {
  return read.ref === undefined && read.ofAnother !== true;
}

/**
 * What was read under a holder, said as the holder's: under one that
 * does not write itself it is another part's too, however deep it
 * stands.
 */
export function heldBy(holder: SpecFollowed, read: SpecFollowed): SpecFollowed {
  return writesItself(holder) ? read : { ...read, ofAnother: true };
}

/**
 * Where what was read writes an entry, by the names from the text's
 * root down to it — its own place, or one under names of its own;
 * undefined where it is another part's to change.
 */
export function placeUnder(read: SpecFollowed, ...names: string[]): readonly string[] | undefined {
  return writesItself(read) ? [...read.path, ...names] : undefined;
}

/**
 * Where the reference a value was read through is written, for a page
 * that names another part in its place: the first one followed, where
 * what holds it writes it itself. Undefined where no reference was
 * followed, and where the reference is another part's to change.
 */
export function namedAt(read: SpecFollowed): readonly string[] | undefined {
  return read.ofAnother === true ? undefined : read.refAt;
}

/** What refers to a part: a part, or a place that is none, named by the section it is in. */
export interface SpecUse<Part extends SpecPart = SpecPart> {
  name: string;
  part?: Part;
}

export interface SpecReading<Part extends SpecPart = SpecPart> {
  root: Json;
  /** The part an outline key is the row of. */
  partOf(outlineKey: string): Part | undefined;
  /** The part written at a place. */
  partAt(path: readonly string[]): Part | undefined;
  /** A value written at `path`, its references followed. */
  follow(value: unknown, path: readonly string[]): SpecFollowed;
  read(part: Part): SpecFollowed;
  /** Everything whose text refers to the part, the part itself left out. */
  usesOf(part: Part): SpecUse<Part>[];
  /** Everything whose text refers to the part or to anything written under it, the part itself left out. */
  usesUnder(part: Part): SpecUse<Part>[];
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
   * written in block style. `stays` for a list its key has to say, with
   * an item or with none: its key is never taken out with its last.
   */
  takesWordsAt(path: readonly string[], stays?: boolean): boolean;
  /**
   * What the items of such a list say, where the text writes one at a
   * place that holds an item at least, all of one kind — words,
   * numbers, or true and false; null where it writes none such.
   */
  plainItemsAt(path: readonly string[], stays?: boolean): YamlPlainItems | null;
  /**
   * Whether the text writes at a place a mapping a page can write a
   * field under by itself, as its last lines (`yaml-mapping`): one in
   * block style that holds an entry at least.
   */
  takesFieldsAt(path: readonly string[]): boolean;
  /**
   * Whether the text writes at a place an entry a page can write anew
   * by itself whatever it says, write where its mapping holds none of
   * its name yet, and take out (`yaml-entry-lines`): one of a mapping
   * in block style, its key at the start of its line.
   */
  takesEntryAt(path: readonly string[]): boolean;
  /**
   * Whether the text writes at a place an entry a page can name anew by
   * itself, with every reference of the text that goes through it
   * (`yaml-rename`): one of a mapping in block style, wherever the
   * names and a list's places lead to it.
   */
  takesNameAt(path: readonly string[]): boolean;
}

/**
 * Whether a page can write by itself an entry more under the map a
 * place is of: a map the text takes a field under, or — where the text
 * writes nothing there yet — one under what holds it, which then takes
 * the map's key with its first entry. What is written as a reference
 * says what another says, and takes no key of its own.
 */
export function takesEntriesAt(reading: SpecReading, at: readonly string[]): boolean {
  if (at.length === 0) return false;
  if (valueAt(reading.root, at) !== undefined) return reading.takesFieldsAt(at);
  const holder = at.slice(0, -1);
  return refOf(valueAt(reading.root, holder)) === undefined && reading.takesFieldsAt(holder);
}

/**
 * Whether a page can write by itself an item more into the list a
 * place is of: a list the text takes an item into, which — where the
 * text writes nothing there yet — is one under what holds it, which
 * then takes the list's key with its first item. What is written as a
 * reference says what another says, and takes no key of its own.
 */
export function takesItemAt(reading: SpecReading, at: readonly string[]): boolean {
  if (at.length === 0 || !reading.takesItemsAt(at)) return false;
  if (valueAt(reading.root, at) !== undefined) return true;
  const holder = at.slice(0, -1);
  return refOf(valueAt(reading.root, holder)) === undefined && reading.takesFieldsAt(holder);
}

/** The outline keys of the rows that stand somewhere in the text. */
export function heldOutlineKeys(groups: readonly SpecOutlineNode[]): Set<string> {
  const keys = new Set<string>();
  const pending = [...groups];
  for (let node = pending.pop(); node !== undefined; node = pending.pop()) {
    if (node.offset !== null) keys.add(node.key);
    pending.push(...node.children);
  }
  return keys;
}

/**
 * A document read for its parts. A format's reader extends it: it holds
 * each part its document writes (`hold`) and says which part a place is
 * inside (`holderOf`).
 */
export abstract class SpecDocumentReading<Part extends SpecPart> implements SpecReading<Part> {
  private readonly byKey = new Map<string, Part>();
  private readonly byPlace = new Map<string, Part>();
  private uses: Map<string, SpecUse<Part>[]> | null = null;

  protected constructor(
    private readonly doc: Document,
    private readonly content: string,
    readonly root: Json,
    private readonly held: ReadonlySet<string>,
  ) {}

  /** Take a part as one of the document's; false where the outline has no row for it — it is then none. */
  protected hold(part: Part): boolean {
    if (!this.held.has(part.outlineKey)) return false;
    this.byKey.set(part.outlineKey, part);
    this.byPlace.set(pointerOf(part.path), part);
    return true;
  }

  /** The part a place is inside, for what refers from there; a place in none is named by the section it is in. */
  protected abstract holderOf(path: readonly string[]): SpecUse<Part>;

  /**
   * The places a mapping names by something other than a reference —
   * a name its format reads as one; none in a format whose every name
   * is a reference.
   */
  protected namedBy(_record: Json, _path: readonly string[]): readonly (readonly string[])[] {
    return [];
  }

  partOf(outlineKey: string): Part | undefined {
    return this.byKey.get(outlineKey);
  }

  partAt(path: readonly string[]): Part | undefined {
    return this.byPlace.get(pointerOf(path));
  }

  follow(value: unknown, path: readonly string[]): SpecFollowed {
    let at = value;
    let where = path;
    let first: Pick<SpecFollowed, 'ref' | 'refAt'> | undefined;
    for (let hop = 0; hop < MAX_REFERENCE_HOPS; hop++) {
      const ref = refOf(at);
      if (ref === undefined) return { value: at, path: where, ...first };
      first ??= { ref, refAt: [...where, '$ref'] };
      if (!isLocalRef(ref)) break;
      where = pointerSegments(ref);
      at = valueAt(this.root, where);
    }
    return { value: undefined, path: where, ...first };
  }

  read(part: Part): SpecFollowed {
    return this.follow(valueAt(this.root, part.path), part.path);
  }

  usesOf(part: Part): SpecUse<Part>[] {
    this.uses ??= this.readUses();
    return (this.uses.get(pointerOf(part.path)) ?? []).filter((use) => use.part !== part);
  }

  usesUnder(part: Part): SpecUse<Part>[] {
    this.uses ??= this.readUses();
    const place = pointerOf(part.path);
    const found: SpecUse<Part>[] = [];
    for (const [named, uses] of this.uses) {
      if (named !== place && !named.startsWith(`${place}/`)) continue;
      for (const use of uses) {
        if (use.part === part || found.some((held) => held.part === use.part && held.name === use.name)) continue;
        found.push(use);
      }
    }
    return found;
  }

  /** Everything the text names inside itself, by the place named, said once for each part that names it. */
  private readUses(): Map<string, SpecUse<Part>[]> {
    const uses = new Map<string, SpecUse<Part>[]>();
    eachRecord(this.root, (record, path) => {
      const ref = refOf(record);
      const places = this.namedBy(record, path).map(pointerOf);
      if (ref !== undefined && isLocalRef(ref)) places.unshift(pointerOf(pointerSegments(ref)));
      if (places.length === 0) return;
      const user = this.holderOf(path);
      for (const named of places) {
        const held = uses.get(named) ?? [];
        if (!held.some((use) => use.part === user.part && use.name === user.name)) held.push(user);
        uses.set(named, held);
      }
    });
    return uses;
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

  takesWordsAt(path: readonly string[], stays = false): boolean {
    return yamlPlainListAt(this.doc.contents, this.content, path, stays) !== null;
  }

  plainItemsAt(path: readonly string[], stays = false): YamlPlainItems | null {
    return yamlPlainItemsAt(this.doc.contents, this.content, path, stays);
  }

  takesFieldsAt(path: readonly string[]): boolean {
    return yamlMappingAt(this.doc.contents, path) !== null;
  }

  takesEntryAt(path: readonly string[]): boolean {
    return yamlEntryTakesAt(this.doc.contents, this.content, path);
  }

  takesNameAt(path: readonly string[]): boolean {
    return isMap(this.doc.contents) && yamlRenamesAt(this.doc.contents, path);
  }
}
