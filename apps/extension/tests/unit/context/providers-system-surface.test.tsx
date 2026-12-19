/**
 * `RuleProvider` and `RequestsProvider` on a system surface (the popup,
 * the side panel, the panel): the active workspace's lists, read from
 * the host and kept up by its broadcasts.
 *
 * What the host says again unchanged — its poll, a reload after a write
 * elsewhere — reaches no reader. A run of broadcasts is answered by one
 * load in flight and one more behind it, and what shows at the end is
 * what the host held last, whatever order its answers came in.
 */

import { setHostBridge } from '@openheaders/core/bridge';
import { setHostStorage } from '@openheaders/core/storage';
import type { Collection, CollectionTree, Request, Rule } from '@openheaders/core/types';
import {
  PauseMarkersContext,
  type PauseMarkersContextValue,
  type RequestsContextValue,
  RequestsProvider,
  type RuleContextValue,
  RuleProvider,
} from '@openheaders/ui/context';
import { useRequests } from '@openheaders/ui/shared/hooks/readers/useRequests';
import { useRules } from '@openheaders/ui/shared/hooks/readers/useRules';
import { act, cleanup, render } from '@testing-library/react';
import type React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { extensionStorage } from '@/host/extension-storage';
import { chromeBridge } from '@/utils/bridge';
import { createMemoryHostStorage } from '../../helpers/memory-host-storage';
import { collection, createStagedBridge, leafNames, request, rule, type StagedBridge } from './_provider-harness';

const POLL_MS = 5000;

const seen: {
  ruleRenders: number;
  rules: RuleContextValue | null;
  requestRenders: number;
  requests: RequestsContextValue | null;
} = { ruleRenders: 0, rules: null, requestRenders: 0, requests: null };

function RuleReader(): null {
  seen.rules = useRules();
  seen.ruleRenders += 1;
  return null;
}
function RequestsReader(): null {
  seen.requests = useRequests();
  seen.requestRenders += 1;
  return null;
}
const RULE_READER = <RuleReader />;
const REQUESTS_READER = <RequestsReader />;

const NO_MARKERS: PauseMarkersContextValue = {
  pauseMarkers: new Map(),
  entries: [],
  isReady: true,
  setMarker: () => undefined,
  clearMarker: () => undefined,
  clearMarkers: () => undefined,
  pruneMarkers: () => undefined,
};

const Surface: React.FC<{ markers?: PauseMarkersContextValue }> = ({ markers = NO_MARKERS }) => (
  <PauseMarkersContext.Provider value={markers}>
    <RuleProvider surfaceId="popup">
      {RULE_READER}
      <RequestsProvider surfaceId="popup">{REQUESTS_READER}</RequestsProvider>
    </RuleProvider>
  </PauseMarkersContext.Provider>
);

const shownRules = (): RuleContextValue => {
  if (seen.rules === null) throw new Error('the rules reader has not rendered');
  return seen.rules;
};
const shownRequests = (): RequestsContextValue => {
  if (seen.requests === null) throw new Error('the requests reader has not rendered');
  return seen.requests;
};
const settle = (): Promise<void> => act(async () => undefined);

function ruleTree(of: Collection, rules: Rule[]): CollectionTree {
  return {
    ...of,
    tree: rules.map((r) => ({ type: 'rule', uid: r.uid, name: r.name, path: r.path, ruleType: r.type, enabled: true })),
  };
}
function requestTree(of: Collection, requests: Request[]): CollectionTree {
  return {
    ...of,
    tree: requests.map((r) => ({ type: 'request', uid: r.uid, name: r.name, path: r.path, method: r.method })),
  };
}

/** What the host holds; every answer is a copy of it as it stands when asked, as a message is. */
const host: {
  workspaceId: string;
  rules: Rule[];
  collections: Collection[];
  requests: Request[];
  requestCollections: Collection[];
} = { workspaceId: 'ws-1', rules: [], collections: [], requests: [], requestCollections: [] };

const copy = <T,>(value: T): T => structuredClone(value);

function hostRulesAre(uids: string[], collectionUid = 'col1'): void {
  host.collections = [collection(collectionUid)];
  host.rules = uids.map((uid) => rule(uid, collectionUid));
}
function hostRequestsAre(uids: string[]): void {
  host.requestCollections = [collection('rcol1', 'requests')];
  host.requests = uids.map((uid) => request(uid, 'rcol1'));
}

let bridge: StagedBridge;

