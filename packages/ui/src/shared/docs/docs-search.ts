/**
 * What the Docs window lists: a host's areas as cards, an area's pages
 * as rows, and the rows a word finds — a page by its title or its
 * summary, then the parts inside pages by their heading or the line the
 * host says about them.
 *
 * Pure: every text comes in already read in the reader's language, so
 * a word is matched against what the rows draw and nothing else.
 */

import type { MessageKey } from '@openheaders/i18n';
import type React from 'react';
import type { DocsPlace } from './docs-nav';
import type { DocArea, DocSection } from './registry';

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

export interface DocAreaCard {
  areaId: string;
  name: string;
  summary: string;
  mark: React.ReactNode;
  isNew: boolean;
  pageCount: number;
  /** Where the card goes: the area's own list, or its page when the
   *  area holds one alone. */
  opens: DocsPlace;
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

const sectionsOf = (area: DocArea): readonly DocSection[] => area.groups.flatMap((group) => group.sections);

/** The host's areas, as home lists them. */
export function listAreas(areas: readonly DocArea[], texts: DocTexts): readonly DocAreaCard[] {
  return areas.map((area) => {
    const [first, ...others] = sectionsOf(area);
    return {
      areaId: area.id,
      name: texts.text(area.nameKey),
      summary: texts.text(area.summaryKey),
      mark: area.mark,
      isNew: area.isNew === true,
      pageCount: first === undefined ? 0 : others.length + 1,
      opens:
        first !== undefined && others.length === 0
          ? { kind: 'page', docId: first.id }
          : { kind: 'area', areaId: area.id },
    };
  });
}

/** An area's own pages, each run under its group's label. */
export function listArea(area: DocArea, texts: DocTexts): DocListing {
  return {
    pages: area.groups.map((group, at) => ({
      id: `${area.id}/${at}`,
      label: group.labelKey === undefined ? null : texts.text(group.labelKey),
      rows: group.sections.map((section) => pageRow(section, texts)),
    })),
    parts: [],
  };
}

/** The pages and the parts whose drawn text holds the word, the pages
 *  filed under their areas — under nothing on a host of one area. */
export function searchDocs(areas: readonly DocArea[], texts: DocTexts, find: WordFinder): DocListing {
  const oneArea = areas.length === 1;
  const holds = (row: DocRow): boolean =>
    find(row.title).length > 0 || (row.summary !== null && find(row.summary).length > 0);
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
