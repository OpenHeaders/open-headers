/**
 * A page session's scope takes a hook's write — the WebSocket and the
 * MQTT page-session factories over the renderer's own resolver: a
 * workspace variable a hook wrote is put into the layer the Connect's
 * templates, the published script scope's reads and its row lookup all
 * go through, by either door (the session's write half, the script
 * scope's), and the renderer's own list is never edited.
 */

import type { MqttRequest, Variable, WorkspaceVariables } from '@openheaders/core/types';
import type { UnresolvedReferences } from '@openheaders/core/variables';
import type { RendererResolverInputs } from '@openheaders/ui/shared/hooks/variables/useVariableResolver';
import { makeMqttPageResolutionFactory } from '@openheaders/ui/workbench/components/mqtt-request-editor/mqtt-page-session';
import type { RequestAncestryInputs } from '@openheaders/ui/workbench/components/request-container/ancestry';
import { makeWsPageResolutionFactory } from '@openheaders/ui/workbench/components/websocket-request-editor/ws-page-session';
import { describe, expect, it } from 'vitest';

const NO_ANCESTRY: RequestAncestryInputs = { collectionTrees: [], collections: [], folders: [] };

function inputsWith(workspaceVariables: WorkspaceVariables): RendererResolverInputs {
  return {
    vault: { schemaVersion: 5, secrets: [] },
    environments: [
      {
        schemaVersion: 5,
        uid: 'env00001',
        name: 'Staging',
        variables: [{ uid: 'var00002', name: 'HOST', value: 'staging.openheaders.io', type: 'default' }],
      },
    ],
    activeEnvironmentId: 'env00001',
    defaultEnvironmentId: null,
    workspaceVariables,
    collections: { ruleCollections: [], requestCollections: [], templateCollections: [] },
    files: [],
    liveRegistry: new Map(),
    liveNamesWithoutValue: new Set(),
  };
}

const MQTT_REQUEST: MqttRequest = {
  schemaVersion: 5,
  uid: 'mqrq0001',
  path: 'requests/lighting-mqrq0001',
  name: 'Lighting',
  url: 'mqtt://broker.openheaders.io:1883',
  topic: 'streetlights/1/lumens',
  payload: '',
  topics: [],
  savedMessages: [],
  userProperties: [],
};

const TOKEN: Variable = { uid: 'var00009', name: 'token', value: 'set-by-hook', type: 'default' };

interface SessionScopeUnderTest {
  resolve(template: string, unresolved: UnresolvedReferences): string;
  takeWorkspaceVariable(variable: Variable): void;
  scripts: {
    resolveVariable(name: string): string | null;
    findWorkspaceVariable(name: string): Variable | undefined;
    takeWorkspaceVariable(variable: Variable): void;
  };
}

/** The device's word on the leaf: trusted — these sessions run their hooks. */
const notHeld = async (): Promise<boolean> => false;

const factories: Array<[string, (inputs: RendererResolverInputs) => Promise<SessionScopeUnderTest>]> = [
  ['WebSocket', (inputs) => makeWsPageResolutionFactory(inputs, NO_ANCESTRY, 'ws1')({ uid: 'wsr00001' }, notHeld)],
  ['MQTT', (inputs) => makeMqttPageResolutionFactory(inputs, NO_ANCESTRY, 'ws1')(MQTT_REQUEST, notHeld)],
];

describe.each(factories)('a %s page session', (_family, sessionScope) => {
  it("takes a hook's write into the layer its templates and its script scope read", async () => {
    const mirrored: WorkspaceVariables = {
      schemaVersion: 5,
      variables: [{ uid: 'var00001', name: 'region', value: 'eu', type: 'default' }],
    };
    const rows = mirrored.variables;
    const scope = await sessionScope(inputsWith(mirrored));
    const before: UnresolvedReferences = new Map();
    expect(scope.resolve('Bearer {{token}}', before)).toBe('Bearer {{token}}');
    expect(scope.scripts.resolveVariable('token')).toBeNull();
    expect(scope.scripts.findWorkspaceVariable('token')).toBeUndefined();

    scope.takeWorkspaceVariable(TOKEN);
    const after: UnresolvedReferences = new Map();
    expect(scope.resolve('Bearer {{token}}', after)).toBe('Bearer set-by-hook');
    expect(after.size).toBe(0);
    expect(scope.scripts.resolveVariable('token')).toBe('set-by-hook');
    expect(scope.scripts.findWorkspaceVariable('token')).toEqual(TOKEN);
    // The renderer's own list is not this session's to edit.
    expect(mirrored.variables).toBe(rows);
    expect(rows).toHaveLength(1);
  });

  it('the script scope takes a row by its own door, an existing row replaced under its uid', async () => {
    const scope = await sessionScope(
      inputsWith({
        schemaVersion: 5,
        variables: [{ uid: 'var00001', name: 'region', value: 'eu', type: 'default' }],
      }),
    );
    scope.scripts.takeWorkspaceVariable({ uid: 'var00001', name: 'region', value: 'us', type: 'default' });
    expect(scope.resolve('{{region}}', new Map())).toBe('us');
    expect(scope.scripts.findWorkspaceVariable('region')?.value).toBe('us');
  });

  it("an environment's variable of the written name still answers first", async () => {
    const scope = await sessionScope(inputsWith({ schemaVersion: 5, variables: [] }));
    scope.takeWorkspaceVariable({ uid: 'var00010', name: 'HOST', value: 'written.openheaders.io', type: 'default' });
    expect(scope.scripts.resolveVariable('HOST')).toBe('staging.openheaders.io');
    expect(scope.scripts.resolveVariable('workspace.HOST')).toBe('written.openheaders.io');
  });
});
