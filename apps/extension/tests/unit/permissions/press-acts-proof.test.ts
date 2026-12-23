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
 *
 * A press reached by another road — a spec made from an imported file,
 * a rule made by the DevTools panel's create chain — is held to the same
 * row by the same two pins. The one write of a
 * variable card that has no row, a secret of the Vault, is held to
 * asking no act.
 *
 * Three rows no page's write client sends. A workflow's run: its proof
 * sends, as a person's, the two writes the host that ran it makes when
 * the run ends (`press-proofs/workflow-runs`). An access token got or
 * refreshed: the token the host sets when the exchange ends
 * (`press-proofs/tokens`).
 *
 * One row sends nothing, a Stop: its control's call is the host's, no
 * channel of the engine, and no batch follows it. The row has no batch
 * to be held to; the pin is that none is sent.
 */

import { WORKSPACE_ACTS, type WorkspaceAct } from '@openheaders/core/identity';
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
import { CERTIFICATE_PROOFS } from '../../helpers/press-proofs/certificates';
import { FALLBACK_ORDER_PROOFS } from '../../helpers/press-proofs/fallback-order';
import { FILE_PROOFS } from '../../helpers/press-proofs/files';
import { IMPORT_PROOFS } from '../../helpers/press-proofs/imports';
import { LIST_PROOFS, SPEC_IMPORT_ROADS } from '../../helpers/press-proofs/lists';
import { PANEL_ROADS } from '../../helpers/press-proofs/panel';
import {
  type OtherRoad,
  PRESSES_THAT_SEND_NOTHING,
  type PressThatSends,
  type Proof,
} from '../../helpers/press-proofs/proof';
import { REQUEST_PROOFS } from '../../helpers/press-proofs/requests';
import { RULE_PROOFS } from '../../helpers/press-proofs/rules';
import { SCRIPT_PACKAGE_PROOFS } from '../../helpers/press-proofs/script-packages';
import { TEMPLATE_PROOFS } from '../../helpers/press-proofs/templates';
import { TOKEN_PROOFS } from '../../helpers/press-proofs/tokens';
import { VARIABLE_PROOFS, VAULT_SECRET_SAVE } from '../../helpers/press-proofs/variables';
import { WORKFLOW_RUN_PROOFS, WORKFLOW_STOP_CALLS } from '../../helpers/press-proofs/workflow-runs';
import { WORKSPACE_PROOFS, WORKSPACE_ROADS } from '../../helpers/press-proofs/workspaces';

/** Every row of the table that sends has its proof: a row added without one does not compile. */
const PROOFS: Record<PressThatSends, Proof> = {
  ...RULE_PROOFS,
  ...TEMPLATE_PROOFS,
  ...REQUEST_PROOFS,
  ...LIST_PROOFS,
  ...SCRIPT_PACKAGE_PROOFS,
  ...CERTIFICATE_PROOFS,
  ...FILE_PROOFS,
  ...FALLBACK_ORDER_PROOFS,
  ...WORKSPACE_PROOFS,
  ...VARIABLE_PROOFS,
  ...WORKFLOW_RUN_PROOFS,
  ...TOKEN_PROOFS,
  ...IMPORT_PROOFS,
};

const OTHER_ROADS: readonly OtherRoad[] = [...SPEC_IMPORT_ROADS, ...WORKSPACE_ROADS, ...PANEL_ROADS];

let page: PageOverEngine;
let workspaces = 0;

const READ: WorkspaceAct = 'workspace:read';

beforeEach(async () => {
  workspaces += 1;
  page = await connectPageToEngine(bridge, `ws-press-${workspaces}`);
});

afterEach(() => {
  page.disconnect();
});

/** Make what the press stands on as who holds everything, then press as who holds `acts`. */
async function pressAs(proof: Proof, acts: readonly WorkspaceAct[]): Promise<void> {
  page.seat(WORKSPACE_ACTS);
  const pressIt = await proof(page);
  page.forget();
  page.seat(acts);
  await pressIt();
}

/**
 * The acts core's mapping says the batches just sent ask, each once, in order — each batch judged on what
 * the engine held as it arrived, so a member rewritten is not taken for one made.
 */
function askedOfWhatWasSent() {
  expect(page.sent.length).toBeGreaterThan(0);
  for (const { asks } of page.sent) {
    expect(asks.operatorAlone).toBe(false);
    expect(asks.serverAlone).toBe(false);
  }
  return [...new Set(page.sent.flatMap((sent) => sent.asks.asked.map((ask) => ask.act)))].sort();
}

/** The answers of the engine's gate that turned a batch just sent away. */
function turnedAway(): unknown[] {
  expect(page.sent.length).toBeGreaterThan(0);
  return page.sent.filter((sent) => !sent.applied).map((sent) => sent.response);
}

const PRESSES = Object.keys(PROOFS) as PressThatSends[];

describe('what the batches of a press ask is its row, no act more and none fewer', () => {
  it.each(PRESSES)('%s', async (press) => {
    await pressAs(PROOFS[press], WORKSPACE_ACTS);

    expect(askedOfWhatWasSent()).toEqual([...PRESS_ACTS[press]].sort());
  });
});

describe("the engine's gate takes a press from who holds exactly its row", () => {
  it.each(PRESSES)('%s', async (press) => {
    await pressAs(PROOFS[press], [READ, ...PRESS_ACTS[press]]);

    expect(turnedAway()).toEqual([]);
  });
});

describe('a press reached by another road asks the same row, and the gate takes it the same', () => {
  it.each(OTHER_ROADS)('$press: $road', async ({ press, proof }) => {
    await pressAs(proof, WORKSPACE_ACTS);

    expect(askedOfWhatWasSent()).toEqual([...PRESS_ACTS[press]].sort());
  });

  it.each(OTHER_ROADS)('$press, by who holds exactly its row: $road', async ({ press, proof }) => {
    await pressAs(proof, [READ, ...PRESS_ACTS[press]]);

    expect(turnedAway()).toEqual([]);
  });
});

describe('a press that sends nothing', () => {
  it.each(PRESSES_THAT_SEND_NOTHING)(
    '%s: its call is no channel of the engine, and no batch is sent',
    async (press) => {
      page.seat([READ, ...PRESS_ACTS[press]]);

      await expect(WORKFLOW_STOP_CALLS[press]()).rejects.toThrow('is not a channel the engine answers');
      expect(page.sent).toEqual([]);
    },
  );
});

describe('a secret of the Vault has no row', () => {
  it('asks no act, and the gate takes it from who only reads', async () => {
    await pressAs(VAULT_SECRET_SAVE, [READ]);

    expect(askedOfWhatWasSent()).toEqual([]);
    expect(turnedAway()).toEqual([]);
  });
});
