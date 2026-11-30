/**
 * The mock editor's own readings: a "when" row's `of` as a pick and a
 * name; a draft brought up to what another surface saved, at the
 * write's grain — a field, a whole route; what the draft tells of where
 * that save crossed a change of its own, until the person picks; and
 * what the editor says of a row as it stands (a header the place leaves
 * out, seed rows that are no list, a pattern that does not compile).
 */

import type { KnownMockWhenRow, Mock, MockRoute } from '@openheaders/core/types';
import {
  conflictCount,
  conflictsAfter,
  draftAncestor,
  draftWithSaved,
  firstInvalidMockSetting,
  headerLeftOut,
  keyStanding,
  type MockDraft,
  NO_CONFLICTS,
  patternCompiles,
  rebaseDraft,
  seedRowsAreList,
  standingConflicts,
  whenRowWithKind,
} from '@openheaders/ui/workbench/components/mock/mock-draft';
import { joinWhenOf, splitWhenOf, whenSourceTakesName } from '@openheaders/ui/workbench/components/mock/when-source';
import { describe, expect, it } from 'vitest';

describe('a "when" row’s of', () => {
  it('reads each value of the call, and writes it back to the letter', () => {
    const cases: Array<[string, ReturnType<typeof splitWhenOf>]> = [
      ['method', { source: 'method', name: '' }],
      ['path', { source: 'path', name: '' }],
      ['body', { source: 'body', name: '' }],
      ['path.id', { source: 'path-value', name: 'id' }],
      ['query.archived', { source: 'query', name: 'archived' }],
      ['headers.X-Client', { source: 'header', name: 'X-Client' }],
      ['body.items[0].id', { source: 'body-value', name: 'items[0].id' }],
      ['body[0].id', { source: 'body-value', name: '[0].id' }],
    ];
    for (const [of, read] of cases) {
      expect(splitWhenOf(of)).toEqual(read);
      if (read !== null) expect(joinWhenOf(read)).toBe(of);
    }
  });

  it('reads a name still to be written as its source with no name', () => {
    expect(splitWhenOf('headers.')).toEqual({ source: 'header', name: '' });
    expect(joinWhenOf({ source: 'query', name: '' })).toBe('query.');
  });

  it('reads nothing from a text that names no value of the call', () => {
    expect(splitWhenOf('cookies.sid')).toBeNull();
    expect(splitWhenOf('')).toBeNull();
  });

  it('knows which sources are read by a name', () => {
    expect(whenSourceTakesName('header')).toBe(true);
    expect(whenSourceTakesName('body-value')).toBe(true);
    expect(whenSourceTakesName('method')).toBe(false);
    expect(whenSourceTakesName('body')).toBe(false);
  });
});

describe('whenRowWithKind', () => {
  const row: KnownMockWhenRow = { kind: 'equals', uid: 'when0001', of: 'query.archived', value: 'true' };

  it('keeps what the row reads, and drops what the new comparison has no place for', () => {
    expect(whenRowWithKind(row, 'exists')).toEqual({ kind: 'exists', uid: 'when0001', of: 'query.archived' });
    expect(whenRowWithKind(row, 'matches')).toEqual({
      kind: 'matches',
      uid: 'when0001',
      of: 'query.archived',
      pattern: '',
    });
    expect(whenRowWithKind(row, 'equals')).toEqual(row);
  });
});

describe('what the editor says of a row', () => {
  it('names a header the place leaves out, and why', () => {
    expect(headerLeftOut('Content-Length')).toBe('length');
    expect(headerLeftOut(' transfer-encoding ')).toBe('length');
    expect(headerLeftOut('X Trace')).toBe('name');
    expect(headerLeftOut('Content-Type')).toBeNull();
    expect(headerLeftOut('')).toBeNull();
    expect(headerLeftOut('X-{{env.suffix}}')).toBeNull();
  });

  it('reads seed rows as a list only where they are one', () => {
    expect(seedRowsAreList('[]')).toBe(true);
    expect(seedRowsAreList('[{"id":"1"}]')).toBe(true);
    expect(seedRowsAreList('{"id":"1"}')).toBe(false);
    expect(seedRowsAreList('[')).toBe(false);
  });

  it('knows a pattern that does not compile', () => {
    expect(patternCompiles('^\\d+$')).toBe(true);
    expect(patternCompiles('(')).toBe(false);
  });
});

