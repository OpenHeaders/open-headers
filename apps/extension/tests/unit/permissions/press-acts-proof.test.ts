/**
 * The press table held to the batch each press really sends.
 *
 * Every row of `PRESS_ACTS` is pressed through its own write client on a
 * page whose bridge reaches a real engine. The things the press needs are
 * made first by a person who holds every act; the press itself is made by
 * a person who holds exactly the row's acts and the read.
 *
 * Pins, a row:
 *   - what core's mapping says the press's batches ask is the row, no act
 *     more and none fewer;
 *   - the engine's gate takes every one of them from a person who holds
 *     exactly the row and the read.
 */

import { actsOfBatch, type PriorOfWrite, WORKSPACE_ACTS, type WorkspaceAct } from '@openheaders/core/identity';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { bridge } = vi.hoisted(() => ({
  bridge: {
    route: (_type: string, _payload: unknown): Promise<unknown> => Promise.reject(new Error('no engine is connected')),
    subscribers: new Map<string, Array<(payload: unknown) => void>>(),
  },
}));

vi.mock('@openheaders/core/bridge', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/core/bridge')>()),
  hostBridge: {
    call: (type: string, payload?: unknown) => bridge.route(type, payload),
    subscribe: (type: string, handler: (payload: unknown) => void) => {
      bridge.subscribers.set(type, [...(bridge.subscribers.get(type) ?? []), handler]);
      return () => {
        bridge.subscribers.set(
          type,
          (bridge.subscribers.get(type) ?? []).filter((h) => h !== handler),
        );
      };
    },
    broadcast: vi.fn(),
    presence: vi.fn(),
  },
}));

vi.mock('@utils/logger', () => ({
  logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { PRESS_ACTS, type Press } from '@openheaders/ui/shared/permissions/press-acts';
import { connectPageToEngine, type PageOverEngine } from '../../helpers/page-over-engine';
import { LIST_PROOFS } from '../../helpers/press-proofs/lists';
import type { Proof } from '../../helpers/press-proofs/proof';
import { REQUEST_PROOFS } from '../../helpers/press-proofs/requests';
import { RULE_PROOFS } from '../../helpers/press-proofs/rules';
import { TEMPLATE_PROOFS } from '../../helpers/press-proofs/templates';

/** Every row of the table has its proof: a row added without one does not compile. */
const PROOFS: Record<Press, Proof> = { ...RULE_PROOFS, ...TEMPLATE_PROOFS, ...REQUEST_PROOFS, ...LIST_PROOFS };

let page: PageOverEngine;
let workspaces = 0;

/** The gate judged every batch before it landed: no set member is held ahead of the write that names it. */
const NOTHING_HELD_BEFORE: PriorOfWrite = { setMember: () => undefined };

const READ: WorkspaceAct = 'workspace:read';

beforeEach(async () => {
  workspaces += 1;
  page = await connectPageToEngine(bridge, `ws-press-${workspaces}`);
});

afterEach(() => {
  page.disconnect();
});

/** Make what the press stands on as who holds everything, then press as who holds `acts`. */
async function pressAs(press: Press, acts: readonly WorkspaceAct[]): Promise<void> {
  page.seat(WORKSPACE_ACTS);
  const pressIt = await PROOFS[press](page);
  page.forget();
  page.seat(acts);
  await pressIt();
}

const PRESSES = Object.keys(PROOFS) as Press[];

describe('what the batches of a press ask is its row, no act more and none fewer', () => {
  it.each(PRESSES)('%s', async (press) => {
    await pressAs(press, WORKSPACE_ACTS);

    expect(page.sent.length).toBeGreaterThan(0);
    const asked = actsOfBatch(
      page.sent.flatMap((sent) => sent.batch.mutations),
      NOTHING_HELD_BEFORE,
    );
    expect(asked.operatorAlone).toBe(false);
    expect(asked.serverAlone).toBe(false);
    expect([...new Set(asked.asked.map((ask) => ask.act))].sort()).toEqual([...PRESS_ACTS[press]].sort());
  });
});

describe("the engine's gate takes a press from who holds exactly its row", () => {
  it.each(PRESSES)('%s', async (press) => {
    await pressAs(press, [READ, ...PRESS_ACTS[press]]);

    expect(page.sent.length).toBeGreaterThan(0);
    expect(page.sent.filter((sent) => !sent.applied).map((sent) => sent.response)).toEqual([]);
  });
});
