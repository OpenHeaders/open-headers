/**
 * One store a running mock: a list a list route, started from its seed
 * rows; a row found by its id as text; a new row given the next number,
 * written as the seed rows write theirs; a write past the cap refused.
 */

import { describe, expect, it } from 'vitest';
import { createMockListStore } from '../../src/mock/list-store';
import { makeListRoute } from './_mock-fixtures';

const NOTES = 'list0001';

function storeOf(seedRows: string, capBytes = 1024) {
  const store = createMockListStore(capBytes);
  store.seed([makeListRoute({ seedRows })]);
  return store;
}

describe('the seed', () => {
  it('starts a list from its seed rows', () => {
    const store = storeOf('[{"id":"1","title":"Buy milk"},{"id":"2","title":"Call John Doe"}]');
    expect(store.rows(NOTES)).toEqual([
      { id: '1', title: 'Buy milk' },
      { id: '2', title: 'Call John Doe' },
    ]);
  });

  it('starts empty from seed text that is no JSON list', () => {
    expect(storeOf('').rows(NOTES)).toEqual([]);
    expect(storeOf('{"id":"1"}').rows(NOTES)).toEqual([]);
    expect(storeOf('[{"id":').rows(NOTES)).toEqual([]);
  });

  it('keeps a seed row that is no object, and finds no row by it', () => {
    const store = storeOf('["milk",{"id":"1"}]');
    expect(store.rows(NOTES)).toEqual(['milk', { id: '1' }]);
    expect(store.row(NOTES, 'milk')).toBeNull();
  });
});

describe('a row by its id', () => {
  it('finds a row whether it writes its id as text or as a number', () => {
    const store = storeOf('[{"id":"1","title":"Buy milk"},{"id":2,"title":"Call John Doe"}]');
    expect(store.row(NOTES, '1')).toEqual({ id: '1', title: 'Buy milk' });
    expect(store.row(NOTES, '2')).toEqual({ id: 2, title: 'Call John Doe' });
    expect(store.row(NOTES, '3')).toBeNull();
    expect(store.row('list9999', '1')).toBeNull();
  });
});

describe('a new row', () => {
  it('is given the next number, written as text where the seed rows write text', () => {
    const store = storeOf('[{"id":"1","title":"Buy milk"}]');
    expect(store.add(NOTES, { title: 'Call John Doe' })).toEqual({
      ok: true,
      row: { id: '2', title: 'Call John Doe' },
    });
    expect(store.rows(NOTES)).toHaveLength(2);
  });

  it('is given a number where the seed rows write numbers, and where they say nothing', () => {
    expect(storeOf('[{"id":7}]').add(NOTES, { title: 'x' })).toEqual({ ok: true, row: { id: 8, title: 'x' } });
    expect(storeOf('[]').add(NOTES, { title: 'x' })).toEqual({ ok: true, row: { id: 1, title: 'x' } });
    expect(storeOf('[{"id":"note-a"}]').add(NOTES, { title: 'x' })).toEqual({ ok: true, row: { id: 1, title: 'x' } });
  });

  it('counts past the highest id, not the count of rows', () => {
    expect(storeOf('[{"id":"3"},{"id":"10"},{"id":"note-a"}]').add(NOTES, {})).toEqual({ ok: true, row: { id: '11' } });
  });

  it('never gives a removed row its number again', () => {
    const store = storeOf('[{"id":"1"}]');
    store.add(NOTES, {});
    expect(store.remove(NOTES, '2')).toBe(true);
    expect(store.add(NOTES, {})).toEqual({ ok: true, row: { id: '3' } });
  });

  it('keeps the id a caller sends, and counts on from it', () => {
    const store = storeOf('[{"id":"1"}]');
    expect(store.add(NOTES, { id: '40', title: 'x' })).toEqual({ ok: true, row: { id: '40', title: 'x' } });
    expect(store.add(NOTES, { id: 'note-a' })).toEqual({ ok: true, row: { id: 'note-a' } });
    expect(store.add(NOTES, {})).toEqual({ ok: true, row: { id: '41' } });
  });

  it('is refused on an id a row already holds, text or number', () => {
    const store = storeOf('[{"id":"1"}]');
    expect(store.add(NOTES, { id: 1 })).toEqual({ ok: false, reason: 'id-taken' });
    expect(store.rows(NOTES)).toEqual([{ id: '1' }]);
  });

  it('is given a number where the id sent is neither text nor a number', () => {
    expect(storeOf('[{"id":"1"}]').add(NOTES, { id: null, title: 'x' })).toEqual({
      ok: true,
      row: { id: '2', title: 'x' },
    });
  });
});

