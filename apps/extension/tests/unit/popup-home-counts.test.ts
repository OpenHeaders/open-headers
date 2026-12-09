/**
 * The numbers the popup's home says — `home-counts`.
 *
 * Pins:
 *   - a request is counted whatever its kind and however deep its folder;
 *     a folder is not a request, and an empty collection adds nothing;
 *   - a rule applies on a tab when it is switched on and neither it nor
 *     a collection or a folder over it is paused;
 *   - rules run on a page with a host, never on a browser's own page.
 */

import type { TreeNode } from '@openheaders/core/types';
import { countApplying, countRequests, isRulePage } from '@openheaders/ui/popup/home/home-counts';
import { describe, expect, it } from 'vitest';

const makeCollection = (tree: TreeNode[]): { tree: TreeNode[] } => ({ tree });

const request = (uid: string): TreeNode => ({ type: 'request', uid, name: uid, path: uid, method: 'GET' });
const folder = (uid: string, children: TreeNode[]): TreeNode => ({
  type: 'folder',
  uid,
  name: uid,
  path: uid,
  children,
});

describe('the requests a set of collections holds', () => {
  it('is none for no collection, and none for a collection with nothing in it', () => {
    expect(countRequests([])).toBe(0);
    expect(countRequests([makeCollection([])])).toBe(0);
  });

  it('counts a request of every kind', () => {
    const tree: TreeNode[] = [
      request('http'),
      { type: 'graphql-request', uid: 'graphql', name: 'graphql', path: 'graphql' },
      { type: 'grpc-request', uid: 'grpc', name: 'grpc', path: 'grpc' },
      { type: 'websocket-request', uid: 'ws', name: 'ws', path: 'ws', flavor: 'raw' },
      { type: 'mqtt-request', uid: 'mqtt', name: 'mqtt', path: 'mqtt' },
    ];

    expect(countRequests([makeCollection(tree)])).toBe(5);
  });

  it('walks folders to any depth and does not count a folder', () => {
    const tree: TreeNode[] = [
      request('top'),
      folder('outer', [request('one'), folder('inner', [request('two'), request('three')]), folder('hollow', [])]),
    ];

    expect(countRequests([makeCollection(tree)])).toBe(4);
  });

  it('adds the collections up', () => {
    expect(
      countRequests([makeCollection([request('a'), request('b')]), makeCollection([folder('f', [request('c')])])]),
    ).toBe(3);
  });
});

describe("the rules of a tab's list that apply there", () => {
  const LIST = [
    { id: 'on', isEnabled: true },
    { id: 'off', isEnabled: false },
    { id: 'paused', isEnabled: true },
  ];

  it('is the rules switched on and not paused', () => {
    expect(countApplying(LIST, new Set(['paused']))).toBe(1);
  });

  it('counts a rule again once nothing over it is paused', () => {
    expect(countApplying(LIST, new Set())).toBe(2);
  });

  it('does not count a rule that is switched off, paused or not', () => {
    expect(countApplying([{ id: 'off', isEnabled: false }], new Set(['off']))).toBe(0);
    expect(countApplying([{ id: 'off', isEnabled: false }], new Set())).toBe(0);
  });

  it('is none for an empty list', () => {
    expect(countApplying([], new Set(['paused']))).toBe(0);
  });
});

describe('whether rules can run on a tab', () => {
  it.each([['https://app.openheaders.io/dashboard'], ['http://127.0.0.1:3000/'], ['http://localhost:8080/api']])(
    'is yes for %s',
    (url) => {
      expect(isRulePage(url)).toBe(true);
    },
  );

  it.each([
    ['chrome://extensions/'],
    ['chrome-extension://abcdefgh/popup.html'],
    ['edge://settings'],
    ['moz-extension://abcdefgh/popup.html'],
    ['about:blank'],
    ['opera://settings'],
    ['vivaldi://settings'],
    ['brave://settings'],
    ['file:///Users/john.doe/notes.txt'],
    ['not an address'],
    [''],
  ])('is no for %s', (url) => {
    expect(isRulePage(url)).toBe(false);
  });

  it('is no for a tab with no address', () => {
    expect(isRulePage(undefined)).toBe(false);
  });
});
