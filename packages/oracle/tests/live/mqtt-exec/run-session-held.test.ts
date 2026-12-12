/**
 * The MQTT adapter behind the session port, on a request this device
 * holds back (trust at arrival) — over the REAL executor and the real
 * resolver, against the scripted transport: what the session went without
 * rides its answer to the run — ready, never ready, and each `send` — and
 * a session that is not held says nothing of a hold.
 */

import type { ArrivalTrustRecord } from '@openheaders/core/arrival-trust';
import { decodeMqttPacket, encodeMqttPacket, MQTT_PROTOCOL_VERSIONS, type MqttPacket } from '@openheaders/core/mqtt';
import type { ListenWorkflowStep, MqttRequest, SendWorkflowStep, Vault } from '@openheaders/core/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { treeOracleFrom } from '../request-exec/tree-oracle';

const NOTHING: ArrivalTrustRecord = { workspaceHeld: false, heldCollections: [] };
const WORKSPACE: ArrivalTrustRecord = { workspaceHeld: true, heldCollections: [] };
const arrivalTrust = vi.fn<() => Promise<ArrivalTrustRecord>>(async () => WORKSPACE);
vi.mock('../../../src/entity/arrival-trust-store', () => ({
  readArrivalTrust: () => arrivalTrust(),
}));

