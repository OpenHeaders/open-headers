/**
 * The sample collection's landing — one press against a real engine:
 * the mock is made with the collection, `baseUrl` holds the address the
 * mock was given, and the secret the sign-in sends reaches the vault only
 * where the press is told the vault holds none of its name.
 */

import { WORKSPACE_ACTS } from '@openheaders/core/identity';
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

import { getTranslator } from '@openheaders/i18n';
import { getMockSyncMirrorForWorkspace } from '@openheaders/ui/context/mirrors/mock-sync-mirror';
import { type AddedSampleCollection, addSampleCollection } from '@openheaders/ui/workbench/add-sample-collection';
import { buildSampleCollectionPlan, sampleMockBaseUrl } from '@openheaders/ui/workbench/sample-collection';
import { connectPageToEngine, type PageOverEngine } from '../helpers/page-over-engine';

let page: PageOverEngine;
let workspaces = 0;

beforeEach(async () => {
  workspaces += 1;
  page = await connectPageToEngine(bridge, `ws-sample-landing-${workspaces}`);
  page.seat(WORKSPACE_ACTS);
});

afterEach(() => {
  page.disconnect();
});

async function press(name: string, withApiKey: boolean): Promise<AddedSampleCollection> {
  const added = await addSampleCollection({
    plan: buildSampleCollectionPlan(getTranslator('en')),
    name,
    withWorkflow: true,
    withApiKey,
    mayAdd: true,
    workspaceId: page.workspaceId,
    surfaceId: page.writeOptions().surfaceId,
  });
  if (added === null) throw new Error('the collection did not land');
  return added;
}

/** Everything the page sent since the last `forget`, as one text. */
function sentText(): string {
  return JSON.stringify(page.sent.map((sent) => sent.batch));
}

function portOf(added: AddedSampleCollection): number {
  const mock = getMockSyncMirrorForWorkspace(page.workspaceId).getMockMirror(added.mock?.uid ?? '')?.mock;
  if (mock === undefined) throw new Error('the mock is not in the mirror');
  return mock.port;
}

describe('the sample collection, landed', () => {
  it('comes with its mock, named like it, and dials the address the mock was given', async () => {
    const added = await press('Sample', true);

    expect(added.failed).toBe(0);
    expect(page.sent.every((sent) => sent.applied)).toBe(true);
    expect(added.mock?.name).toBe('Sample');
    const mock = getMockSyncMirrorForWorkspace(page.workspaceId).getMockMirror(added.mock?.uid ?? '')?.mock;
    expect(mock?.routes).toHaveLength(3);

    expect(sentText()).toContain(`"value":"${sampleMockBaseUrl(portOf(added))}"`);
    expect(sentText()).not.toContain('localhost:3000');
  });

  it('adds the secret the sign-in sends where the vault holds none of its name', async () => {
    const plan = buildSampleCollectionPlan(getTranslator('en'));
    const added = await press('Sample', true);

    expect(added.apiKeyAdded).toBe(true);
    expect(sentText()).toContain(`"name":"${plan.apiKey.name}"`);
    expect(sentText()).toContain(plan.apiKey.value);
  });

  it('leaves a vault that holds the secret as it is', async () => {
    const plan = buildSampleCollectionPlan(getTranslator('en'));
    const added = await press('Sample', false);

    expect(added.failed).toBe(0);
    expect(added.apiKeyAdded).toBe(false);
    expect(sentText()).not.toContain(plan.apiKey.value);
  });

  it('gives a second copy a mock and an address of its own', async () => {
    const first = await press('Sample', true);
    page.forget();
    const second = await press('Sample (2)', false);

    expect(second.failed).toBe(0);
    expect(second.mock?.name).toBe('Sample (2)');
    expect(portOf(second)).not.toBe(portOf(first));
    expect(sentText()).toContain(`"value":"${sampleMockBaseUrl(portOf(second))}"`);
    expect(sentText()).not.toContain(`"value":"${sampleMockBaseUrl(portOf(first))}"`);
  });
});
