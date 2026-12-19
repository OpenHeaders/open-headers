/**
 * The small things a frame's lists read: where a row stands by its id,
 * the one ask for a row to be brought into view, and the rows with an
 * open menu.
 */

import { createOpenMenuRows, useRowMenus } from '@openheaders/ui/workbench/components/sidebar/frame/open-menu-rows';
import { createRowReveal } from '@openheaders/ui/workbench/components/sidebar/frame/use-row-reveal';
import {
  placeOfRow,
  rowOfId,
  rowPlaces,
  useRowsById,
} from '@openheaders/ui/workbench/components/sidebar/rows/row-index';
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

describe('row-index', () => {
  const rows = [
    { id: 'col', label: 'Suite' },
    { id: 'rule-a', label: 'A' },
    { id: 'rule-b', label: 'B' },
  ];

  it('finds a row’s place and the row by its id, and none for an id the list does not hold', () => {
    expect(placeOfRow(rows, 'rule-b')).toBe(2);
    expect(rowOfId(rows, 'rule-a')).toBe(rows[1]);
    expect(placeOfRow(rows, 'gone')).toBe(-1);
    expect(placeOfRow(rows, null)).toBe(-1);
    expect(rowOfId(rows, undefined)).toBeUndefined();
  });

  it('makes a list’s index once, and walks no list for a second ask', () => {
    const many = Array.from({ length: 1_000 }, (_, at) => ({ id: `r${at}` }));
    const first = rowPlaces(many);
    const walked = vi.spyOn(many, 'forEach');
    const found = vi.spyOn(many, 'findIndex');

    expect(rowPlaces(many)).toBe(first);
    expect(placeOfRow(many, 'r999')).toBe(999);
    expect(walked).not.toHaveBeenCalled();
    expect(found).not.toHaveBeenCalled();
  });

  it('hands the rows by id for the list as it stands at the ask, made again only for another list', () => {
    const next = [...rows, { id: 'rule-c', label: 'C' }];
    const { result, rerender } = renderHook(({ listed }) => useRowsById(listed), { initialProps: { listed: rows } });
    const ask = result.current;
    const byId = ask();
    expect(byId.get('rule-a')).toBe(rows[1]);
    expect(ask()).toBe(byId);

    rerender({ listed: next });
    expect(result.current).toBe(ask);
    expect(ask().get('rule-c')).toBe(next[3]);
  });
});

describe('the reveal’s one ask', () => {
  it('holds the newest ask, and tells its readers of each', () => {
    const reveal = createRowReveal();
    const told = vi.fn();
    reveal.subscribe(told);

    reveal.ask('rule-a');
    reveal.ask('rule-b');

    expect(reveal.read()).toEqual({ id: 'rule-b' });
    expect(told).toHaveBeenCalledTimes(2);
  });

  it('lets an ask go once it is served, and leaves a newer one standing', () => {
    const reveal = createRowReveal();
    reveal.ask('rule-a');
    const first = reveal.read();
    if (first === null) throw new Error('no ask');
    reveal.ask('rule-b');

    reveal.served(first);
    expect(reveal.read()).toEqual({ id: 'rule-b' });

    const second = reveal.read();
    if (second === null) throw new Error('no ask');
    reveal.served(second);
    expect(reveal.read()).toBeNull();
  });

  it('lets an unserved ask go when it is dropped, and tells nobody of a drop with none held', () => {
    const reveal = createRowReveal();
    const told = vi.fn();
    reveal.subscribe(told);

    reveal.drop();
    expect(told).not.toHaveBeenCalled();

    reveal.ask('rule-a');
    reveal.drop();
    expect(reveal.read()).toBeNull();
    expect(told).toHaveBeenCalledTimes(2);
  });

  it('tells a reader no more once it has left', () => {
    const reveal = createRowReveal();
    const told = vi.fn();
    const leave = reveal.subscribe(told);
    leave();
    reveal.ask('rule-a');
    expect(told).not.toHaveBeenCalled();
  });
});

describe('the rows with an open menu', () => {
  it('holds a row while a menu of it is open, as another set at each change and the same one otherwise', () => {
    const menus = createOpenMenuRows();
    const told = vi.fn();
    menus.subscribe(told);
    const none = menus.read();

    menus.tell('rule-a', true);
    const open = menus.read();
    expect([...open]).toEqual(['rule-a']);
    expect(open).not.toBe(none);

    menus.tell('rule-a', true);
    expect(menus.read()).toBe(open);
    expect(told).toHaveBeenCalledTimes(1);

    menus.tell('rule-a', false);
    expect([...menus.read()]).toEqual([]);
    expect(told).toHaveBeenCalledTimes(2);
  });

  it('counts a row’s menus: the row is told open at its first, and closed at its last', () => {
    const tell = vi.fn();
    const { result } = renderHook(() => useRowMenus('col-a', tell));

    result.current('add', true);
    result.current('actions', true);
    result.current('add', false);
    expect(tell.mock.calls).toEqual([['col-a', true]]);

    result.current('actions', false);
    expect(tell.mock.calls).toEqual([
      ['col-a', true],
      ['col-a', false],
    ]);
  });

  it('writes nothing when a row mounts or leaves with no menu open, and closes what a leaving row had open', () => {
    const tell = vi.fn();
    const quiet = renderHook(() => useRowMenus('rule-a', tell));
    quiet.unmount();
    expect(tell).not.toHaveBeenCalled();

    const open = renderHook(() => useRowMenus('rule-b', tell));
    open.result.current('actions', true);
    open.unmount();
    expect(tell.mock.calls).toEqual([
      ['rule-b', true],
      ['rule-b', false],
    ]);
  });
});
