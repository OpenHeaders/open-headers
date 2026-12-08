/**
 * What the legend of the workflow graph says — three subjects, a step, a
 * connection, the view, each with the gestures that act on it.
 *
 * A row is there only where its gesture is, and a subject only where it
 * has a row.
 */

import { type LegendCard, legendCardsOf } from '@openheaders/ui/workbench/components/live/graph-legend';
import { describe, expect, it } from 'vitest';

/** A card as its subject and its rows, each a row's effect after the gestures that do it. */
const read = (cards: LegendCard[]): Record<string, string[]> =>
  Object.fromEntries(
    cards.map((card) => [card.subject, card.rows.map((row) => `${row.gestures.join('|')} ${row.effect}`)]),
  );

describe('the graph’s legend', () => {
  it('a graph that takes every gesture has three cards, read step, connection, view', () => {
    const cards = legendCardsOf({ editable: true, movable: true, withMap: true });

    expect(cards.map((card) => card.subject)).toEqual(['step', 'connection', 'view']);
    expect(read(cards)).toEqual({
      step: ['click opens', 'rightClick showsActions', 'drag moves'],
      connection: ['drag connects', 'delete deletes'],
      view: ['drag pans', 'scroll|pinch zooms'],
    });
  });

  it('a graph that takes no edit has no connection card, and no actions on a step', () => {
    expect(read(legendCardsOf({ editable: false, movable: true, withMap: true }))).toEqual({
      step: ['click opens', 'drag moves'],
      view: ['drag pans', 'scroll|pinch zooms'],
    });
  });

  it('a graph whose steps stay put has no move', () => {
    expect(read(legendCardsOf({ editable: false, movable: false, withMap: false })).step).toEqual(['click opens']);
  });

  it('the pan names the map only where there is one', () => {
    const panWord = (withMap: boolean) =>
      legendCardsOf({ editable: true, movable: true, withMap })
        .find((card) => card.subject === 'view')
        ?.rows.find((row) => row.effect === 'pans')?.word;

    expect(panWord(true)).toBe('workbench.editors.live.graph.legendPansMap');
    expect(panWord(false)).toBe('workbench.editors.live.graph.legendPans');
  });
});
