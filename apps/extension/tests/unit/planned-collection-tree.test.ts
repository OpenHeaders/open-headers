/**
 * The tree a collection lands as, in the order it is made. Pins:
 *   - a parsed section: a container reads its folders, then its
 *     requests, each in the order the source names them;
 *   - a folder whose parent is never declared is not made, and its
 *     requests sit in the collection itself;
 *   - a plan that lands group by group: a group's folder holds its
 *     requests, a group with no folder files them in the collection,
 *     and every request leads with its group's kind;
 *   - the counts are of what is made.
 */

import type { CurlRequest } from '@openheaders/core/import';
import {
  plannedCollectionTree,
  plannedGroupsTree,
} from '@openheaders/ui/workbench/components/import/planned-collection-tree';
import { describe, expect, it } from 'vitest';

function request(name: string, method = 'GET'): CurlRequest {
  return {
    name,
    method,
    url: 'https://api.openheaders.io',
    headers: [],
    params: [],
    auth: { type: 'inherit' },
    body: { type: 'none' },
  };
}

function http(method: string) {
  return { kind: 'http' as const, method };
}

describe('plannedCollectionTree', () => {
  it('reads a container as its folders, then its requests', () => {
    const tree = plannedCollectionTree({
      folders: [{ path: ['notes', '{noteId}'] }, { path: ['notes'] }, { path: ['tags'] }],
      requests: [
        { folderPath: [], request: request('Read the index') },
        { folderPath: ['notes'], request: request('List notes') },
        { folderPath: ['notes', '{noteId}'], request: request('Delete a note', 'DELETE') },
        { folderPath: ['notes'], request: request('Create a note', 'POST') },
      ],
    });
    expect(tree.children).toEqual([
      {
        kind: 'folder',
        key: 'folder:notes',
        name: 'notes',
        children: [
          {
            kind: 'folder',
            key: 'folder:notes/{noteId}',
            name: '{noteId}',
            children: [{ kind: 'request', key: 'request:2', name: 'Delete a note', lead: http('DELETE') }],
          },
          { kind: 'request', key: 'request:1', name: 'List notes', lead: http('GET') },
          { kind: 'request', key: 'request:3', name: 'Create a note', lead: http('POST') },
        ],
      },
      { kind: 'folder', key: 'folder:tags', name: 'tags', children: [] },
      { kind: 'request', key: 'request:0', name: 'Read the index', lead: http('GET') },
    ]);
    expect(tree.folderCount).toBe(3);
    expect(tree.requestCount).toBe(4);
  });

  it('leaves out a folder whose parent is never declared and files its requests in the collection', () => {
    const tree = plannedCollectionTree({
      folders: [{ path: ['a', 'b'] }],
      requests: [{ folderPath: ['a', 'b'], request: request('Orphan') }],
    });
    expect(tree.children).toEqual([{ kind: 'request', key: 'request:0', name: 'Orphan', lead: http('GET') }]);
    expect(tree.folderCount).toBe(0);
  });
});

describe('plannedGroupsTree', () => {
  it('makes a folder a group and files the group’s requests in it', () => {
    const tree = plannedGroupsTree([
      { folder: 'library.v1.Library', lead: { kind: 'grpc' }, requests: [{ name: 'GetBook' }, { name: 'WatchBooks' }] },
      { folder: 'library.v1.Shelf', lead: { kind: 'grpc' }, requests: [{ name: 'GetBook' }] },
    ]);
    expect(tree.children).toEqual([
      {
        kind: 'folder',
        key: 'folder:library.v1.Library',
        name: 'library.v1.Library',
        children: [
          { kind: 'request', key: 'request:0', name: 'GetBook', lead: { kind: 'grpc' } },
          { kind: 'request', key: 'request:1', name: 'WatchBooks', lead: { kind: 'grpc' } },
        ],
      },
      {
        kind: 'folder',
        key: 'folder:library.v1.Shelf',
        name: 'library.v1.Shelf',
        children: [{ kind: 'request', key: 'request:2', name: 'GetBook', lead: { kind: 'grpc' } }],
      },
    ]);
    expect(tree.folderCount).toBe(2);
    expect(tree.requestCount).toBe(3);
  });

  it('files the requests of a group with no folder in the collection, group after group', () => {
    const tree = plannedGroupsTree([
      { folder: null, lead: { kind: 'websocket' }, requests: [{ name: 'sendNote' }] },
      { folder: null, lead: { kind: 'mqtt' }, requests: [{ name: 'sendNote' }, { name: 'onNote' }] },
    ]);
    expect(tree.children).toEqual([
      { kind: 'request', key: 'request:0', name: 'sendNote', lead: { kind: 'websocket' } },
      { kind: 'request', key: 'request:1', name: 'sendNote', lead: { kind: 'mqtt' } },
      { kind: 'request', key: 'request:2', name: 'onNote', lead: { kind: 'mqtt' } },
    ]);
    expect(tree.folderCount).toBe(0);
    expect(tree.requestCount).toBe(3);
  });
});
