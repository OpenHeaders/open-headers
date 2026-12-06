/**
 * The Docs window's pages: what a host lists, and how an id finds its
 * place in that list.
 *
 * Each host (workbench, DevTools panel) writes its own groups of pages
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
  icon: React.ReactNode;
  Component: React.FC;
  parts?: readonly DocPart[];
}

export interface DocGroup {
  id: string;
  labelKey: MessageKey;
  sections: readonly DocSection[];
}

/** Where an id lands: a page, and the part of it when the id names one. */
export interface DocTarget {
  group: DocGroup;
  section: DocSection;
  part: DocPart | null;
}

export interface DocIndex {
  /** Every page, in reading order. */
  sections: readonly DocSection[];
  /** The page or part `docId` names; `null` when these groups hold neither. */
  find: (docId: string) => DocTarget | null;
}

export function buildDocIndex(groups: readonly DocGroup[]): DocIndex {
  const targets = new Map<string, DocTarget>();
  for (const group of groups) {
    for (const section of group.sections) {
      targets.set(section.id, { group, section, part: null });
      for (const part of section.parts ?? []) targets.set(part.id, { group, section, part });
    }
  }
  return {
    sections: groups.flatMap((group) => group.sections),
    find: (docId) => targets.get(docId) ?? null,
  };
}

type SectionOf<G extends readonly DocGroup[]> = G[number]['sections'][number];
type PartIdOf<S> = S extends { readonly parts: readonly { readonly id: infer Id }[] } ? Id : never;

/** Every id a list of groups answers to — its pages' and their parts' —
 *  for a list written `as const`. */
export type DocIdOf<G extends readonly DocGroup[]> = SectionOf<G>['id'] | PartIdOf<SectionOf<G>>;