const SECRETS: Vault = {
  schemaVersion: 5,
  secrets: [{ uid: 'sec00001', kind: 'string', name: 'api_key', value: 'k-john-doe' }],
};
vi.mock('../../../src/entity/environment-store', () => ({
  getActiveEnvironmentId: () => null,
  getDefaultEnvironmentId: () => null,
  getActiveEnvironmentIdForWorkspace: async () => null,
  getDefaultEnvironmentIdForWorkspace: async () => null,
  getEnvironments: () => [],
  getEnvironmentsForWorkspace: () => [],
  getVault: () => SECRETS,
  getVaultForWorkspace: () => SECRETS,
  getWorkspaceVariables: () => ({ schemaVersion: 5, variables: [] }),
  getWorkspaceVariablesForWorkspace: () => ({ schemaVersion: 5, variables: [] }),
}));
vi.mock('../../../src/entity/request-store', () => ({
  getRequest: () => null,
  getRequestInWorkspace: () => null,
  getRequestCollections: () => [],
  getRequestCollectionsForWorkspace: () => [],
  getRequestFolders: () => [],
  getRequestFoldersForWorkspace: () => [],
}));
vi.mock('../../../src/sync/service/accessors', () => ({
  getOracleForCurrentWorkspace: () => treeOracleFrom([], []).oracle,
  getOracleForWorkspace: () => treeOracleFrom([], []).oracle,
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
vi.mock('../../../src/rule-engine/variables-resolver', () => ({
  getLiveRegistrySnapshot: () => new Map(),
  getLiveRegistrySnapshotForWorkspace: () => new Map(),
}));
vi.mock('../../../src/entity/totp-cooldown-store', () => ({
  checkCooldown: () => ({ inCooldown: false }),
  recordUsage: () => {},
}));
vi.mock('../../../src/workspace/extension-workspace-store', () => ({
  getActiveWorkspaceId: () => 'ws-devices',
  peekActiveWorkspaceId: () => 'ws-devices',
}));
vi.mock('../../../src/entity/trusted-roots-store', () => ({
  getTrustedRootPemsForWorkspace: () => [],
}));
vi.mock('../../../src/entity/device-trust-store', () => ({
  getDeviceTrustPems: () => [],
}));

import type { SessionOpenResult } from '@openheaders/core/live';
import type { ScriptExecutionResult } from '@openheaders/core/scripts';
import { createMqttRunSessionHost, type MqttRunSessionHostOptions } from '../../../src/live/mqtt-exec/run-session';
import type { MqttByteTransport, MqttStreamCallbacks } from '../../../src/live/mqtt-exec/transport';
import type { SessionScriptHost } from '../../../src/live/request-exec/script-hooks';
import { HELD_REFERENCE_HINT } from '../../../src/live/request-exec/unresolved-references';

const PROBE: MqttRequest = {
  schemaVersion: 5,
  uid: 'mqttreq1',
  path: 'requests/devices-col1/probe-mqttreq1',
  name: 'Probe MQTT',
  url: 'mqtt://broker.openheaders.io:1883',
  clientId: 'probe-1',
  topic: '',
  payload: '',
  topics: [{ uid: 'row00001', topicFilter: 'devices/dev-1/#' }],
  savedMessages: [
    {
      uid: 'msgname1',
      name: 'Set name',
      topic: 'devices/dev-1/name',
      payload: '{"key":"{{vault.api_key}}"}',
      format: 'json',
      qos: 1,
    },
  ],
  userProperties: [],
};

const KEYED: MqttRequest = { ...PROBE, auth: { type: 'basic', username: 'probe', password: '{{vault.api_key}}' } };

const SCRIPTED: MqttRequest = {
  ...PROBE,
  scripts: { 'mqtt-before-connect': 'sign();', 'mqtt-on-message': 'check();' },
};

const LISTEN: ListenWorkflowStep = {
  uid: 'stplistn',
  id: 'probe',
  action: 'listen',
  sessionRequestUid: 'mqttreq1',
  timeoutMs: 10_000,
  captures: [],
};

const SEND: SendWorkflowStep = {
  uid: 'stpsend0',
  id: 'rename',
  action: 'send',
  on: 'probe',
  messageUid: 'msgname1',
  captures: [],
};

const CONTEXT = { workflowUid: 'wfdevice', workspaceId: 'ws-devices', environmentId: null };

const TAKEN = [{ reference: 'vault.api_key', hint: HELD_REFERENCE_HINT, kind: 'held' }];

const settleTick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

function scriptedTransport() {
  const version = MQTT_PROTOCOL_VERSIONS.v5;
  let seenCallbacks: MqttStreamCallbacks | null = null;
  const written: MqttPacket[] = [];
  const transport: MqttByteTransport = {
    connect(_request, callbacks, signal) {
      seenCallbacks = callbacks;
      let ended = false;
      const finish = (): void => {
        if (ended) return;
        ended = true;
        queueMicrotask(() => callbacks.onEnd());
      };
      signal?.addEventListener('abort', finish);
      return {
        write: (bytes) => {
          const decoded = decodeMqttPacket(bytes, version);
          if (!decoded.ok) throw new Error(`client wrote a malformed packet: ${decoded.error}`);
          written.push(decoded.packet);
        },
        end: finish,
      };
    },
  };
  const callbacks = (): MqttStreamCallbacks => {
    if (seenCallbacks === null) throw new Error('connect never reached the transport');
    return seenCallbacks;
  };
  return {
    transport,
    written,
    establish: () => callbacks().onConnect(),
    push: (packet: MqttPacket) => {
      const encoded = encodeMqttPacket(packet, version);
      if (!encoded.ok) throw new Error(`broker packet did not encode: ${encoded.error}`);
      callbacks().onData(encoded.bytes);
    },
  };
}

/** A script host that runs nothing wrong and says which sources it was handed. */
function scriptHost() {
  const sources: string[] = [];
  const ran: ScriptExecutionResult = {
    executionId: 'e',
    succeeded: true,
    assertions: [],
    consoleLog: [],
    durationMs: 1,
  };
  const host: SessionScriptHost = {
    mode: 'safe',
    run: async (input) => {
      sources.push(input.source);
      return ran;
    },
    endSession: () => {},
  };
  return { host, sources };
}

/** A `listen` being opened: the socket is up and the CONNECT written, the broker has not answered. */
async function opening(request: MqttRequest, step: ListenWorkflowStep, over: Partial<MqttRunSessionHostOptions> = {}) {
  const rig = scriptedTransport();
  const host = createMqttRunSessionHost({
    workspaceId: 'ws-devices',
    environmentId: null,
    transport: rig.transport,
    findRequest: (uid) => (uid === request.uid ? request : null),
    ...over,
  });
  const opened = host.open(step, {
    stepCaptures: new Map(),
    context: CONTEXT,
    signal: new AbortController().signal,
    onMessage: () => {},
    onEnded: () => {},
  });
  await settleTick();
  rig.establish();
  /** The broker accepts the connection and grants the open-time SUBSCRIBE. */
  const accept = (): void => {
    rig.push({ type: 'connack', sessionPresent: false, reasonCode: 0 });
    const subscribe = rig.written.at(-1);
    if (subscribe?.type !== 'subscribe') throw new Error('expected the open-time SUBSCRIBE');
    rig.push({ type: 'suback', packetId: subscribe.packetId, reasonCodes: [0] });
  };
  const password = (): string | null => {
    const connect = rig.written[0];
    if (connect?.type !== 'connect') throw new Error('expected CONNECT');
    return connect.password === undefined ? null : new TextDecoder().decode(connect.password);
  };
  const session = async () => {
    const result: SessionOpenResult = await opened;
    if (!result.ok) throw new Error(`not opened: ${result.reason}`);
    return result.session;
  };
  return { rig, opened, accept, password, session };
}

beforeEach(() => {
  arrivalTrust.mockClear();
  arrivalTrust.mockImplementation(async () => WORKSPACE);
});

describe('a listen on an MQTT request this device holds back', () => {
  it('is ready with none of the scripts it asked for run, and says which', async () => {
    const scripts = scriptHost();
    const listen = await opening(
      SCRIPTED,
      { ...LISTEN, runScripts: true },
      { resolveScriptHost: async () => scripts.host },
    );
    listen.accept();

    expect(await listen.opened).toMatchObject({
      ok: true,
      held: {
        heldBack: {
          scripts: [
            { kind: 'mqtt-before-connect', level: 'request', uid: 'mqttreq1', name: 'Probe MQTT' },
            { kind: 'mqtt-on-message', level: 'request', uid: 'mqttreq1', name: 'Probe MQTT' },
          ],
        },
      },
    });
    expect(await (await listen.session()).end()).toEqual({});
    expect(scripts.sources).toEqual([]);
  });

  it('says the secret its connection went as written with', async () => {
    const listen = await opening(KEYED, LISTEN);
    listen.accept();

    expect(listen.password()).toBe('{{vault.api_key}}');
    expect(await listen.opened).toMatchObject({ ok: true, held: { sentAsWritten: TAKEN } });
    await (await listen.session()).end();
  });

  it('says what it went without beside the broker’s refusal when it never opens', async () => {
    const listen = await opening(KEYED, LISTEN);
    listen.rig.push({ type: 'connack', sessionPresent: false, reasonCode: 0x87 });

    expect(await listen.opened).toEqual({
      ok: false,
      reason: 'The broker refused the connection: Not authorized (code 135).',
      held: { sentAsWritten: TAKEN },
    });
  });

  it('says the scripts it did not run beside the broker’s refusal too', async () => {
    const scripts = scriptHost();
    const listen = await opening(
      SCRIPTED,
      { ...LISTEN, runScripts: true },
      { resolveScriptHost: async () => scripts.host },
    );
    listen.rig.push({ type: 'connack', sessionPresent: false, reasonCode: 0x87 });

    expect(await listen.opened).toMatchObject({
      ok: false,
      reason: 'The broker refused the connection: Not authorized (code 135).',
      held: { heldBack: { scripts: [{ kind: 'mqtt-before-connect' }, { kind: 'mqtt-on-message' }] } },
    });
    expect(scripts.sources).toEqual([]);
  });

  it('says nothing of a hold where it went without nothing', async () => {
    const listen = await opening(PROBE, LISTEN);
    listen.accept();

    expect(await listen.opened).not.toHaveProperty('held');
    await (await listen.session()).end();
  });

  it('says the secret a send’s message went as written with', async () => {
    const listen = await opening(PROBE, LISTEN);
    listen.accept();
    const session = await listen.session();

    const sending = session.send(SEND);
    await settleTick();
    const publish = listen.rig.written.at(-1);
    if (publish?.type !== 'publish' || publish.packetId === null) throw new Error('expected a QoS 1 PUBLISH');
    expect(new TextDecoder().decode(publish.payload)).toBe('{"key":"{{vault.api_key}}"}');
    listen.rig.push({ type: 'puback', packetId: publish.packetId, reasonCode: 0 });

    expect(await sending).toMatchObject({
      ok: true,
      message: { body: '{"key":"{{vault.api_key}}"}' },
      held: { sentAsWritten: TAKEN },
    });
    await session.end();
  });

  it('is told of a hold by a realm that hands its own scopes in', async () => {
    const scripts = scriptHost();
    const listen = await opening(
      SCRIPTED,
      { ...LISTEN, runScripts: true },
      {
        workspaceId: null,
        sessionScope: async () => ({ resolution: (template) => template, scriptChain: [], held: { took: () => true } }),
        resolveScriptHost: async () => scripts.host,
      },
    );
    listen.accept();

    const opened = await listen.opened;
    expect(opened.ok && opened.held?.heldBack?.scripts.map((script) => script.kind)).toEqual([
      'mqtt-before-connect',
      'mqtt-on-message',
    ]);
    await (await listen.session()).end();
    expect(scripts.sources).toEqual([]);
    expect(arrivalTrust).not.toHaveBeenCalled();
  });
});

describe('the same session where this device holds nothing back', () => {
  beforeEach(() => {
    arrivalTrust.mockImplementation(async () => NOTHING);
  });

  it('reads its secret, runs its scripts and says nothing of a hold', async () => {
    const scripts = scriptHost();
    const listen = await opening(
      { ...KEYED, scripts: SCRIPTED.scripts },
      { ...LISTEN, runScripts: true },
      { resolveScriptHost: async () => scripts.host },
    );
    listen.accept();

    expect(listen.password()).toBe('k-john-doe');
    expect(await listen.opened).not.toHaveProperty('held');
    const session = await listen.session();

    const sending = session.send(SEND);
    await settleTick();
    const publish = listen.rig.written.at(-1);
    if (publish?.type !== 'publish' || publish.packetId === null) throw new Error('expected a QoS 1 PUBLISH');
    expect(new TextDecoder().decode(publish.payload)).toBe('{"key":"k-john-doe"}');
    listen.rig.push({ type: 'puback', packetId: publish.packetId, reasonCode: 0 });
    expect(await sending).not.toHaveProperty('held');

    await session.end();
    expect(scripts.sources).toEqual(['sign();']);
  });
});
