/**
 * What a card says of a part read through its document's reader
 * (`spec-reading`) — the readings that are true of any format written
 * in YAML or JSON, said once for each format's cards (`asyncapi-card`,
 * `openapi-card`).
 *
 * What a card has no reading of it draws as the document wrote it: a
 * plain value as a field under its own keyword, anything deeper as its
 * own lines of the file. A reference to a part is a name that leads to
 * it, never that part's text again.
 *
 * A plain value says where the text writes it, for a page that writes
 * it anew, and so does a description and a list of names — each only
 * where what says it writes it itself: one read through a reference is
 * another part's to change and says no place, and nor does anything
 * read under it (`writesItself`). The reference itself is its holder's:
 * the part an entry stands for says where the reference to it is
 * written, where a format's cards say the text takes another there.
 */

import type { SpecFormat } from '@openheaders/core/types';
import {
  factsSection,
  linesSection,
  linksSection,
  plainField,
  type SpecCardBody,
  type SpecCardField,
  type SpecCardHeading,
  type SpecCardLink,
  type SpecCardSection,
  type SpecCardTypePart,
} from './spec-card-shapes';
import { isLocalRef, isRecord, list, own, pointerSegments, refOf, text } from './spec-doc-values';
import { SPEC_FORMAT_LABELS } from './spec-format-labels';
import { namedAt, type SpecFollowed, type SpecReading, writesItself } from './spec-reading';

/** A reference as a name, leading to its part where the text holds one. */
export function namePart(reading: SpecReading, ref: string): SpecCardTypePart {
  if (!isLocalRef(ref)) return { text: ref, external: true };
  const path = pointerSegments(ref);
  const part = reading.partAt(path);
  const name = path[path.length - 1] ?? ref;
  return part !== undefined ? { text: name, outlineKey: part.outlineKey } : { text: name };
}

export function groupHeading(outlineKey: string, keyword: string): SpecCardHeading {
  return { kind: 'group', outlineKey, text: keyword };
}

export function described(value: unknown): Pick<SpecCardBody, 'description'> {
  const description = text(own(value, 'description'));
  return description !== undefined ? { description } : {};
}

/**
 * What a part says of itself as its card's description, saying where
 * the part writes it itself, for a page to write it anew: under its
 * keyword, however many lines the text writes it over. One read through
 * a reference is another part's to change and says no place; a text is
 * one only where the keyword says a string, so none is said with no
 * description.
 */
export function describedAt(
  reading: SpecReading,
  read: SpecFollowed,
): Pick<SpecCardBody, 'description' | 'descriptionAt'> {
  const said = described(read.value);
  const at = [...read.path, 'description'];
  return writesItself(read) && reading.takesTextAt(at) ? { ...said, descriptionAt: at } : said;
}

/**
 * The part an entry written as a reference stands for, as a name that
 * leads to it. The name says where the reference is written, for a page
 * that names another part in its place, where what holds the entry
 * writes it itself and the format says the text takes one there
 * (`namesAt`); a format that says nothing names no place.
 */
export function standsFor(
  reading: SpecReading,
  followed: SpecFollowed,
  namesAt?: (at: readonly string[]) => boolean,
): { ref?: SpecCardTypePart } {
  if (followed.ref === undefined) return {};
  const at = namedAt(followed);
  const named = namePart(reading, followed.ref);
  return { ref: at !== undefined && namesAt?.(at) === true ? { ...named, at } : named };
}

export function isPlain(value: unknown): boolean {
  return text(value) !== undefined;
}

/**
 * Where a plain value is written, for a page to write it anew: under
 * its keyword — the reference by which a part names another under that
 * — where what says it writes it itself. One read through a reference
 * is another part's to change and says no place.
 */
export function writtenAt(reading: SpecReading, read: SpecFollowed, ...names: string[]): readonly string[] | undefined {
  const at = [...read.path, ...names];
  return writesItself(read) && reading.plainKindAt(at) !== null ? at : undefined;
}

