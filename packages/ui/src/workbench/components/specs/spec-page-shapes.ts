/**
 * A spec read as a page — its shapes, whatever format the text is of.
 *
 * The page is the document's head, then its sections in the document's
 * own order of meaning; a section lists its parts as rows, or as groups
 * of rows where it holds parts of several kinds, or parts that each
 * hold parts of their own — a path its operations. A row says what its
 * part is before it is opened: its name, where it is reached, and the
 * parts it names. An open row's body is the part's card. A head says
 * what an Add there writes. A section and a group of reusable parts
 * stand though the text holds no part of their kind, where it takes a
 * first: each says so (`none`), and its Add writes that first. Like a
 * card, the page holds no sentence of its own.
 */

import type { AsyncApiOperationAction } from '@openheaders/core/asyncapi';
import type { SpecCard, SpecCardBody, SpecCardLink, SpecCardTypePart } from './spec-card-shapes';
import type { SpecInsertTarget } from './spec-outline-insert';

export interface SpecPageRow {
  /** The outline key of the part the row is of. */
  outlineKey: string;
  name: string;
  /**
   * The name is the key the part is written under, which a page can
   * write anew with every reference to the part: its row's Rename, and
   * the field an Add leaves. Absent where the row's name is a value its
   * part says — a server's URL, an operation's summary — and where what
   * names the part does so by its name, which no rename would follow.
   */
  renames?: true;
  /** An operation's method. */
  method?: string;
  /** An operation's direction, where it has one in place of a method. */
  action?: AsyncApiOperationAction;
  /**
   * The word the text writes an operation's direction as, where that is
   * a word of its own and not the page's: its mark reads it as written.
   */
  said?: string;
  /** The operation says what answers it: a request and its reply. */
  reply?: true;
  /** A server's protocol, as the document wrote it: its row says it after its name. */
  protocol?: string;
  /**
   * Open, the row's parts start folded, each saying how many it holds:
   * the part says more than a row's body has the room to start open.
   */
  folds?: true;
  /**
   * Open, the row's body leads with the name its part goes by, where
   * that is one a page writes anew, and stands every plain value the
   * part can say in place, the ones it does not say yet as prompts: the
   * row's line has no Rename, and what its foot lists is what is left.
   */
  inPlace?: true;
  /**
   * The keyword the part says its name under, where the name is a value
   * of its own and no key: the id of an operation its channel writes.
   * Its body's first field reads under that keyword's word.
   */
  named?: string;
  /** The document says the part is no longer to be used. */
  deprecated?: true;
  /** Where the part is reached, as the document wrote it: an address, a host. */
  place?: string;
  /**
   * The path an operation is written under: an address, which its row
   * reads as one. A row whose name is another — an operation's summary
   * — leads with it where the heading it stands under does not say it;
   * an operation that says no summary is named by it.
   */
  under?: string;
  chip?: string;
  /**
   * The rows of its section the row stands under, from the top one
   * down, each by its name, where it stands under one: a tag under its
   * parents. Its line leads with them.
   */
  way?: string[];
  /** The reusable part this one stands for, where the document wrote a reference. */
  ref?: SpecCardTypePart;
  /** One line, as the document wrote it. */
  summary?: string;
  /** How many parts say the part by its name, where that is how it is used: a tag. Its line ends with the count. */
  uses?: number;
  /** The parts this one names, said before the row is opened. */
  relations: SpecCardLink[];
}

export interface SpecPageGroup {
  /** The outline key of the group — worded as the sidebar words it — or of the part whose parts the rows are. */
  outlineKey: string;
  /** The group's keyword, where it has no wording; a part's name. */
  text: string;
  rows: SpecPageRow[];
  /**
   * The group is a part itself, written under its name as a key: its
   * head leads to it, names it anew and takes it out, as an open row
   * does its part.
   */
  renames?: true;
  /** What an Add at the group's head writes. */
  insert?: SpecInsertTarget;
  /** The group's name is an address — a path — which its head reads as one. */
  address?: true;
  /**
   * The text holds no part of the group's kind and takes a first, which
   * the Add at its head writes: the group says so where its rows would
   * stand. A group that is a part itself holds no row and says nothing.
   */
  none?: true;
  /** What the group's head reads where that is not its name: a tag's summary. */
  heading?: string;
  /**
   * The groups of its list the group stands under, from the top one
   * down, each as its own head reads, where it stands under one: a tag
   * under its parents. Its head leads with them.
   */
  way?: string[];
}

/**
 * A section's rows listed by the tags they name: a group for each tag
 * operations are listed under that one of them names, a row under every
 * such tag it names, then the rows that name none. A tag's group
 * follows its parent's, which is listed for it even with no row of its
 * own, and says the way down to it. A group is no part: it goes by a
 * key of its own, and its name is the tag's.
 */
export interface SpecPageTagged {
  groups: SpecPageGroup[];
  untagged: SpecPageRow[];
}

export interface SpecPageSection {
  /** The outline key of the section's group — worded as the sidebar words it. */
  outlineKey: string;
  text: string;
  /**
   * How many of what the section is named for it holds: its rows and
   * its groups' rows, or its groups where each is itself such a part —
   * a section of paths counts its paths.
   */
  count: number;
  rows: SpecPageRow[];
  groups: SpecPageGroup[];
  /** What an Add at the section's head writes; none for a section of groups. */
  insert?: SpecInsertTarget;
  /**
   * The text holds no part of the section's kind and takes a first,
   * which the Add at its head writes: the section says so where its
   * rows would stand.
   */
  none?: true;
  /** The rows of its groups by the tags they name, where one of them names a tag: a page lists them either way. */
  tagged?: SpecPageTagged;
}

export interface SpecPage {
  /** What the document says of itself; its lists are the sections. */
  head: SpecCard;
  /**
   * The servers, where the page's head holds them beside what the
   * document says of itself: one shown at a time, each read and written
   * there as an open row's part is. They are then no section. A text
   * that lists none and takes a first has them all the same (`none`).
   */
  servers?: SpecPageSection;
  /**
   * The sections, in the order they stand: each that holds a part, and
   * each the text holds none of and takes a first for (`none`). The
   * reusable parts are one section, a group a kind: the kinds the text
   * holds, then those it holds none of and takes a first for.
   */
  sections: SpecPageSection[];
}

/** A page before the door finishes its head as a card. */
export type SpecPageBody = Omit<SpecPage, 'head'> & { head: SpecCardBody };