beforeEach(() => {
  seen.ruleRenders = 0;
  seen.rules = null;
  seen.requestRenders = 0;
  seen.requests = null;
  host.workspaceId = 'ws-1';
  hostRulesAre(['r1', 'r2']);
  hostRequestsAre(['q1', 'q2']);

  bridge = createStagedBridge();
  bridge.answer('popupOpen', () => ({
    rules: copy(host.rules),
    connected: true,
    workspaces: [],
    activeWorkspaceId: host.workspaceId,
  }));
  bridge.answer('getLocalCollections', () => ({ collections: copy(host.collections) }));
  bridge.answer('getLocalCollectionTrees', () => ({
    collectionTrees: host.collections.map((c) => ruleTree(copy(c), copy(host.rules))),
  }));
  bridge.answer('getTemplates', () => ({ templates: [] }));
  bridge.answer('getTemplateCollections', () => ({ collections: [] }));
  bridge.answer('getTemplateCollectionTrees', () => ({ collectionTrees: [] }));
  bridge.answer('getLocalRequests', () => ({ requests: copy(host.requests) }));
  bridge.answer('getLocalRequestCollections', () => ({ collections: copy(host.requestCollections) }));
  bridge.answer('getLocalRequestCollectionTrees', () => ({
    collectionTrees: host.requestCollections.map((c) => requestTree(copy(c), copy(host.requests))),
  }));
  setHostBridge(bridge.bridge);
  setHostStorage(createMemoryHostStorage());
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  setHostBridge(chromeBridge);
  setHostStorage(extensionStorage);
});

async function mount(markers?: PauseMarkersContextValue): Promise<ReturnType<typeof render>> {
  const view = render(<Surface markers={markers} />);
  await settle();
  return view;
}

/** Hand over every parked answer, the newest call first, until the host is asked nothing more. */
async function answerNewestFirst(): Promise<void> {
  while (bridge.parked() > 0) {
    await act(async () => bridge.handOverNewestFirst());
  }
}

describe('RuleProvider on a system surface', () => {
  it('shows what the host holds', async () => {
    await mount();
    expect(shownRules().isStatusLoaded).toBe(true);
    expect(shownRules().isConnected).toBe(true);
    expect(shownRules().activeWorkspaceId).toBe('ws-1');
    expect(shownRules().rules.map((r) => r.uid)).toEqual(['r1', 'r2']);
    expect(leafNames(shownRules().localCollectionTrees)).toEqual(['Rule r1', 'Rule r2']);
  });

  it('a poll that finds nothing changed reaches no reader', async () => {
    vi.useFakeTimers();
    await mount();
    const before = seen.ruleRenders;
    const { rules } = shownRules();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(POLL_MS * 3);
    });
    expect(bridge.count('popupOpen')).toBeGreaterThanOrEqual(4);
    expect(seen.ruleRenders - before).toBe(0);
    expect(shownRules().rules).toBe(rules);
  });

  it('a poll that finds another rule shows it', async () => {
    vi.useFakeTimers();
    await mount();
    hostRulesAre(['r1', 'r2', 'r3']);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(POLL_MS);
    });
    expect(shownRules().rules.map((r) => r.uid)).toEqual(['r1', 'r2', 'r3']);
  });

  it('a broadcast that brings equal lists keeps the lists it held', async () => {
    await mount();
    const { rules, localCollections, localCollectionTrees } = shownRules();
    await act(async () => bridge.say('rulesUpdated', { rules: copy(host.rules) }));
    expect(shownRules().rules).toBe(rules);
    expect(shownRules().localCollections).toBe(localCollections);
    expect(shownRules().localCollectionTrees).toBe(localCollectionTrees);
  });

  it('ten broadcasts in a row are answered by two loads at most, and the last state shows', async () => {
    await mount();
    const before = bridge.count('getLocalCollectionTrees');
    await act(async () => {
      for (let n = 3; n <= 12; n += 1) {
        hostRulesAre(Array.from({ length: n }, (_, at) => `r${at + 1}`));
        bridge.say('rulesUpdated', { rules: copy(host.rules) });
      }
    });
    expect(bridge.count('getLocalCollectionTrees') - before).toBeLessThanOrEqual(2);
    expect(shownRules().rules).toHaveLength(12);
    expect(leafNames(shownRules().localCollectionTrees)).toHaveLength(12);
  });

  it('answers that come back out of order still end on what the host held last', async () => {
    await mount();
    bridge.park('getLocalCollections');
    bridge.park('getLocalCollectionTrees');
    await act(async () => {
      hostRulesAre(['r1']);
      bridge.say('rulesUpdated', { rules: copy(host.rules) });
      hostRulesAre(['r1', 'r5', 'r6']);
      bridge.say('rulesUpdated', { rules: copy(host.rules) });
    });
    await answerNewestFirst();
    expect(leafNames(shownRules().localCollectionTrees)).toEqual(['Rule r1', 'Rule r5', 'Rule r6']);
  });

  it('a poll answer that set out before a broadcast puts no older rules over it', async () => {
    vi.useFakeTimers();
    await mount();
    bridge.park('popupOpen');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(POLL_MS);
    });
    expect(bridge.parked()).toBe(1);
    await act(async () => {
      hostRulesAre(['r1', 'r2', 'r3']);
      bridge.say('rulesUpdated', { rules: copy(host.rules) });
    });
    await answerNewestFirst();
    expect(shownRules().rules.map((r) => r.uid)).toEqual(['r1', 'r2', 'r3']);
  });

  it('follows the host to another workspace', async () => {
    await mount();
    await act(async () => {
      host.workspaceId = 'ws-2';
      hostRulesAre(['r9'], 'col2');
      bridge.say('workspaceChanged', { activeWorkspaceId: 'ws-2' });
    });
    expect(shownRules().activeWorkspaceId).toBe('ws-2');
    expect(shownRules().rules.map((r) => r.uid)).toEqual(['r9']);
    expect(shownRules().localCollectionTrees.map((tree) => tree.uid)).toEqual(['col2']);
  });

  it('weighs no pause marker against the trees of the workspace it left', async () => {
    const pruneMarkers = vi.fn();
    const markersOf = (uid: string): PauseMarkersContextValue => ({
      ...NO_MARKERS,
      pauseMarkers: new Map([[uid, 'paused']]),
      entries: [{ type: 'collection', uid, marker: 'paused' }],
      pruneMarkers,
    });
    const view = await mount(markersOf('col1'));
    expect(pruneMarkers).not.toHaveBeenCalled();

    bridge.park('getLocalCollections');
    bridge.park('getLocalCollectionTrees');
    await act(async () => {
      host.workspaceId = 'ws-2';
      hostRulesAre(['r9'], 'col2');
      bridge.say('workspaceChanged', { activeWorkspaceId: 'ws-2' });
      view.rerender(<Surface markers={markersOf('col2')} />);
    });
    expect(pruneMarkers).not.toHaveBeenCalled();
    await answerNewestFirst();
    expect(shownRules().localCollectionTrees.map((tree) => tree.uid)).toEqual(['col2']);
    expect(pruneMarkers).not.toHaveBeenCalled();
  });
});

