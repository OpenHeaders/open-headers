/**
 * A run's resolver for a template outside a request — over the REAL
 * resolver with the entity stores mocked: the scopes a workflow has
 * answer, the run's captures are read by reference, a collection's
 * variable is out of reach, and a reference nothing answers throws with
 * its line. On a workspace this device holds back (trust at arrival) the
 * resolver reads nothing the device keeps secret, and a template that
 * names it throws the hold's own error.
 */

import type { ArrivalTrustRecord } from '@openheaders/core/arrival-trust';
import { HeldTemplateError } from '@openheaders/core/live';
import type { Collection, Environment, Vault, WorkspaceVariables } from '@openheaders/core/types';
import type { LiveRegistry } from '@openheaders/core/variables';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const NOTHING: ArrivalTrustRecord = { workspaceHeld: false, heldCollections: [] };
const arrivalTrust = vi.fn<(workspaceId: string) => Promise<ArrivalTrustRecord>>(async () => NOTHING);
vi.mock('../../../src/entity/arrival-trust-store', () => ({
  readArrivalTrust: (workspaceId: string) => arrivalTrust(workspaceId),
}));
const vault = vi.fn<() => Vault>(() => ({ schemaVersion: 5, secrets: [] }));

const wsVars = vi.fn<() => WorkspaceVariables>(() => ({ schemaVersion: 5, variables: [] }));
const environments = vi.fn<() => Environment[]>(() => []);
const requestCollections = vi.fn<() => Collection[]>(() => []);

vi.mock('../../../src/entity/environment-store', () => ({
  getActiveEnvironmentId: () => null,
  getDefaultEnvironmentId: () => null,
  getActiveEnvironmentIdForWorkspace: async () => null,
  getDefaultEnvironmentIdForWorkspace: async () => null,
  getEnvironments: () => environments(),
  getEnvironmentsForWorkspace: () => environments(),
  getVault: () => vault(),
  getVaultForWorkspace: () => vault(),
  getWorkspaceVariables: () => wsVars(),
  getWorkspaceVariablesForWorkspace: () => wsVars(),
}));
vi.mock('../../../src/entity/request-store', () => ({
  getRequestCollections: () => requestCollections(),
  getRequestCollectionsForWorkspace: () => requestCollections(),
}));
vi.mock('../../../src/entity/rule-store', () => ({
  getCollections: () => [],
  getCollectionsForWorkspace: () => [],
}));
vi.mock('../../../src/entity/template-store', () => ({
  getTemplateCollections: () => [],
  getTemplateCollectionsForWorkspace: () => [],
}));
vi.mock('../../../src/entity/files-store', () => ({
  getFileBlob: async () => null,
  listFiles: async () => [],
}));
const liveValues = vi.fn<() => LiveRegistry>(() => new Map());
vi.mock('../../../src/rule-engine/variables-resolver', () => ({
  getLiveRegistrySnapshot: () => liveValues(),
  getLiveRegistrySnapshotForWorkspace: () => liveValues(),
}));

import { createChainTemplateResolver } from '../../../src/live/request-exec/chain-template-resolver';

const CONTEXT = { workflowUid: 'wfdevice', workspaceId: 'ws-devices', environmentId: 'env00001' };

beforeEach(() => {
  arrivalTrust.mockClear();
  arrivalTrust.mockImplementation(async () => NOTHING);
  vault.mockReturnValue({ schemaVersion: 5, secrets: [] });
  wsVars.mockReturnValue({
    schemaVersion: 5,
    variables: [{ uid: 'var00001', name: 'DEVICE', value: 'dev-1', type: 'default' }],
  });
  environments.mockReturnValue([
    {
      schemaVersion: 5,
      uid: 'env00001',
      name: 'Staging',
      variables: [{ uid: 'var00002', name: 'OWNER', value: 'John Doe', type: 'default' }],
    },
  ]);
  requestCollections.mockReturnValue([]);
  liveValues.mockReturnValue(new Map());
});