describe('a changed row', () => {
  it('is replaced whole and keeps its id', () => {
    const store = storeOf('[{"id":"1","title":"Buy milk","done":false}]');
    expect(store.replace(NOTES, '1', { id: '9', title: 'Buy oat milk' })).toEqual({
      ok: true,
      row: { id: '1', title: 'Buy oat milk' },
    });
    expect(store.rows(NOTES)).toEqual([{ id: '1', title: 'Buy oat milk' }]);
  });

  it('is merged key by key and keeps its id', () => {
    const store = storeOf('[{"id":"1","title":"Buy milk","done":false}]');
    expect(store.merge(NOTES, '1', { id: '9', done: true })).toEqual({
      ok: true,
      row: { id: '1', title: 'Buy milk', done: true },
    });
  });

  it('is refused where no row holds the id', () => {
    const store = storeOf('[{"id":"1"}]');
    expect(store.replace(NOTES, '2', {})).toEqual({ ok: false, reason: 'no-row' });
    expect(store.merge(NOTES, '2', {})).toEqual({ ok: false, reason: 'no-row' });
    expect(store.remove(NOTES, '2')).toBe(false);
  });
});

describe('the cap', () => {
  it('refuses a write that would take the store past it, and changes nothing', () => {
    const store = storeOf('[{"id":"1","title":"Buy milk"}]', 64);
    const long = 'x'.repeat(64);
    expect(store.add(NOTES, { title: long })).toEqual({ ok: false, reason: 'store-full' });
    expect(store.replace(NOTES, '1', { title: long })).toEqual({ ok: false, reason: 'store-full' });
    expect(store.merge(NOTES, '1', { note: long })).toEqual({ ok: false, reason: 'store-full' });
    expect(store.rows(NOTES)).toEqual([{ id: '1', title: 'Buy milk' }]);
    expect(store.add(NOTES, { title: 'ok' })).toEqual({ ok: true, row: { id: '2', title: 'ok' } });
  });

  it('counts every list of the mock', () => {
    const store = createMockListStore(40);
    store.seed([
      makeListRoute({ uid: 'list000a', seedRows: '[{"id":"1","title":"Buy milk"}]' }),
      makeListRoute({ uid: 'list000b', seedRows: '[]' }),
    ]);
    expect(store.add('list000b', { title: 'Call John Doe' })).toEqual({ ok: false, reason: 'store-full' });
  });

  it('lets a row shrink in a full store', () => {
    const store = storeOf('[{"id":"1","title":"Buy milk and bread"}]', 36);
    expect(store.replace(NOTES, '1', { title: 'Buy milk' })).toEqual({ ok: true, row: { id: '1', title: 'Buy milk' } });
  });
});

describe('seed again and adopt', () => {
  const first = makeListRoute({ uid: 'list000a', seedRows: '[{"id":"1"}]' });
  const second = makeListRoute({ uid: 'list000b', path: '/tags', seedRows: '[{"id":"t1"}]' });

  it('puts every list back to its seed rows', () => {
    const store = createMockListStore(1024);
    store.seed([first]);
    store.add('list000a', {});
    store.seed([first]);
    expect(store.rows('list000a')).toEqual([{ id: '1' }]);
    expect(store.add('list000a', {})).toEqual({ ok: true, row: { id: '2' } });
  });

  it('keeps the rows of a list still there, seeds a new one, drops one that left', () => {
    const store = createMockListStore(1024);
    store.seed([first]);
    store.add('list000a', { title: 'kept' });
    store.adopt([{ ...first, seedRows: '[]' }, second]);
    expect(store.rows('list000a')).toEqual([{ id: '1' }, { id: '2', title: 'kept' }]);
    expect(store.rows('list000b')).toEqual([{ id: 't1' }]);
    store.adopt([second]);
    expect(store.state()).toEqual([{ routeUid: 'list000b', rows: [{ id: 't1' }] }]);
  });
});
