/**
 * Path precedence: a literal segment before a path value, a tie by
 * stored order; what a list route takes; who answers OPTIONS.
 */

import { describe, expect, it } from 'vitest';
import { callPathSegments, matchRoute, parseRoutePath } from '../../src/mock';
import type { MockRoute } from '../../src/types';
import { makeListRoute, makeRoute } from './fixtures';

function landsOn(routes: readonly MockRoute[], method: string, path: string): string | null {
  const match = matchRoute(routes, method, path);
  return match.kind === 'answers' || match.kind === 'list' || match.kind === 'list-row' ? match.route.uid : null;
}

describe('parseRoutePath', () => {
  it('reads literals, path values and a value with a suffix', () => {
    expect(parseRoutePath('/')).toEqual([]);
    expect(parseRoutePath('/notes/:id')).toEqual([
      { kind: 'literal', text: 'notes' },
      { kind: 'value', name: 'id', suffix: '' },
    ]);
    expect(parseRoutePath('/notes/:id.json')).toEqual([
      { kind: 'literal', text: 'notes' },
      { kind: 'value', name: 'id', suffix: '.json' },
    ]);
    expect(parseRoutePath('/files:batchGet')).toEqual([{ kind: 'literal', text: 'files:batchGet' }]);
  });

  it('reads one trailing slash as no segment', () => {
    expect(parseRoutePath('/notes/')).toEqual(parseRoutePath('/notes'));
  });

  it('reads no route path from text that is not one', () => {
    for (const path of [
      '',
      'notes',
      '/notes?archived=true',
      '/notes#top',
      '//notes',
      '/notes//x',
      '/{{base}}/notes',
      '/a b',
    ]) {
      expect(parseRoutePath(path)).toBeNull();
    }
  });
});

describe('callPathSegments', () => {
  it('decodes each segment and keeps one that does not decode', () => {
    expect(callPathSegments('/notes/a%20b')).toEqual(['notes', 'a b']);
    expect(callPathSegments('/notes/a%2Fb')).toEqual(['notes', 'a/b']);
    expect(callPathSegments('/notes/%E0%A4%A')).toEqual(['notes', '%E0%A4%A']);
    expect(callPathSegments('/notes/')).toEqual(['notes']);
    expect(callPathSegments('notes')).toBeNull();
  });
});