describe('what the resolver says of a value the scopes mark sensitive', () => {
  beforeEach(() => {
    vault.mockReturnValue({
      schemaVersion: 5,
      secrets: [{ uid: 'sec00001', kind: 'string', name: 'api_key', value: 'k-john-doe' }],
    });
    wsVars.mockReturnValue({
      schemaVersion: 5,
      variables: [
        { uid: 'var00001', name: 'DEVICE', value: 'dev-1', type: 'default' },
        { uid: 'var00004', name: 'API_TOKEN', value: 'ws-john-doe', type: 'secret' },
      ],
    });
    liveValues.mockReturnValue(
      new Map([
        ['session', { value: 'live-john-doe', workflowUid: 'wfdevice' }],
        ['region', { value: 'eu-west', workflowUid: 'wfdevice', isSensitive: false }],
      ]),
    );
  });

  it('says so for a vault entry, a variable marked secret, a live value and a capture of the run', async () => {
    const resolve = createChainTemplateResolver();
    const captures = new Map([['reboot', new Map([['command', 'reboot']])]]);

    expect(await resolve('{{vault.api_key}}', captures, CONTEXT)).toEqual({ value: 'k-john-doe', sensitive: true });
    expect(await resolve('{{API_TOKEN}}', captures, CONTEXT)).toEqual({ value: 'ws-john-doe', sensitive: true });
    expect(await resolve('{{live.session}}', captures, CONTEXT)).toEqual({ value: 'live-john-doe', sensitive: true });
    expect(await resolve('{{step.reboot.command}}', captures, CONTEXT)).toEqual({ value: 'reboot', sensitive: true });
  });

  it('says so for a variable of the run’s environment marked secret', async () => {
    environments.mockReturnValue([
      {
        schemaVersion: 5,
        uid: 'env00001',
        name: 'Staging',
        variables: [{ uid: 'var00005', name: 'OWNER_KEY', value: 'env-john-doe', type: 'secret' }],
      },
    ]);
    const resolve = createChainTemplateResolver();

    expect(await resolve('{{env.OWNER_KEY}}', new Map(), CONTEXT)).toEqual({
      value: 'env-john-doe',
      sensitive: true,
    });
  });

  it('says so where one reference among several is marked', async () => {
    const resolve = createChainTemplateResolver();
    expect(await resolve('{{DEVICE}}:{{vault.api_key}}', new Map(), CONTEXT)).toEqual({
      value: 'dev-1:k-john-doe',
      sensitive: true,
    });
  });

  it('says no for a plain variable and a live value marked plain', async () => {
    const resolve = createChainTemplateResolver();
    expect(await resolve('{{DEVICE}} of {{env.OWNER}} in {{live.region}}', new Map(), CONTEXT)).toEqual({
      value: 'dev-1 of John Doe in eu-west',
      sensitive: false,
    });
  });
});

describe('a run’s resolver for a template outside a request', () => {
  it('resolves over the workspace, the run’s environment and the run’s captures', async () => {
    const resolve = createChainTemplateResolver();
    const captures = new Map([['reboot', new Map([['command', 'reboot']])]]);

    expect((await resolve('devices/{{DEVICE}}/status', captures, CONTEXT)).value).toBe('devices/dev-1/status');
    expect((await resolve('{{env.OWNER}} sent {{step.reboot.command}}', captures, CONTEXT)).value).toBe(
      'John Doe sent reboot',
    );
  });

  it('reads a capture made after its first template', async () => {
    const resolve = createChainTemplateResolver();
    const captures = new Map<string, Map<string, string>>();
    await resolve('{{DEVICE}}', captures, CONTEXT);

    captures.set('rename', new Map([['name', 'n-1']]));

    expect((await resolve('{{step.rename.name}}', captures, CONTEXT)).value).toBe('n-1');
  });

  it('has no collection in reach', async () => {
    requestCollections.mockReturnValue([
      {
        schemaVersion: 5,
        uid: 'rcol0001',
        path: 'requests/devices-rcol0001',
        name: 'Devices',
        variables: [{ uid: 'var00003', name: 'FLEET', value: 'north', type: 'default' }],
        pinnedEnvironmentIds: [],
        defaultEnvironmentId: null,
      },
    ]);
    const resolve = createChainTemplateResolver();

    await expect(resolve('{{FLEET}}', new Map(), CONTEXT)).rejects.toThrow(
      '{{FLEET}}: Not found in vault, environment, collection, or workspace. Define it in one of those scopes.',
    );
  });

  it('throws with the line of every reference nothing answers', async () => {
    const resolve = createChainTemplateResolver();

    await expect(resolve('{{step.reboot.id}} for {{env.MISSING}}', new Map(), CONTEXT)).rejects.toThrow(
      '{{step.reboot.id}}: Step id or capture name not found in this workflow run. Check the workflow step configuration. ' +
        '{{env.MISSING}}: Set this variable in Environments → active environment (or in the default environment as a fallback).',
    );
  });
});