/**
 * Where a list of names is written, for a page to tick them: under its
 * keyword, where what says it writes it itself and the text takes an
 * item there. One read through a reference is another part's to change
 * and says no place.
 */
export function listedAt(reading: SpecReading, read: SpecFollowed, keyword: string): readonly string[] | undefined {
  const at = [...read.path, keyword];
  return writesItself(read) && reading.takesItemsAt(at) ? at : undefined;
}

/**
 * A part another names by a reference under a keyword: a name that
 * leads to it, saying where the reference is written for a page that
 * names another in its place.
 */
export function namedPart(reading: SpecReading, read: SpecFollowed, keyword: string, ref: string): SpecCardTypePart {
  const at = writtenAt(reading, read, keyword, '$ref');
  return { ...namePart(reading, ref), ...(at !== undefined ? { at } : {}) };
}

/** A plain value a part says, as a field under its keyword, which says where the part writes it itself. */
export function plainValueField(
  reading: SpecReading,
  read: SpecFollowed,
  keyword: string,
  said: string,
): SpecCardField {
  const at = writtenAt(reading, read, keyword);
  return plainField(keyword, { type: [{ text: said, ...(at !== undefined ? { at } : {}) }] });
}

/** The plain values a card draws as its mark and its box, as fields too, in the order the card draws them. */
export function lineFields(
  reading: SpecReading,
  read: SpecFollowed,
  keywords: readonly string[],
): Pick<SpecCardBody, 'lineFields'> {
  const fields = keywords.flatMap((keyword) => {
    const said = text(own(read.value, keyword));
    return said === undefined ? [] : [plainValueField(reading, read, keyword, said)];
  });
  return fields.length > 0 ? { lineFields: fields } : {};
}

/**
 * What a part says that its card has no reading of, as the document
 * wrote it: a plain value, a list of them or a reference to a part a
 * field under its keyword, a map of plain values one field of its
 * pairs, anything deeper its own lines of the file.
 */
export function unread(
  reading: SpecReading,
  read: SpecFollowed,
  handled: ReadonlySet<string>,
): { fields: SpecCardField[]; lines: SpecCardSection[] } {
  const fields: SpecCardField[] = [];
  const lines: SpecCardSection[] = [];
  if (!isRecord(read.value)) return { fields, lines };
  for (const [keyword, entry] of Object.entries(read.value)) {
    if (handled.has(keyword)) continue;
    const said = text(entry);
    if (said !== undefined) {
      fields.push(plainValueField(reading, read, keyword, said));
      continue;
    }
    const ref = refOf(entry);
    if (ref !== undefined && (!isLocalRef(ref) || reading.partAt(pointerSegments(ref)) !== undefined)) {
      fields.push(plainField(keyword, { type: [namePart(reading, ref)] }));
      continue;
    }
    const followed = reading.follow(entry, [...read.path, keyword]);
    const { value } = followed;
    if (Array.isArray(value) && value.length > 0 && value.every(isPlain)) {
      fields.push(plainField(keyword, { type: [{ text: value.map(text).join(', ') }] }));
    } else if (isRecord(value) && Object.keys(value).length > 0 && Object.values(value).every(isPlain)) {
      fields.push(
        plainField(keyword, {
          facts: Object.entries(value).map(([name, pair]) => ({ keyword: name, text: text(pair) ?? '' })),
        }),
      );
    } else if (isRecord(value) || Array.isArray(value)) {
      const written = reading.linesAt(followed.path);
      if (written !== undefined && written !== '') {
        lines.push({ ...linesSection({ kind: 'text', text: keyword }, written), ...standsFor(reading, followed) });
      }
    }
  }
  return { fields, lines };
}

export function fieldsIfAny(fields: SpecCardField[]): SpecCardSection[] {
  return fields.length > 0 ? [factsSection(null, fields)] : [];
}

