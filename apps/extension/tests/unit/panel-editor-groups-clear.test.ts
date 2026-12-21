/**
 * What "Clear network log" closes: the tabs of the list's requests, in every
 * group, and nothing else — a copy to edit, a storage document and a cookie
 * are no part of the list, and stay where they are.
 */

import type { RequestLifecycle } from '@openheaders/core/request-lifecycle';
import {
  allLeaves,
  type EditorLeaf,
  type EditorNode,
  findLeaf,
  makeLeaf,
  removeTabsWhere,
} from '@openheaders/ui/panel/data/editor-groups';
import {
  buildCookieTab,
  buildDomStorageEntryTab,
  buildInspectorTab,
  buildRequestEditTab,
  type InspectorTab,
} from '@openheaders/ui/panel/data/inspector-tab';
import { describe, expect, it } from 'vitest';

function requestInput(n: number) {
  return {
    lifecycle: {
      requestId: `req-${n}`,
      url: `https://openheaders.io/api/${n}`,
      method: 'GET',
      statusCode: 200,
      startedAtMs: 1_770_000_000_000 + n,
    } as unknown as RequestLifecycle,
    displayId: n,
  };
}

const FIRST = buildInspectorTab(requestInput(1));
const SECOND = buildInspectorTab(requestInput(2));
const THIRD = buildInspectorTab(requestInput(3));
const COPY = buildRequestEditTab(requestInput(1));
const STORED = buildDomStorageEntryTab({
  storeKey: 'https://openheaders.io',
  frameId: 0,
  area: 'local',
  entryKey: 'oh-theme',
  timestamp: 1_770_000_000_000,
});
const COOKIE = buildCookieTab({
  cookieKey: { name: 'sid', domain: 'openheaders.io', path: '/', secure: true },
  scopeUrl: 'https://openheaders.io/',
  timestamp: 1_770_000_000_000,
});

const LEFT = 'leaf-root';
const RIGHT = 'leaf-1';
const isRequest = (tab: InspectorTab): boolean => tab.kind === 'request';
const tabIds = (root: EditorNode, leafId: string): string[] => findLeaf(root, leafId)?.tabs.map((tab) => tab.id) ?? [];
const shownIn = (root: EditorNode, leafId: string): string | null => findLeaf(root, leafId)?.activeTabId ?? null;
const sideBySide = (left: EditorLeaf, right: EditorLeaf): EditorNode => ({
  kind: 'split',
  id: 'split-1',
  orientation: 'horizontal',
  a: left,
  b: right,
});

describe('removeTabsWhere, as Clear asks it', () => {
  it('closes the requests’ tabs and leaves a copy, a storage document and a cookie in their order', () => {
    const root = makeLeaf(LEFT, [FIRST, COPY, SECOND, STORED, COOKIE, THIRD], STORED.id);

    const next = removeTabsWhere(root, isRequest);

    expect(tabIds(next, LEFT)).toEqual([COPY.id, STORED.id, COOKIE.id]);
    expect(shownIn(next, LEFT)).toBe(STORED.id);
  });

  it('shows the tab that takes a closed request’s place: the next one kept', () => {
    const root = makeLeaf(LEFT, [COPY, FIRST, SECOND, STORED], FIRST.id);

    expect(shownIn(removeTabsWhere(root, isRequest), LEFT)).toBe(STORED.id);
  });

  it('shows the last tab kept where none follows the closed request', () => {
    const root = makeLeaf(LEFT, [COPY, STORED, FIRST, SECOND], SECOND.id);

    expect(shownIn(removeTabsWhere(root, isRequest), LEFT)).toBe(STORED.id);
  });

  it('leaves one empty group where every tab was a request’s', () => {
    expect(removeTabsWhere(makeLeaf(LEFT, [FIRST, SECOND], SECOND.id), isRequest)).toEqual(makeLeaf(LEFT));
  });

  it('hands back the same tree where no tab is a request’s', () => {
    const root = sideBySide(makeLeaf(LEFT, [COPY], COPY.id), makeLeaf(RIGHT, [STORED, COOKIE], COOKIE.id));

    expect(removeTabsWhere(root, isRequest)).toBe(root);
  });

  it('closes the requests’ tabs in every group, and a group that keeps a tab keeps its place', () => {
    const root = sideBySide(
      makeLeaf(LEFT, [FIRST, COPY], FIRST.id),
      makeLeaf(RIGHT, [STORED, SECOND, THIRD], THIRD.id),
    );

    const next = removeTabsWhere(root, isRequest);

    expect(allLeaves(next).map((leaf) => leaf.id)).toEqual([LEFT, RIGHT]);
    expect(tabIds(next, LEFT)).toEqual([COPY.id]);
    expect(shownIn(next, LEFT)).toBe(COPY.id);
    expect(tabIds(next, RIGHT)).toEqual([STORED.id]);
    expect(shownIn(next, RIGHT)).toBe(STORED.id);
  });

  it('gives an emptied group’s room to its sibling, whose shown tab stays shown', () => {
    const kept = makeLeaf(LEFT, [COPY, STORED], STORED.id);

    expect(removeTabsWhere(sideBySide(kept, makeLeaf(RIGHT, [FIRST, SECOND], FIRST.id)), isRequest)).toBe(kept);
    expect(removeTabsWhere(sideBySide(makeLeaf(RIGHT, [FIRST], FIRST.id), kept), isRequest)).toBe(kept);
  });

  it('leaves one empty group where every group held requests alone', () => {
    const root = sideBySide(makeLeaf(LEFT, [FIRST], FIRST.id), makeLeaf(RIGHT, [SECOND, THIRD], THIRD.id));

    const next = removeTabsWhere(root, isRequest);

    expect(allLeaves(next)).toHaveLength(1);
    expect(allLeaves(next)[0]).toMatchObject({ tabs: [], activeTabId: null });
  });
});