describe('what the Settings tab says of a key and a port', () => {
  const mockOf = (uid: string, name: string, key: string): Mock => ({
    schemaVersion: 5,
    uid,
    path: `mocks/${key}-${uid}`,
    name,
    key,
    port: 8141,
    allowedOrigins: [],
    routes: [],
  });
  const notes = mockOf('bbbb0002', 'Notes', 'notes');
  const earlier = mockOf('aaaa0001', 'Old notes', 'archive');
  const later = mockOf('cccc0003', 'Tasks', 'tasks');
  const mocks = [notes, earlier, later];

  it('names the first of the two the schema would refuse', () => {
    expect(firstInvalidMockSetting({ key: 'notes', port: 8141 })).toBeNull();
    expect(firstInvalidMockSetting({ key: 'my notes', port: 80 })).toBe('key');
    expect(firstInvalidMockSetting({ key: 'notes', port: 80 })).toBe('port');
  });

  it('a key no other mock holds stands alone — the mock’s own saved key included', () => {
    expect(keyStanding(mocks, notes.uid, 'notes')).toEqual({ is: 'alone' });
    expect(keyStanding(mocks, notes.uid, 'users')).toEqual({ is: 'alone' });
  });

  it('a key a mock with a lower id holds is a duplicate, compared without case', () => {
    expect(keyStanding(mocks, notes.uid, 'Archive')).toEqual({ is: 'duplicate', other: earlier });
  });

  it('a key a mock with a higher id holds is shared: this mock answers to it', () => {
    expect(keyStanding(mocks, notes.uid, 'tasks')).toEqual({ is: 'shared', other: later });
  });
});

describe('rebaseDraft', () => {
  const list: MockRoute = { uid: 'list0001', kind: 'list', path: '/notes', seedRows: '[]' };
  const read: MockRoute = { uid: 'route001', kind: 'answers', method: 'GET', path: '/notes/:id', answers: [] };
  const write: MockRoute = { uid: 'route002', kind: 'answers', method: 'POST', path: '/notes', answers: [] };
  const draftOf = (routes: MockRoute[], fields: Partial<MockDraft> = {}): MockDraft => ({
    key: 'notes',
    port: 8141,
    routes,
    ...fields,
  });
  const base = draftOf([list, read, write]);

  it('a draft with no edits becomes what is saved', () => {
    const saved = draftOf([write, { ...read, path: '/notes/:noteId' }], { key: 'notes-v2', port: 8150 });
    expect(rebaseDraft(base, base, saved)).toEqual(saved);
  });

  it('takes a field and a route it left alone, and keeps the ones it changed', () => {
    const mine = { ...read, path: '/n/:id' };
    const draft = draftOf([list, mine, write], { key: 'my-notes' });
    const theirs = { ...write, method: 'PUT' };
    const saved = draftOf([list, { ...read, path: '/theirs/:id' }, theirs], { key: 'their-notes', port: 8150 });
    expect(rebaseDraft(base, draft, saved)).toEqual(draftOf([list, mine, theirs], { key: 'my-notes', port: 8150 }));
  });

  it('shows a route saved elsewhere where it stands, and drops one removed elsewhere that it left alone', () => {
    const added: MockRoute = { uid: 'route003', kind: 'answers', method: 'DELETE', path: '/notes/:id', answers: [] };
    const saved = draftOf([list, added, write]);
    expect(rebaseDraft(base, base, saved).routes).toEqual([list, added, write]);
  });

  it('keeps a route it changed though it was removed elsewhere, and one it added, each after the route before it', () => {
    const mine = { ...read, path: '/n/:id' };
    const fresh: MockRoute = { uid: 'route009', kind: 'list', path: '/tags', seedRows: '[]' };
    const draft = draftOf([list, mine, fresh, write]);
    const saved = draftOf([write, list]);
    expect(rebaseDraft(base, draft, saved).routes).toEqual([write, list, mine, fresh]);
  });

  it('keeps a route it removed removed, whatever was saved to it', () => {
    const draft = draftOf([list, write]);
    const saved = draftOf([list, { ...read, path: '/theirs/:id' }, write]);
    expect(rebaseDraft(base, draft, saved).routes).toEqual([list, write]);
  });

  it('keeps its own order where it moved a route, with a route saved elsewhere last', () => {
    const added: MockRoute = { uid: 'route003', kind: 'answers', method: 'DELETE', path: '/notes/:id', answers: [] };
    const draft = draftOf([write, list, read]);
    const theirs = { ...read, path: '/theirs/:id' };
    const saved = draftOf([added, list, theirs, write]);
    expect(rebaseDraft(base, draft, saved).routes).toEqual([write, list, theirs, added]);
  });
});

