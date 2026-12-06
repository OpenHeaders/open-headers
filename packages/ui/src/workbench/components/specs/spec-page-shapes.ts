/**
 * A spec read as a page — its shapes, whatever format the text is of.
 *
 * The page is the document's head, then its sections in the document's
 * own order of meaning; a section lists its parts as rows, or as groups
 * of rows where it holds parts of several kinds. A row says what its
 * part is before it is opened: its name, where it is reached, and the
 * parts it names. An open row's body is the part's card. Like a card,
 * the page holds no sentence of its own.
 */

import type { AsyncApiOperationAction } from '@openheaders/core/asyncapi';
import type { SpecCard, SpecCardBody, SpecCardLink, SpecCardTypePart } from './spec-card-shapes';

export interface SpecPageRow {
  /** The outline key of the part the row is of. */
  outlineKey: string;
  name: string;
  /** An operation's direction. */
  action?: AsyncApiOperationAction;
  /** Where the part is reached, as the document wrote it: an address, a host. */
  place?: string;
  chip?: string;
  /** The reusable part this one stands for, where the document wrote a reference. */
  ref?: SpecCardTypePart;
  /** One line, as the document wrote it. */
  summary?: string;
  /** The parts this one names, said before the row is opened. */
  relations: SpecCardLink[];
}

export interface SpecPageGroup {
  /** The outline key of the group — worded as the sidebar words it. */
  outlineKey: string;
  /** The group's keyword, where it has no wording. */
  text: string;
  rows: SpecPageRow[];
}

export interface SpecPageSection {
  /** The outline key of the section's group — worded as the sidebar words it. */
  outlineKey: string;
  text: string;
  /** How many parts the section holds, its groups' among them. */
  count: number;
  rows: SpecPageRow[];
  groups: SpecPageGroup[];
}

export interface SpecPage {
  /** What the document says of itself; its lists are the sections. */
  head: SpecCard;
  /** The sections that hold a part, none for one the text lacks. */
  sections: SpecPageSection[];
}

/** A page before the door finishes its head as a card. */
export type SpecPageBody = Omit<SpecPage, 'head'> & { head: SpecCardBody };
