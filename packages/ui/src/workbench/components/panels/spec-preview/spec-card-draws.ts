/**
 * What a host of a spec's card draws in the card's place: a card is
 * read only, and a host that changes the text says how each thing the
 * text takes anew is drawn, by where it is written. The card's view
 * (`SpecCardView`) says where each stands.
 */

import type React from 'react';
import type { SpecCardWaysOf } from '../../specs/spec-card';
import type { SpecPartField } from '../../specs/spec-insertion';

/** Puts the caret of the spec's tab on the part with this outline key. */
export type Reveal = (outlineKey: string) => void;

/**
 * How a host draws a plain value the text takes anew: the value by
 * where it is written, what it says, and — for a value that names a
 * part the text holds — the name as the link that leads there.
 */
export type DrawValue = (at: readonly string[], text: string, lead?: React.ReactNode) => React.ReactNode;

/**
 * How a host draws a list the text takes an item into and out of — of
 * names, or of plain values: the list by where it is written, whether
 * its values are written in the letters of code — the content types a
 * heading names — and the word for what it lists, as the label or the
 * heading it stands under reads: a list of names that holds none says
 * by it what a press adds. Nothing where the host draws none there, and
 * what the card reads of it stands.
 */
export type DrawList = (at: readonly string[], code?: boolean, word?: string) => React.ReactNode;

/**
 * How a host draws a description the text takes anew — a part's, or a
 * field's own: the description by where it is written, what it says,
 * and its markdown as the card draws it.
 */
export type DrawText = (at: readonly string[], text: string, drawn: React.ReactNode) => React.ReactNode;

/**
 * How a host draws a mark a field has or lacks, where the text takes it
 * anew — a property its schema requires: the list that says the mark by
 * where it is written, the field's name, whether the field has the
 * mark, and the mark's word as the card words it.
 */
export type DrawMark = (at: readonly string[], name: string, marked: boolean, word: string) => React.ReactNode;

/**
 * How a host draws a mark said by a word of its own, where the text
 * takes the word and takes it out — that a call must carry a parameter,
 * that a field or a part is no longer to be used: the word by where it
 * is written, whether it is said, and the mark's word as the card words
 * it. `plain` for a mark the card says in no colour of its own — it
 * strikes the name of what is no longer to be used: its word then reads
 * in none either.
 */
export type DrawFlag = (at: readonly string[], said: boolean, word: string, plain?: true) => React.ReactNode;

/**
 * How a host draws what a field or an entry can say and does not yet:
 * the field by where it is written, and where the card stands it — in
 * the fold of a field listed by its name, or at the end of the one line
 * a part's own fact and an entry have. Nothing where it lacks nothing
 * the text takes there.
 */
export type DrawMore = (at: readonly string[], where: 'fold' | 'line') => React.ReactNode;

/**
 * How a host draws what a part can say and does not yet, in the place
 * it would stand: what the text would write for it, the word for it as
 * the card words its label or its heading, and where it stands — where
 * a field's value would, or in a section that holds nothing yet. A
 * field that is one plain value has it typed there; one that is not has
 * there what writes its first, as a section has. Nothing where the host
 * writes none: the card then draws none of the field, and none of the
 * section.
 */
export type DrawLack = (field: SpecPartField, word: string, where: 'value' | 'section') => React.ReactNode;

/**
 * How a host draws the name a part goes by, where the text takes
 * another with every reference to the part: the part by its outline
 * key, and the name. Nothing where the host names none there, and the
 * name reads as text.
 */
export type DrawRename = (outlineKey: string, name: string) => React.ReactNode;

