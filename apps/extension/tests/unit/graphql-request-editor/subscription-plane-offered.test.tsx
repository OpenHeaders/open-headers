// @vitest-environment jsdom
/**
 * A GraphQL subscription's open, asked of the plane that fires it. Pins:
 *   - on a tab its server serves, the plane opens nothing for a person
 *     the server would refuse, whoever calls it, and opens one for a
 *     person it answers;
 *   - a role taken while the tab is open takes the open with it, and
 *     given back returns it;
 *   - on a browser surface, which sends for whoever sits at it, the
 *     server's answer is not asked.
 *
 * The place is the real reader's answer over each surface's facts,
 * handed to the plane through the place hook.
 */

import type { ExecutionPlaceFacts, ResolvedExecutionPlace } from '@openheaders/core/execution-place';
import type { ExecutedWsSnapshot } from '@openheaders/core/types';
import { buildEmptyGraphqlRequest } from '@openheaders/core/utils';
import { draftFromGraphqlRequest } from '@openheaders/ui/workbench/components/graphql-request-editor/draft';
import { useGraphqlSubscriptionPlane } from '@openheaders/ui/workbench/components/graphql-request-editor/useGraphqlSubscriptionPlane';
import { act, cleanup, renderHook } from '@testing-library/react';
import { App } from 'antd';
import type React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { aBrowserWithAServer, aServedTab, placeOver } from '../../helpers/send-places';

const h = vi.hoisted(
  (): {
    place: ResolvedExecutionPlace | null;
    open: ReturnType<typeof vi.fn>;
    none: never[];
    /** No live feed, and one object for the tab's life: an opened session settles straight into its snapshot. */
    noLiveFeed: {
      live: null;
      beginSession: () => void;
      endSession: () => void;
      takeSession: () => null;
    };
  } => ({
    place: null,
    open: vi.fn(),
    none: [],
    noLiveFeed: {
      live: null,
      beginSession: () => undefined,
      endSession: () => undefined,
      takeSession: () => null,
    },
  }),
);

vi.mock('@openheaders/ui/workbench/execution-place/useExecutionPlace', () => ({
  useExecutionPlace: () => h.place,
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useRequests', () => ({
  useRequests: () => ({
    collections: h.none,
    collectionTrees: h.none,
    folders: h.none,
    executeGraphqlSubscription: h.open,
  }),
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useScriptPackages', () => ({ useScriptPackages: () => h.none }));

vi.mock('@openheaders/ui/shared/hooks/variables/useVariableResolver', () => ({
  useVariableResolverInputs: () => ({}),
}));

vi.mock('@openheaders/ui/workbench/components/websocket-request-editor/useLiveWsSession', () => ({
  useLiveWsSession: () => h.noLiveFeed,
}));

const TICKS = {
  ...buildEmptyGraphqlRequest({ uid: 'gql00002', path: 'requests/shop-col00001/ticks-gql00002', name: 'Ticks' }),
  url: 'https://api.openheaders.io/graphql',
  query: 'subscription Ticks { ticks { at } }',
};
const TICKS_DRAFT = draftFromGraphqlRequest(TICKS);

const A_SETTLED_SESSION: ExecutedWsSnapshot = {
  outcome: { kind: 'connected' },
  protocol: '',
  extensions: '',
  messages: [],
  droppedMessages: 0,
  close: { code: 1000, reason: '', wasClean: true },
  durationMs: 1200,
};

const UnderAnApp: React.FC<{ children: React.ReactNode }> = ({ children }) => <App>{children}</App>;

/** Mount the subscription's plane on a surface, handed what the server answers the person. */
function plane(facts: ExecutionPlaceFacts, maySendAtServer: boolean) {
  h.place = placeOver(facts, { kind: 'graphql-subscription' });
  return renderHook(
    (answer: { maySendAtServer: boolean }) =>
      useGraphqlSubscriptionPlane({
        entity: TICKS,
        draft: TICKS_DRAFT,
        operationName: undefined,
        sslVerification: true,
        workspaceId: 'ws-shown',
        maySendAtServer: answer.maySendAtServer,
      }),
    { wrapper: UnderAnApp, initialProps: { maySendAtServer } },
  );
}

beforeEach(() => {
  h.open.mockResolvedValue(A_SETTLED_SESSION);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  h.place = null;
});

describe("a GraphQL subscription's plane on a tab its server serves", () => {
  it('opens nothing for a person the server would refuse, whoever calls it', async () => {
    const { result } = plane(aServedTab(false), false);
    expect(result.current.executionPlace.place).toBe('workspace-server');

    await act(() => result.current.handleSubscribe());

    expect(h.open).not.toHaveBeenCalled();
    expect(result.current.inFlight).toBe(false);
    expect(result.current.snapshot).toBeNull();
  });

  it('opens the subscription for a person the server answers', async () => {
    const { result } = plane(aServedTab(true), true);
    expect(result.current.executionPlace.place).toBe('workspace-server');

    await act(() => result.current.handleSubscribe());

    expect(h.open).toHaveBeenCalledTimes(1);
    expect(result.current.snapshot).toBe(A_SETTLED_SESSION);
  });

  it('stops opening when the role is taken while the tab is open, and opens again when it is given back', async () => {
    const { result, rerender } = plane(aServedTab(true), true);

    rerender({ maySendAtServer: false });
    await act(() => result.current.handleSubscribe());
    expect(h.open).not.toHaveBeenCalled();

    rerender({ maySendAtServer: true });
    await act(() => result.current.handleSubscribe());
    expect(h.open).toHaveBeenCalledTimes(1);
  });
});

describe("a GraphQL subscription's plane on a browser surface", () => {
  it('opens for a person the workspace’s server would refuse: the device sends for them', async () => {
    const { result } = plane(aBrowserWithAServer(false), false);
    expect(result.current.executionPlace.place).not.toBe('workspace-server');

    await act(() => result.current.handleSubscribe());

    expect(h.open).toHaveBeenCalledTimes(1);
    expect(result.current.snapshot).toBe(A_SETTLED_SESSION);
  });
});
