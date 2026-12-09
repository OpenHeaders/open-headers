/**
 * The Docs window's pages: what a host lists, and how an id finds its
 * place in that list.
 *
 * Each host (workbench, DevTools panel) writes its own areas — the main
 * parts of the app a reader knows by name — and the pages about each,
 * and hands them to the window. A page names its own parts — the
 * headings a link can land on — once, here; the window's index, the
 * page's "On this page" list and the ids a caller may ask for are all
 * read from that one list.
 */

import type { MessageKey } from '@openheaders/i18n';
import type React from 'react';

/** A heading inside a page that a link can land on. The page draws it
 *  with `<Anchor id>`. */
export interface DocPart {
  id: string;
  /** The heading as the page draws it. */
  titleKey: MessageKey;
  /** The part this one sits under, when it is a sub-heading: listed
   *  nowhere on its own, still a place a link lands on. */
  within?: string;
}

export interface DocSection {
  id: string;
  titleKey: MessageKey;
  /** One line for a reader who has never opened the page. */
  summaryKey: MessageKey;
  /** Drawn beside the page's title wherever the page is listed. */
  icon: React.ReactNode;
  Component: React.FC;
  parts?: readonly DocPart[];
}

/** Pages of an area that are read together, under a small label where
 *  the area holds more than one such run. */
export interface DocGroup {
  labelKey?: MessageKey;
  sections: readonly DocSection[];
}

/** A main part of the app, by the name the app itself gives it, and the
 *  pages about it. */
export interface DocArea {
  id: string;
  nameKey: MessageKey;
  /** One line on what the area is, for a reader choosing among areas. */
  summaryKey: MessageKey;
  /** The mark the app draws for the area — its tool's own badge where
   *  it has one. */
  mark: React.ReactNode;
  /** The area's pages are new to the window: home says so beside its name. */
  isNew?: boolean;
  groups: readonly DocGroup[];
}

/** Where an id lands: a page, and the part of it when the id names one. */
export interface DocTarget {
  area: DocArea;
  group: DocGroup;
  section: DocSection;
  part: DocPart | null;
}

export interface DocIndex {
  /** Every page, in reading order. */
  sections: readonly DocSection[];
  /** The page or part `docId` names; `null` when these areas hold neither. */
  find: (docId: string) => DocTarget | null;
}

export function buildDocIndex(areas: readonly DocArea[]): DocIndex {
  const targets = new Map<string, DocTarget>();
  for (const area of areas) {
    for (const group of area.groups) {
      for (const section of group.sections) {
        targets.set(section.id, { area, group, section, part: null });
        for (const part of section.parts ?? []) targets.set(part.id, { area, group, section, part });
      }
    }
  }
  return {
    sections: areas.flatMap((area) => area.groups.flatMap((group) => group.sections)),
    find: (docId) => targets.get(docId) ?? null,
  };
}

/** What a page is filed under, widest first: its area, then its group's
 *  label where the group has one. */
export function docFilingKeys(target: Pick<DocTarget, 'area' | 'group'>): readonly MessageKey[] {
  return target.group.labelKey === undefined ? [target.area.nameKey] : [target.area.nameKey, target.group.labelKey];
}

type SectionOf<A extends readonly DocArea[]> = A[number]['groups'][number]['sections'][number];
type PartIdOf<S> = S extends { readonly parts: readonly { readonly id: infer Id }[] } ? Id : never;

/** Every id a list of areas answers to — its pages' and their parts' —
 *  for a list written `as const`. */
export type DocIdOf<A extends readonly DocArea[]> = SectionOf<A>['id'] | PartIdOf<SectionOf<A>>;