describe('what a draft tells of once another surface has saved', () => {
  const list: MockRoute = { uid: 'list0001', kind: 'list', path: '/notes', seedRows: '[]' };
  const read: MockRoute = { uid: 'route001', kind: 'answers', method: 'GET', path: '/notes/:id', answers: [] };
  const write: MockRoute = { uid: 'route002', kind: 'answers', method: 'POST', path: '/notes', answers: [] };
  const draftOf = (routes: MockRoute[], fields: Partial<MockDraft> = {}): MockDraft => ({
    key: 'notes',
    port: 8141,
    routes,
    ...fields,
  });
  const base = draftOf([list, read, write]);
  const mine = { ...read, path: '/n/:id' };
  const theirs = { ...read, path: '/theirs/:id' };

  it('nothing where the save touched only what the draft left alone', () => {
    const draft = draftOf([list, mine, write], { key: 'my-notes' });
    const saved = draftOf([{ ...list, path: '/all' }, read], { port: 8150 });
    expect(conflictsAfter(NO_CONFLICTS, base, draft, saved)).toEqual(NO_CONFLICTS);
  });

  it('a route, the key and the port each changed here and saved otherwise — as each stood before', () => {
    const draft = draftOf([list, mine, write], { key: 'my-notes', port: 9000 });
    const saved = draftOf([list, theirs, write], { key: 'their-notes', port: 8150 });
    const told = conflictsAfter(NO_CONFLICTS, base, draft, saved);
    expect(told).toEqual({ key: 'notes', port: 8141, routes: { route001: read } });
    expect(conflictCount(told)).toBe(3);
  });

  it('nothing where both came to the same, and nothing for a route the draft removed', () => {
    const draft = draftOf([list, mine], { key: 'shared' });
    const saved = draftOf([list, mine, { ...write, method: 'PUT' }], { key: 'shared' });
    expect(conflictsAfter(NO_CONFLICTS, base, draft, saved)).toEqual(NO_CONFLICTS);
  });

  it('a route the draft changed and another surface removed', () => {
    const draft = draftOf([list, mine, write]);
    const saved = draftOf([list, write]);
    expect(conflictsAfter(NO_CONFLICTS, base, draft, saved)).toEqual({ routes: { route001: read } });
  });

  it('a conflict keeps what it first began on through a second save, and a kept one is told of again', () => {
    const draft = draftOf([list, mine, write]);
    const first = draftOf([list, theirs, write]);
    const second = draftOf([list, { ...read, path: '/again/:id' }, write]);
    const told = conflictsAfter(NO_CONFLICTS, base, draft, first);
    expect(conflictsAfter(told, first, draft, second)).toEqual({ routes: { route001: read } });
    // "Keep all mine" ends it; the next save is over the route as first saved.
    expect(conflictsAfter(NO_CONFLICTS, first, draft, second)).toEqual({ routes: { route001: theirs } });
  });

  it('a conflict ends where the draft and the saved mock agree, and where the draft drops the route', () => {
    const told = { key: 'notes', routes: { route001: read } };
    const saved = draftOf([list, theirs, write], { key: 'their-notes' });
    expect(standingConflicts(told, draftOf([list, mine, write], { key: 'my-notes' }), saved)).toEqual(told);
    expect(standingConflicts(told, draftOf([list, theirs, write], { key: 'their-notes' }), saved)).toEqual(
      NO_CONFLICTS,
    );
    expect(standingConflicts(told, draftOf([list, write], { key: 'my-notes' }), saved)).toEqual({
      key: 'notes',
      routes: {},
    });
  });

  it('"use saved" takes each conflict as saved, in the draft’s place, and leaves the rest of the draft', () => {
    const fresh: MockRoute = { uid: 'route009', kind: 'list', path: '/tags', seedRows: '[]' };
    const gone = { ...write, method: 'PUT' };
    const draft = draftOf([gone, fresh, mine, list], { key: 'my-notes', port: 9000 });
    const saved = draftOf([list, theirs], { key: 'their-notes', port: 8150 });
    const told = { key: 'notes', routes: { route001: read, route002: write } };
    expect(draftWithSaved(told, draft, saved)).toEqual(
      draftOf([fresh, theirs, list], { key: 'their-notes', port: 9000 }),
    );
  });

  it('the ancestor is the saved mock with each conflict as it stood, a removed route after the one before it', () => {
    const gone = { ...write, method: 'PUT' };
    const draft = draftOf([list, gone, mine], { key: 'my-notes' });
    const saved = draftOf([theirs, list], { key: 'their-notes', port: 8150 });
    const told = { key: 'notes', routes: { route001: read, route002: write } };
    expect(draftAncestor(told, draft, saved)).toEqual(draftOf([read, list, write], { key: 'notes', port: 8150 }));
  });
});
