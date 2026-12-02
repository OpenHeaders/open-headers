/**
 * plannedCollectionTree — the tree a parsed section lands as, in the
 * order the landing loop makes it. Pins:
 *   - a container reads its folders, then its requests, each in the
 *     order the source names them;
 *   - a folder whose parent is never declared is not made, and its
 *     requests sit in the collection itself;
 *   - the counts are of what is made.
 */

import type { CurlRequest } from '@openheaders/core/import';
import { plannedCollectionTree } from '@openheaders/ui/workbench/components/import/planned-collection-tree';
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
            children: [{ kind: 'request', key: 'request:2', name: 'Delete a note', method: 'DELETE' }],
          },
          { kind: 'request', key: 'request:1', name: 'List notes', method: 'GET' },
          { kind: 'request', key: 'request:3', name: 'Create a note', method: 'POST' },
        ],
      },
      { kind: 'folder', key: 'folder:tags', name: 'tags', children: [] },
      { kind: 'request', key: 'request:0', name: 'Read the index', method: 'GET' },
    ]);
    expect(tree.folderCount).toBe(3);
    expect(tree.requestCount).toBe(4);
  });

  it('leaves out a folder whose parent is never declared and files its requests in the collection', () => {
    const tree = plannedCollectionTree({
      folders: [{ path: ['a', 'b'] }],
      requests: [{ folderPath: ['a', 'b'], request: request('Orphan') }],
    });
    expect(tree.children).toEqual([{ kind: 'request', key: 'request:0', name: 'Orphan', method: 'GET' }]);
    expect(tree.folderCount).toBe(0);
  });
});
