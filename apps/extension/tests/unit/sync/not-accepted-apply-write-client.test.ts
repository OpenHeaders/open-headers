/**
 * Renderer-side client for a person's Apply again of "Not accepted"
 * entries. We verify:
 *   - the page names items to its host and sends none of their writes
 *   - the host's outcomes are handed back as told
 *   - nothing named calls nothing
 *   - a call that does not reach the host answers every item as not
 *     applied
 */

import { type NotAcceptedEntry, REQUEST_ENTITY_TYPE, RULE_ENTITY_TYPE } from '@openheaders/core/sync';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockCall } = vi.hoisted(() => ({ mockCall: vi.fn() }));

vi.mock('@openheaders/core/bridge', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/core/bridge')>()),
  hostBridge: {
    call: mockCall,
    subscribe: vi.fn(() => () => undefined),
    broadcast: vi.fn(),
    presence: vi.fn(),
  },
}));

import { applyNotAcceptedAgain } from '@openheaders/ui/shared/sync/not-accepted-apply-write-client';

const JOHN = '01900000-0000-7000-8000-0000000000e1';

/** An entry as the page's mirror holds it, its refused write with it. */
const entry = (itemType: string, itemId: string): NotAcceptedEntry => ({
  itemType,
  itemId,
  name: 'Log in',
  writes: [
    {
      mutationId: `m-${itemId}`,
      hlc: { physicalMs: 1_000, logical: 0, nodeId: 'workbench-john' },
      origin: { surfaceId: 'workbench', deviceId: 'device-john', userId: JOHN },
      workspaceId: 'ws-1',
      orgId: 'org-test',
      mutatorVersion: 1,
      body: { kind: 'setField', type: itemType, id: itemId, path: 'name', value: 'Sign in' },
    },
  ],
  refusedAt: 1_800_000_000_000,
});

const LOGIN = entry(REQUEST_ENTITY_TYPE, 'req-login');
const TEAM_HEADER = entry(RULE_ENTITY_TYPE, 'rule-team-header');

beforeEach(() => {
  mockCall.mockReset();
});

describe('applyNotAcceptedAgain', () => {
  it('names each item to the host, with the workspace, and sends none of the writes', async () => {
    mockCall.mockResolvedValue({ outcomes: [] });

    await applyNotAcceptedAgain('ws-1', [LOGIN, TEAM_HEADER]);

    expect(mockCall.mock.calls).toEqual([
      [
        'oh.sync.applyNotAcceptedAgain',
        {
          workspaceId: 'ws-1',
          items: [
            { itemType: REQUEST_ENTITY_TYPE, itemId: 'req-login' },
            { itemType: RULE_ENTITY_TYPE, itemId: 'rule-team-header' },
          ],
        },
      ],
    ]);
  });

  it("hands back the host's outcomes as told", async () => {
    const outcomes = [
      { itemType: RULE_ENTITY_TYPE, itemId: 'rule-team-header', applied: false, reason: 'deleted-since' },
      { itemType: REQUEST_ENTITY_TYPE, itemId: 'req-login', applied: true },
    ];
    mockCall.mockResolvedValue({ outcomes });

    expect(await applyNotAcceptedAgain('ws-1', [LOGIN, TEAM_HEADER])).toEqual(outcomes);
  });

  it('calls nothing where nothing is named', async () => {
    expect(await applyNotAcceptedAgain('ws-1', [])).toEqual([]);
    expect(mockCall).not.toHaveBeenCalled();
  });

  it('answers every item as not applied where the call does not reach the host', async () => {
    mockCall.mockRejectedValue(new Error('the host went away'));

    expect(await applyNotAcceptedAgain('ws-1', [LOGIN, TEAM_HEADER])).toEqual([
      { itemType: REQUEST_ENTITY_TYPE, itemId: 'req-login', applied: false, reason: 'not-applied' },
      { itemType: RULE_ENTITY_TYPE, itemId: 'rule-team-header', applied: false, reason: 'not-applied' },
    ]);
  });
});