/** Entries that are each a part written in place or a reference to one, as links. */
export function namedLinks(
  reading: SpecReading,
  entries: unknown,
  path: readonly string[],
  say: (value: unknown) => { label?: string; detail?: string },
): SpecCardLink[] {
  return list(entries).flatMap((entry, index): SpecCardLink[] => {
    const followed = reading.follow(entry, [...path, String(index)]);
    const { label, detail } = say(followed.value);
    const more = detail !== undefined ? { detail } : {};
    if (followed.ref === undefined) return label === undefined ? [] : [{ label, ...more }];
    const { text: name, outlineKey, external } = namePart(reading, followed.ref);
    return [
      {
        label: name,
        ...(outlineKey !== undefined ? { outlineKey } : {}),
        ...more,
        ...(external === true ? { external } : {}),
      },
    ];
  });
}

export function linksIfAny(heading: SpecCardHeading, links: SpecCardLink[]): SpecCardSection[] {
  return links.length > 0 ? [linksSection(heading, links)] : [];
}

const WEB_ADDRESS = /^https?:\/\//i;

/**
 * Who a document names — its contact, its license — as one field: the
 * name, which leads to the web address written beside it, then what
 * else is said, an email by itself and anything more after its keyword.
 * None for an entry that is not plain values alone: it reads as the
 * rest of what the card has no reading of.
 */
export function namedParty(info: SpecFollowed, keyword: string): SpecCardField[] {
  const party = own(info.value, keyword);
  if (!isRecord(party) || Object.keys(party).length === 0 || !Object.values(party).every(isPlain)) return [];
  const name = text(party.name);
  const url = text(party.url);
  const href = url !== undefined && WEB_ADDRESS.test(url) ? url : undefined;
  const lead = name ?? href;
  const facts: SpecCardField['facts'] = [];
  for (const [said, value] of Object.entries(party)) {
    const read = text(value) ?? '';
    if (said === 'name' || (said === 'url' && href !== undefined)) continue;
    facts.push(said === 'email' ? { text: read } : { keyword: said, text: read });
  }
  return [
    plainField(keyword, {
      type: lead !== undefined ? [{ text: lead, ...(href !== undefined ? { href } : {}) }] : [],
      facts,
    }),
  ];
}

/**
 * What a document's head says of itself: its name, version,
 * description and plain facts — who it names as its contact and its
 * license each one field. Its name and its version say where the text
 * writes them, as a plain fact does. Which entries a format's cards
 * read another way is the format's to say (`read`), and so is what it
 * says of its head beside them (`more`).
 */
export function headFacts(
  reading: SpecReading,
  format: SpecFormat,
  read: { info: ReadonlySet<string>; root: ReadonlySet<string> },
  more: SpecCardField[] = [],
): SpecCardBody {
  const { root } = reading;
  const info: SpecFollowed = { value: root.info, path: ['info'] };
  const title = text(own(root.info, 'title'));
  const subtitle = text(own(root.info, 'version'));
  const titleAt = title !== undefined ? writtenAt(reading, info, 'title') : undefined;
  const subtitleAt = subtitle !== undefined ? writtenAt(reading, info, 'version') : undefined;
  const known = [...namedParty(info, 'contact'), ...namedParty(info, 'license')];
  // An entry with no reading as a name reads as the rest of what the head says.
  const handled = new Set([...read.info, ...known.map((field) => field.name)]);
  const fields = [
    ...unread(reading, info, handled).fields,
    ...known,
    ...unread(reading, { value: root, path: [] }, read.root).fields,
    ...more,
  ];
  return {
    title: title ?? '',
    ...(titleAt !== undefined ? { titleAt } : {}),
    chip: SPEC_FORMAT_LABELS[format],
    deprecated: false,
    ...(subtitle !== undefined ? { subtitle } : {}),
    ...(subtitleAt !== undefined ? { subtitleAt } : {}),
    ...describedAt(reading, info),
    sections: fieldsIfAny(fields),
  };
}