describe('matchRoute', () => {
  const byId = makeRoute({ uid: 'route0id', path: '/notes/:id' });
  const archived = makeRoute({ uid: 'routearc', path: '/notes/archived' });

  it('takes a literal segment before a path value, whichever is stored first', () => {
    expect(landsOn([byId, archived], 'GET', '/notes/archived')).toBe('routearc');
    expect(landsOn([archived, byId], 'GET', '/notes/archived')).toBe('routearc');
    expect(landsOn([byId, archived], 'GET', '/notes/42')).toBe('route0id');
  });

  it('decides at the first segment where two routes differ', () => {
    const literalFirst = makeRoute({ uid: 'routelit', path: '/notes/:id/tags' });
    const literalLast = makeRoute({ uid: 'routeval', path: '/:kind/42/tags' });
    expect(landsOn([literalLast, literalFirst], 'GET', '/notes/42/tags')).toBe('routelit');
  });

  it('breaks a tie by stored order', () => {
    const first = makeRoute({ uid: 'route00a', path: '/notes/:id' });
    const second = makeRoute({ uid: 'route00b', path: '/notes/:noteId' });
    expect(landsOn([first, second], 'GET', '/notes/42')).toBe('route00a');
    expect(landsOn([second, first], 'GET', '/notes/42')).toBe('route00b');
    const suffixed = makeRoute({ uid: 'route00c', path: '/notes/:id.json' });
    expect(landsOn([first, suffixed], 'GET', '/notes/42.json')).toBe('route00a');
    expect(landsOn([suffixed, first], 'GET', '/notes/42.json')).toBe('route00c');
  });

  it('hands over the path values, decoded, without a suffix', () => {
    const route = makeRoute({ path: '/users/:userId/notes/:id.json' });
    const match = matchRoute([route], 'GET', '/users/John%20Doe/notes/42.json');
    expect(match.kind === 'answers' ? [...match.pathValues] : null).toEqual([
      ['userId', 'John Doe'],
      ['id', '42'],
    ]);
  });

  it('takes a call only on its method, its segment count and a value that is not empty', () => {
    expect(landsOn([byId], 'POST', '/notes/42')).toBeNull();
    expect(landsOn([byId], 'GET', '/notes')).toBeNull();
    expect(landsOn([byId], 'GET', '/notes/42/tags')).toBeNull();
    expect(landsOn([byId], 'GET', '/Notes/42')).toBeNull();
    expect(landsOn([makeRoute({ path: '/notes/:id.json' })], 'GET', '/notes/.json')).toBeNull();
    expect(matchRoute([byId], 'GET', '/tasks/42')).toEqual({ kind: 'none' });
  });

  it('reads a trailing slash on a route and on a call as the same path', () => {
    expect(landsOn([makeRoute({ path: '/notes/' })], 'GET', '/notes')).toBe('route001');
    expect(landsOn([makeRoute({ path: '/notes' })], 'GET', '/notes/')).toBe('route001');
    expect(landsOn([makeRoute({ path: '/' })], 'GET', '/')).toBe('route001');
  });

  it('gives a list its path for GET and POST and one more segment for a row', () => {
    const list = makeListRoute();
    expect(matchRoute([list], 'GET', '/notes')).toEqual({ kind: 'list', route: list });
    expect(matchRoute([list], 'POST', '/notes')).toEqual({ kind: 'list', route: list });
    for (const method of ['GET', 'PUT', 'PATCH', 'DELETE']) {
      expect(matchRoute([list], method, '/notes/42')).toEqual({ kind: 'list-row', route: list, id: '42' });
    }
    expect(matchRoute([list], 'DELETE', '/notes')).toEqual({ kind: 'none' });
    expect(matchRoute([list], 'POST', '/notes/42')).toEqual({ kind: 'none' });
    expect(matchRoute([list], 'GET', '/notes/42/tags')).toEqual({ kind: 'none' });
  });

  it("counts a list's row segment as a path value", () => {
    const list = makeListRoute({ uid: 'list0001' });
    expect(landsOn([list, archived], 'GET', '/notes/archived')).toBe('routearc');
    expect(landsOn([list, byId], 'GET', '/notes/42')).toBe('list0001');
    expect(landsOn([byId, list], 'GET', '/notes/42')).toBe('route0id');
  });

  it('answers OPTIONS from a route that declares it, and from the runner where none does', () => {
    const declared = makeRoute({ uid: 'routeopt', method: 'OPTIONS', path: '/notes/:id' });
    expect(landsOn([byId, declared], 'OPTIONS', '/notes/42')).toBe('routeopt');
    expect(matchRoute([byId], 'OPTIONS', '/notes/42')).toEqual({ kind: 'runner-options' });
    expect(matchRoute([makeListRoute()], 'OPTIONS', '/notes')).toEqual({ kind: 'runner-options' });
    expect(matchRoute([declared], 'OPTIONS', '/tasks')).toEqual({ kind: 'runner-options' });
    expect(matchRoute([], 'OPTIONS', '/anything')).toEqual({ kind: 'runner-options' });
  });

  it('takes no call on a route whose path does not read or whose kind is unknown', () => {
    expect(landsOn([makeRoute({ path: 'notes/:id' })], 'GET', '/notes/42')).toBeNull();
    expect(matchRoute([{ uid: 'route0gq', kind: 'graphql' }], 'POST', '/graphql')).toEqual({ kind: 'none' });
  });
});
