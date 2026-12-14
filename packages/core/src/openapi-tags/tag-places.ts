/**
 * Where each tag of an OpenAPI document stands among its tags: the tags
 * it stands under, the tags it holds, whether operations are listed
 * under it, and what the document says of a tag's parent that cannot be
 * followed. Read once of a document's list, for every reader that lists
 * tags, nests them or files a request by one: none of them reads a
 * tag's `parent` or its `kind` itself.
 *
 * A tag goes by its name: a second entry of a name is no tag. A tag
 * stands under the tag its `parent` names. A parent no tag goes by, and
 * a parent that leads back to the tag itself, is not followed: the tag
 * stands at the top level, and the document is said to be wrong there.
 *
 * Operations are listed under a tag of the kind `nav`, and under one
 * that says no kind. A tag of any other kind — a badge, an audience —
 * marks the operations that name it and lists none: it makes no
 * heading and no folder. A name an operation says that the document
 * lists no tag by is a tag all the same, at the top level, of no kind.
 */

import type { OpenApiTagRule } from './tag-rule';

/** The kind of a tag that operations are listed under, beside one of no kind. */
const NAVIGATION = 'nav';

/** A tag as the document's list writes it. */
export interface OpenApiTagWritten {
  /** Where it stands in the list. */
  at: number;
  name: string;
  parent?: string;
  kind?: string;
  summary?: string;
}

export interface OpenApiTagPlace {
  /** Where the tag stands in the document's list. */
  at: number;
  name: string;
  /** The tags it stands under, from the top level down; none for one at the top level. */
  parents: readonly string[];
  /** The tags it holds, in the document's order. */
  holds: readonly string[];
  kind?: string;
  summary?: string;
  /** Whether operations are listed under it: it makes a heading and a folder. */
  groups: boolean;
}

/** A tag's parent the document cannot mean: one no tag goes by, or one that leads back to the tag. */
export interface OpenApiTagFault {
  kind: 'unknown-parent' | 'circular-parent';
  /** Where the tag stands in the document's list. */
  at: number;
  tag: string;
  parent: string;
}

export interface OpenApiTags {
  /** Every tag the document lists, a tag before the tags it holds, each level in the document's order. */
  places: readonly OpenApiTagPlace[];
  byName: ReadonlyMap<string, OpenApiTagPlace>;
  faults: readonly OpenApiTagFault[];
}

function word(value: unknown): string | undefined {
  if (typeof value === 'string') return value === '' ? undefined : value;
  return typeof value === 'number' ? String(value) : undefined;
}

/** The tags a document's list writes, read off the list's value; an entry that says no name is none. */
export function openApiTagsWritten(listed: unknown): OpenApiTagWritten[] {
  if (!Array.isArray(listed)) return [];
  return listed.flatMap((entry: unknown, at): OpenApiTagWritten[] => {
    if (typeof entry !== 'object' || entry === null) return [];
    const said: { name?: unknown; parent?: unknown; kind?: unknown; summary?: unknown } = entry;
    const name = word(said.name);
    if (name === undefined) return [];
    const parent = word(said.parent);
    const kind = word(said.kind);
    const summary = word(said.summary);
    return [
      {
        at,
        name,
        ...(parent !== undefined ? { parent } : {}),
        ...(kind !== undefined ? { kind } : {}),
        ...(summary !== undefined ? { summary } : {}),
      },
    ];
  });
}

/** Whether the parents a tag's own lead back to it. */
function leadsBack(start: string, parentOf: ReadonlyMap<string, string>): boolean {
  const met = new Set<string>();
  for (let at = parentOf.get(start); at !== undefined && !met.has(at); at = parentOf.get(at)) {
    if (at === start) return true;
    met.add(at);
  }
  return false;
}

/** Where each tag a document's list writes stands, by the document's rule. */
export function openApiTags(rule: OpenApiTagRule, written: readonly OpenApiTagWritten[]): OpenApiTags {
  const tags = new Map<string, OpenApiTagWritten>();
  for (const tag of written) if (!tags.has(tag.name)) tags.set(tag.name, tag);

  // The parents the tags say that a tag goes by, before any is found to lead back.
  const said = new Map<string, string>();
  if (rule.nests) {
    for (const { name, parent } of tags.values()) {
      if (parent !== undefined && tags.has(parent)) said.set(name, parent);
    }
  }
  const faults: OpenApiTagFault[] = [];
  const parentOf = new Map<string, string>();
  for (const { at, name, parent } of tags.values()) {
    if (!rule.nests || parent === undefined) continue;
    if (!tags.has(parent)) faults.push({ kind: 'unknown-parent', at, tag: name, parent });
    else if (leadsBack(name, said)) faults.push({ kind: 'circular-parent', at, tag: name, parent });
    else parentOf.set(name, parent);
  }

  const held = new Map<string, string[]>();
  const top: string[] = [];
  for (const name of tags.keys()) {
    const parent = parentOf.get(name);
    if (parent === undefined) top.push(name);
    else held.set(parent, [...(held.get(parent) ?? []), name]);
  }

  const places: OpenApiTagPlace[] = [];
  const byName = new Map<string, OpenApiTagPlace>();
  const place = (name: string, parents: readonly string[]): void => {
    const tag = tags.get(name);
    if (tag === undefined) return;
    const holds = held.get(name) ?? [];
    const kind = rule.nests ? tag.kind : undefined;
    const summary = rule.nests ? tag.summary : undefined;
    const placed: OpenApiTagPlace = {
      at: tag.at,
      name,
      parents,
      holds,
      ...(kind !== undefined ? { kind } : {}),
      ...(summary !== undefined ? { summary } : {}),
      groups: kind === undefined || kind === NAVIGATION,
    };
    places.push(placed);
    byName.set(name, placed);
    for (const child of holds) place(child, [...parents, name]);
  };
  for (const name of top) place(name, []);
  return { places, byName, faults };
}

/** Whether operations are listed under a name: a tag that groups, or a name the document lists no tag by. */
export function openApiTagGroups(tags: OpenApiTags, name: string): boolean {
  return tags.byName.get(name)?.groups ?? true;
}

/** The tag an operation is listed under and filed by: the first it names that groups; null where none does. */
export function openApiGroupingTag(tags: OpenApiTags, named: readonly string[]): string | null {
  return named.find((name) => openApiTagGroups(tags, name)) ?? null;
}

/**
 * The headings a tag's own stands under, from the top level down: its
 * parents that group. One that lists no operations makes no heading, so
 * what it holds stands a level up.
 */
export function openApiTagGroupedUnder(tags: OpenApiTags, name: string): string[] {
  return (tags.byName.get(name)?.parents ?? []).filter((parent) => openApiTagGroups(tags, parent));
}

/** Every tag a tag holds, at any depth. */
export function openApiTagsUnder(tags: OpenApiTags, name: string): string[] {
  return tags.places.filter((place) => place.parents.includes(name)).map((place) => place.name);
}
