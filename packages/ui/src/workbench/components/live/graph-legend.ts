/**
 * What the legend of the workflow graph says (the workflow runs plan,
 * Decisions log, S88): three subjects — a step, a connection, the view —
 * and under each the gestures that act on it, a gesture and then what it
 * does there. Pure.
 *
 * A row is there only where its gesture is, and a subject only where it
 * has a row: a graph that takes no edit has no connection to draw or
 * delete, one whose nodes stay put has no move, one of a single step has
 * no map to pan by.
 */

import type { MessageKey } from '@openheaders/i18n';

/** What the legend depends on: whether the graph takes an edit, a move, and has its map. */
export interface LegendFacts {
  editable: boolean;
  movable: boolean;
  withMap: boolean;
}

export type LegendSubject = 'step' | 'connection' | 'view';
/** What the hand does. `delete` is a key, drawn as its own cap. */
export type LegendGesture = 'click' | 'rightClick' | 'drag' | 'scroll' | 'pinch' | 'delete';
export type LegendEffect = 'opens' | 'showsActions' | 'moves' | 'connects' | 'deletes' | 'pans' | 'zooms';

export interface LegendRow {
  effect: LegendEffect;
  /** One gesture, or several that do the same. */
  gestures: readonly LegendGesture[];
  /** What the gesture does there, in words. */
  word: MessageKey;
}

export interface LegendCard {
  subject: LegendSubject;
  title: MessageKey;
  rows: readonly LegendRow[];
}

/** The Delete key's own mark: a key is drawn raw, a gesture is said in a word. */
export const DELETE_KEY_CAP = '⌫';

export const LEGEND_GESTURE_WORD: Record<Exclude<LegendGesture, 'delete'>, MessageKey> = {
  click: 'workbench.editors.live.graph.legendClick',
  rightClick: 'workbench.editors.live.graph.legendRightClick',
  drag: 'workbench.editors.live.graph.legendDrag',
  scroll: 'workbench.editors.live.graph.legendScroll',
  pinch: 'workbench.editors.live.graph.legendPinch',
};

/** The legend's cards for a graph, in the order they are read. */
export function legendCardsOf({ editable, movable, withMap }: LegendFacts): LegendCard[] {
  const step: LegendRow[] = [
    { effect: 'opens', gestures: ['click'], word: 'workbench.editors.live.graph.legendOpens' },
    ...(editable
      ? [
          {
            effect: 'showsActions',
            gestures: ['rightClick'],
            word: 'workbench.editors.live.graph.legendShowsActions',
          } satisfies LegendRow,
        ]
      : []),
    ...(movable
      ? [{ effect: 'moves', gestures: ['drag'], word: 'workbench.editors.live.graph.legendMoves' } satisfies LegendRow]
      : []),
  ];
  const connection: LegendRow[] = editable
    ? [
        { effect: 'connects', gestures: ['drag'], word: 'workbench.editors.live.graph.legendConnects' },
        { effect: 'deletes', gestures: ['delete'], word: 'workbench.editors.live.graph.legendDeletes' },
      ]
    : [];
  const view: LegendRow[] = [
    {
      effect: 'pans',
      gestures: ['drag'],
      word: withMap ? 'workbench.editors.live.graph.legendPansMap' : 'workbench.editors.live.graph.legendPans',
    },
    { effect: 'zooms', gestures: ['scroll', 'pinch'], word: 'workbench.editors.live.graph.legendZooms' },
  ];
  const cards: LegendCard[] = [
    { subject: 'step', title: 'workbench.editors.live.graph.legendCardStep', rows: step },
    { subject: 'connection', title: 'workbench.editors.live.graph.legendCardConnection', rows: connection },
    { subject: 'view', title: 'workbench.editors.live.graph.legendCardView', rows: view },
  ];
  return cards.filter((card) => card.rows.length > 0);
}
