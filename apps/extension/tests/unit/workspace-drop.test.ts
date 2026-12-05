/**
 * What a drop on the Workspace Manager's list means.
 *
 * Pins:
 *   - on a flat list the moved workspace lands between the rows around
 *     the one it was dropped on, from either side;
 *   - on a list drawn place by place it keeps to its own place: its
 *     neighbours are the nearest rows of its own group, whichever place
 *     the row it was dropped on belongs to;
 *   - a drop that leaves its group's order as it was moves nothing, and
 *     neither does a drop on itself or on a row that is not drawn.
 */

import { dropOnTheList } from '@openheaders/ui/workbench/components/workspace/workspace-drop';
import { describe, expect, it } from 'vitest';

const FLAT = [['a', 'b', 'c', 'd']];
const BY_PLACE = [
  ['own-1', 'own-2', 'own-3'],
  ['team-1', 'team-2'],
];

describe('on a flat list', () => {
  it('a row dragged down lands after the row it was dropped on', () => {
    expect(dropOnTheList(FLAT, 'a', 'c')).toEqual({ id: 'a', afterId: 'c', beforeId: 'd' });
  });

  it('a row dragged up lands before the row it was dropped on', () => {
    expect(dropOnTheList(FLAT, 'd', 'b')).toEqual({ id: 'd', afterId: 'a', beforeId: 'b' });
  });

  it('a row dragged to the top lands first', () => {
    expect(dropOnTheList(FLAT, 'c', 'a')).toEqual({ id: 'c', afterId: null, beforeId: 'a' });
  });

  it('a row dragged to the bottom lands last', () => {
    expect(dropOnTheList(FLAT, 'b', 'd')).toEqual({ id: 'b', afterId: 'd', beforeId: null });
  });
});

describe('on a list drawn place by place', () => {
  it('a row moved inside its own place lands between its own neighbours', () => {
    expect(dropOnTheList(BY_PLACE, 'own-3', 'own-1')).toEqual({ id: 'own-3', afterId: null, beforeId: 'own-1' });
  });

  it("a row dropped on another place's row moves among its own place alone", () => {
    expect(dropOnTheList(BY_PLACE, 'own-1', 'team-2')).toEqual({ id: 'own-1', afterId: 'own-3', beforeId: null });
    expect(dropOnTheList(BY_PLACE, 'team-2', 'own-2')).toEqual({ id: 'team-2', afterId: null, beforeId: 'team-1' });
  });

  it("a drop on another place's row that leaves its own place's order as it was moves nothing", () => {
    expect(dropOnTheList(BY_PLACE, 'own-3', 'team-1')).toBeNull();
    expect(dropOnTheList(BY_PLACE, 'team-1', 'own-2')).toBeNull();
  });
});

describe('a drop that names nothing to move', () => {
  it('on itself', () => {
    expect(dropOnTheList(FLAT, 'b', 'b')).toBeNull();
  });

  it('of a row that is not drawn, or on one that is not', () => {
    expect(dropOnTheList(FLAT, 'missing', 'b')).toBeNull();
    expect(dropOnTheList(FLAT, 'b', 'missing')).toBeNull();
  });

  it('of the only row of its place', () => {
    expect(dropOnTheList([['own-1'], ['team-1', 'team-2']], 'own-1', 'team-2')).toBeNull();
  });
});
