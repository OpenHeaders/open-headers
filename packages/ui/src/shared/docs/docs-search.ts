/**
 * What the Docs window lists: a host's pages as rows, and the rows a
 * word finds — a page by its title or its summary, then the parts
 * inside pages by their heading or the line the host says about them.
 *
 * Pure: every text comes in already read in the reader's language, so
 * a word is matched against what the rows draw and nothing else.
 */

import type { MessageKey } from '@openheaders/i18n';
import type React from 'react';
import { type DocArea, type DocSection, docFilingKeys } from './registry';

/** A stretch of a text, end excluded. */
export type TextRange = readonly [start: number, end: number];

/** Where a word stands in a text, in order; empty when it does not. */
export type WordFinder = (text: string) => readonly TextRange[];

export interface DocRow {
  /** What opening the row asks for: a page's id, or a part's. */
  docId: string;
  title: string;
  summary: string | null;
  /** The icon of the page the row opens. */
  icon: React.ReactNode;
  /** The title of the page a part sits in; `null` on a page's own row. */
  page: string | null;
}

export interface DocRowGroup {
  id: string;
  /** What the rows are filed under; `null` where nothing needs saying. */
  label: string | null;
  rows: readonly DocRow[];
}

export interface DocListing {
  /** Pages, under what they are filed under. */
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

function pageRow(section: DocSection, texts: DocTexts): DocRow {
  return {
    docId: section.id,
    title: texts.text(section.titleKey),
    summary: texts.text(section.summaryKey),
    icon: section.icon,
    page: null,
  };
}

function partRows(section: DocSection, texts: DocTexts): DocRow[] {
  return (section.parts ?? []).map((part) => ({
    docId: part.id,
    title: texts.text(part.titleKey),
    summary: texts.partSummary(part.id),
    icon: section.icon,
    page: texts.text(section.titleKey),
  }));
}

/** Every page of the host, as Contents lists them: under its area and
 *  its group's label. A host of one area has no area to tell apart, so
 *  its pages stand under their group's label alone. */
export function listDocs(areas: readonly DocArea[], texts: DocTexts): DocListing {
  const oneArea = areas.length === 1;
  return {
    pages: areas.flatMap((area) =>
      area.groups.map((group, at): DocRowGroup => {
        const filed = oneArea ? (group.labelKey === undefined ? [] : [group.labelKey]) : docFilingKeys({ area, group });
        return {
          id: `${area.id}/${at}`,
          label: filed.length === 0 ? null : filed.map((key) => texts.text(key)).join(' · '),
          rows: group.sections.map((section) => pageRow(section, texts)),
        };
      }),
    ),
    parts: [],
  };
}

/** The pages and the parts whose drawn text holds the word, the pages
 *  filed under their areas. */
export function searchDocs(areas: readonly DocArea[], texts: DocTexts, find: WordFinder): DocListing {
  const oneArea = areas.length === 1;
  const holds = (row: DocRow): boolean =>
    find(row.title).length > 0 || (row.summary !== null && find(row.summary).length > 0);
  const sectionsOf = (area: DocArea): readonly DocSection[] => area.groups.flatMap((group) => group.sections);
  return {
    pages: areas
      .map(
        (area): DocRowGroup => ({
          id: area.id,
          label: oneArea ? null : texts.text(area.nameKey),
          rows: sectionsOf(area)
            .map((section) => pageRow(section, texts))
            .filter(holds),
        }),
      )
      .filter((group) => group.rows.length > 0),
    parts: areas.flatMap((area) => sectionsOf(area).flatMap((section) => partRows(section, texts))).filter(holds),
  };
}

/** A listing's rows in the order they are drawn. */
export function rowsOf(listing: DocListing): readonly DocRow[] {
  return [...listing.pages.flatMap((group) => group.rows), ...listing.parts];
}