/** What a host draws of a part's ways to sign in, where the text takes them anew. */
export interface DrawWays {
  /**
   * Beside the heading, what says anew whose the ways are: the part's
   * own list by where it is written, and whose the ways are now.
   */
  whose: (at: readonly string[], whose: SpecCardWaysOf) => React.ReactNode;
  /**
   * A chip of a way a scheme is taken out of: the way by where it is
   * written, the scheme the chip is of by its name — none for the chip
   * of a way that needs no scheme — and what the chip reads as.
   */
  chip: (at: readonly string[], scheme: string | null, reads: React.ReactNode) => React.ReactNode;
  /**
   * What gives a way a scheme more, after its last, or a list a way
   * more, under its last — its first, where it holds none yet: the way,
   * or the list, by where it is written. Nothing where the host gives
   * none there.
   */
  more: (at: readonly string[]) => React.ReactNode;
  /**
   * The scopes asked of a scheme, where the text takes one more and one
   * out: the scheme's list by where it is written. Nothing where the
   * host draws none there, and the scopes read as the card reads them.
   */
  scopes: (at: readonly string[]) => React.ReactNode;
}

/**
 * How a host draws a heading that is the name of an entry the text
 * takes another name for — the content type a body is written under:
 * the entry by where it is written, the name it goes by, and — for an
 * entry shown in the place of the entries beside it — what shows the
 * entry of a name once the text holds it, so the one named anew stays
 * the one shown wherever its new name stands among the others. Nothing
 * where the host names none there, and the heading reads as its words.
 */
export type DrawName = (at: readonly string[], name: string, show?: (name: string) => void) => React.ReactNode;

/**
 * What a host draws for the entries of a map the text takes one more
 * under and one out of — an operation's responses.
 */
export interface DrawEntries {
  /**
   * At the end of the strip of the entries' names — under them, where
   * they stand down the side — what writes one more: the map by where
   * it is written, which the text may not do yet, and what shows the
   * entry of a name once the text holds it. Nothing where the host
   * writes none there.
   */
  more: (at: readonly string[], show: (name: string) => void) => React.ReactNode;
  /**
   * What takes an entry out: the entry by where it is written, and
   * where the press stands — at the end of the line the entry says its
   * key on, or in the corner of the box its value is read in.
   */
  out: (at: readonly string[], where: 'line' | 'corner') => React.ReactNode;
  /**
   * At the foot of the entries a section lists one under another — a
   * body's content types, a response's headers — what writes another:
   * the map by where it is written, which the text may not do yet.
   * Nothing where the host writes none there.
   */
  another: (at: readonly string[]) => React.ReactNode;
  /**
   * At the foot of the items of a list a section lists one under
   * another — a part's parameters — what gives the list one more: the
   * list by where it is written, which the text may not do yet, and
   * which of its items the section lists, where it holds others too.
   * Nothing where the host gives none there.
   */
  item: (at: readonly string[], carried: string | undefined) => React.ReactNode;
}

/**
 * How a host draws a value of data the text takes anew whole — an
 * example's: the value by where it is written, what it reads as, what
 * stands in its box's corner beside the box's own marks, and what the
 * box reads — the JSON the value is, or the text a call carries it as.
 */
export type DrawData = (
  at: readonly string[],
  text: string,
  corner: React.ReactNode,
  syntax: 'json' | 'text',
) => React.ReactNode;

/**
 * What a host draws at the foot of a schema its part writes in place,
 * where the text takes a reference to a reusable schema there: the
 * schema by where it is written. Nothing where the host writes none
 * there.
 */
export type DrawShared = (at: readonly string[]) => React.ReactNode;

/** Every draw a host may give a card; one it gives none of reads as the card reads it. */
export interface SpecCardDraws {
  drawValue?: DrawValue;
  drawList?: DrawList;
  drawText?: DrawText;
  drawMark?: DrawMark;
  drawFlag?: DrawFlag;
  drawMore?: DrawMore;
  drawLack?: DrawLack;
  drawRename?: DrawRename;
  drawWays?: DrawWays;
  drawName?: DrawName;
  drawEntries?: DrawEntries;
  drawData?: DrawData;
  drawShared?: DrawShared;
}
