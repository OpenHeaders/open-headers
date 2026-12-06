/**
 * What the Docs window lists: a host's pages as rows, and the rows a
 * word finds — a page by its title or its summary, then the parts
 * inside pages by their heading or the line the host says about them.
 *
 * Pure: every text comes in already read in the reader's language, so
 * a word is matched against what the rows draw and nothing else.
 */

import type { MessageKey } from '@openheaders/i18n';
import type { DocGroup } from './registry';

/** A stretch of a text, end excluded. */
export type TextRange = readonly [start: number, end: number];

/** Where a word stands in a text, in order; empty when it does not. */
export type WordFinder = (text: string) => readonly TextRange[];

export interface DocRow {
  /** What opening the row asks for: a page's id, or a part's. */
  docId: string;
  title: string;
  summary: string | null;
  /** The title of the page a part sits in; `null` on a page's own row. */
  page: string | null;
}

export interface DocRowGroup {
  id: string;
  label: string;
  rows: readonly DocRow[];
}

export interface DocListing {
  /** Pages, under their groups. */
  pages: readonly DocRowGroup[];
  /** Parts inside pages — only a word finds them. */
  parts: readonly DocRow[];
}

export interface DocTexts {
  text: (key: MessageKey) => string;
  /** The line the host says about a part, when it has one. */
  partSummary: (partId: string) => string | null;
}

/** Finds `word` as written, any case. */
export function findWord(word: string): WordFinder {
  const pattern = new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
  return (text) => Array.from(text.matchAll(pattern), (hit): TextRange => [hit.index, hit.index + hit[0].length]);
}

/** Every page of the host, as Contents lists them. */
export function listDocs(groups: readonly DocGroup[], texts: DocTexts): DocListing {
  return {
    pages: groups.map((group) => ({
      id: group.id,
      label: texts.text(group.labelKey),
      rows: group.sections.map((section) => ({
        docId: section.id,
        title: texts.text(section.titleKey),
        summary: texts.text(section.summaryKey),
        page: null,
      })),
    })),
    parts: [],
  };
}

/** The pages and the parts whose drawn text holds the word. */
export function searchDocs(groups: readonly DocGroup[], texts: DocTexts, find: WordFinder): DocListing {
  const holds = (row: DocRow): boolean =>
    find(row.title).length > 0 || (row.summary !== null && find(row.summary).length > 0);
  const parts = groups.flatMap((group) =>
    group.sections.flatMap((section) =>
      (section.parts ?? []).map(
        (part): DocRow => ({
          docId: part.id,
          title: texts.text(part.titleKey),
          summary: texts.partSummary(part.id),
          page: texts.text(section.titleKey),
        }),
      ),
    ),
  );
  return {
    pages: listDocs(groups, texts)
      .pages.map((group) => ({ ...group, rows: group.rows.filter(holds) }))
      .filter((group) => group.rows.length > 0),
    parts: parts.filter(holds),
  };
}

/** A listing's rows in the order they are drawn. */
export function rowsOf(listing: DocListing): readonly DocRow[] {
  return [...listing.pages.flatMap((group) => group.rows), ...listing.parts];
}