describe('the same resolver on a workspace this device holds back', () => {
  const line = (secrets: number): string =>
    `This device has not trusted this workspace yet: ${secrets} of this device's secrets not read. Trust it in the app, then run again.`;

  beforeEach(() => {
    vault.mockReturnValue({
      schemaVersion: 5,
      secrets: [{ uid: 'sec00001', kind: 'string', name: 'api_key', value: 'k-john-doe' }],
    });
    wsVars.mockReturnValue({
      schemaVersion: 5,
      variables: [
        { uid: 'var00001', name: 'DEVICE', value: 'dev-1', type: 'default' },
        { uid: 'var00004', name: 'API_TOKEN', value: 'ws-john-doe', type: 'secret' },
      ],
    });
    arrivalTrust.mockImplementation(async () => ({ workspaceHeld: true, heldCollections: [] }));
  });

  it('throws the hold’s error for a vault entry and for a variable marked secret, their values unread', async () => {
    const resolve = createChainTemplateResolver();

    const entry = resolve('{{vault.api_key}}', new Map(), CONTEXT);
    await expect(entry).rejects.toBeInstanceOf(HeldTemplateError);
    await expect(entry).rejects.toThrow(line(1));
    await expect(resolve('{{API_TOKEN}} and {{vault.api_key}}', new Map(), CONTEXT)).rejects.toThrow(line(2));
  });

  it('holds back a capture of the run as a held request does', async () => {
    const captures = new Map([['reboot', new Map([['command', 'reboot']])]]);
    await expect(createChainTemplateResolver()('{{step.reboot.command}}', captures, CONTEXT)).rejects.toBeInstanceOf(
      HeldTemplateError,
    );
  });

  it('still resolves what the device does not keep secret', async () => {
    const resolve = createChainTemplateResolver();
    expect(await resolve('devices/{{DEVICE}}/status for {{env.OWNER}}', new Map(), CONTEXT)).toEqual({
      value: 'devices/dev-1/status for John Doe',
      sensitive: false,
    });
  });

  it('leaves a reference nothing answers a plain miss, by its own line', async () => {
    const resolve = createChainTemplateResolver();
    const missed = resolve('{{env.MISSING}}', new Map(), CONTEXT);
    await expect(missed).rejects.not.toBeInstanceOf(HeldTemplateError);
    await expect(missed).rejects.toThrow('{{env.MISSING}}: Set this variable in Environments');
  });

  it('reads the record of the run’s workspace once, with no collection to ask for', async () => {
    const resolve = createChainTemplateResolver();
    await resolve('{{DEVICE}}', new Map(), CONTEXT);
    await resolve('{{DEVICE}}', new Map(), CONTEXT);

    expect(arrivalTrust).toHaveBeenCalledTimes(1);
    expect(arrivalTrust).toHaveBeenCalledWith('ws-devices');
  });

  it('reads the same secrets where the workspace is trusted', async () => {
    arrivalTrust.mockImplementation(async () => NOTHING);
    const captures = new Map([['reboot', new Map([['command', 'reboot']])]]);

    expect(
      await createChainTemplateResolver()('{{vault.api_key}} {{API_TOKEN}} {{step.reboot.command}}', captures, CONTEXT),
    ).toEqual({ value: 'k-john-doe ws-john-doe reboot', sensitive: true });
  });
});
