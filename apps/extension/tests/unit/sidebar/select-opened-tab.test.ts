import type { TreeNode } from '@openheaders/core/types';
import type { SidebarView } from '@openheaders/ui/workbench/components/sidebar/types';
import { useSelectOpenedTab } from '@openheaders/ui/workbench/components/sidebar/useSelectOpenedTab';
import { renderHook } from '@testing-library/react';
import type React from 'react';
import { describe, expect, it } from 'vitest';

const requestCollectionTrees: { uid: string; tree: TreeNode[] }[] = [
  {
    uid: 'notes',
    tree: [
      {
        type: 'folder',
        uid: 'graphql',
        name: 'Notes over GraphQL',
        path: 'notes/graphql',
        children: [
          {
            type: 'folder',
            uid: 'queries',
            name: 'Queries',
            path: 'notes/graphql/queries',
            children: [
              {
                type: 'graphql-request',
                uid: 'viewer',
                name: 'The signed-in user',
                path: 'notes/graphql/queries/viewer',
              },
            ],
          },
        ],
      },
    ],
  },
];

function select(activeTabId: string, view: SidebarView = 'api-requests') {
  let expandedKeys = new Set<string>();
  let sectionsExpanded: Record<string, boolean> = {};
  let focusedId: string | null = null;
  let revealed: string | null = null;
  const setExpandedKeys: React.Dispatch<React.SetStateAction<Set<string>>> = (next) => {
    expandedKeys = typeof next === 'function' ? next(expandedKeys) : next;
  };
  const setSectionsExpanded: React.Dispatch<React.SetStateAction<Record<string, boolean>>> = (next) => {
    sectionsExpanded = typeof next === 'function' ? next(sectionsExpanded) : next;
  };
  const { result } = renderHook(() =>
    useSelectOpenedTab({
      activeTabId,
      view,
      localCollectionTrees: [],
      templateCollectionTrees: [],
      requestCollectionTrees,
      containerRef: { current: null },
      revealRow: (id) => {
        revealed = id;
      },
      setExpandedKeys,
      setSectionsExpanded,
      setFocusedId: (id) => {
        focusedId = id;
      },
    }),
  );
  const found = result.current();
  return { found, expandedKeys: [...expandedKeys], sectionsExpanded, focusedId, revealed };
}

describe('select opened tab — api requests containers', () => {
  it('reveals a folder tab by expanding its collection, and asks for its row to be brought into view', () => {
    expect(select('req-folder-graphql')).toEqual({
      found: true,
      expandedKeys: ['req-col-notes'],
      sectionsExpanded: { 'api-requests': true },
      focusedId: 'req-folder-graphql',
      revealed: 'req-folder-graphql',
    });
  });

  it('reveals a nested folder tab by expanding every ancestor, not the folder itself', () => {
    expect(select('req-folder-queries')).toEqual({
      found: true,
      expandedKeys: ['req-col-notes', 'req-folder-graphql'],
      sectionsExpanded: { 'api-requests': true },
      focusedId: 'req-folder-queries',
      revealed: 'req-folder-queries',
    });
  });

  it('reveals a collection tab by expanding the section', () => {
    expect(select('req-col-notes')).toEqual({
      found: true,
      expandedKeys: [],
      sectionsExpanded: { 'api-requests': true },
      focusedId: 'req-col-notes',
      revealed: 'req-col-notes',
    });
  });

  it('reports a folder that is not in the tree as not found', () => {
    expect(select('req-folder-missing')).toEqual({
      found: false,
      expandedKeys: [],
      sectionsExpanded: {},
      focusedId: null,
      revealed: null,
    });
  });

  it('leaves a container tab alone in another view', () => {
    expect(select('req-folder-graphql', 'http-rules').found).toBe(false);
    expect(select('req-col-notes', 'http-rules').found).toBe(false);
  });

  it('reveals the rules file’s tab by unfolding Specs, where its row is the first; another view leaves it alone', () => {
    expect(select('rules-file')).toEqual({
      found: true,
      expandedKeys: [],
      sectionsExpanded: { specs: true },
      focusedId: 'rules-file',
      revealed: 'rules-file',
    });
    expect(select('rules-file', 'http-rules')).toEqual({
      found: false,
      expandedKeys: [],
      sectionsExpanded: {},
      focusedId: null,
      revealed: null,
    });
  });

  it('still reveals a request under nested folders', () => {
    expect(select('graphql-request-viewer')).toEqual({
      found: true,
      expandedKeys: ['req-col-notes', 'req-folder-graphql', 'req-folder-queries'],
      sectionsExpanded: { 'api-requests': true },
      focusedId: 'graphql-request-viewer',
      revealed: 'graphql-request-viewer',
    });
  });
});