describe('RequestsProvider on a system surface', () => {
  it('shows what the host holds, ready once its first answer is in', async () => {
    await mount();
    expect(shownRequests().isReady).toBe(true);
    expect(shownRequests().requests.map((r) => r.uid)).toEqual(['q1', 'q2']);
    expect(leafNames(shownRequests().collectionTrees)).toEqual(['Request q1', 'Request q2']);
  });

  it('a broadcast that brings equal lists reaches no reader', async () => {
    await mount();
    const before = seen.requestRenders;
    await act(async () => bridge.say('requestsUpdated', {}));
    expect(seen.requestRenders - before).toBe(0);
  });

  it('ten broadcasts in a row are answered by two loads at most, and the last state shows', async () => {
    await mount();
    const before = bridge.count('getLocalRequestCollectionTrees');
    await act(async () => {
      for (let n = 3; n <= 12; n += 1) {
        hostRequestsAre(Array.from({ length: n }, (_, at) => `q${at + 1}`));
        bridge.say('requestsUpdated', {});
      }
    });
    expect(bridge.count('getLocalRequestCollectionTrees') - before).toBeLessThanOrEqual(2);
    expect(shownRequests().requests).toHaveLength(12);
    expect(leafNames(shownRequests().collectionTrees)).toHaveLength(12);
  });

  it('answers that come back out of order still end on what the host held last', async () => {
    await mount();
    bridge.park('getLocalRequests');
    bridge.park('getLocalRequestCollections');
    bridge.park('getLocalRequestCollectionTrees');
    await act(async () => {
      hostRequestsAre(['q1']);
      bridge.say('requestsUpdated', {});
      hostRequestsAre(['q1', 'q5', 'q6']);
      bridge.say('requestsUpdated', {});
    });
    await answerNewestFirst();
    expect(shownRequests().requests.map((r) => r.uid)).toEqual(['q1', 'q5', 'q6']);
    expect(leafNames(shownRequests().collectionTrees)).toEqual(['Request q1', 'Request q5', 'Request q6']);
  });
});
