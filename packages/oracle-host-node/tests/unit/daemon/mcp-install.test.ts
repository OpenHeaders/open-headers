/**
 * The MCP install's switch read — what the activity monitor's MCP row
 * answers from (the activity monitor plan §6, law 4): the same mirrored
 * setting the handler consults for the next request, so the row can
 * never say "on" for an endpoint that would 404. And the switch for
 * other devices as the install hands it to the gate: the one record the
 * peer planes read, by the host's kind, followed at each flip.
 */

import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { clearIdentitySnapshot, ensureSyntheticIdentity, mintDaemonAuthToken } from '@openheaders/core/identity';
import { setHostLogger } from '@openheaders/core/logger';
import { MCP_HTTP_PATH, REMOTE_PEER_EXECUTE_DISABLED_MESSAGE } from '@openheaders/core/protocol';
import { hostStorage, OH, setHostStorage } from '@openheaders/core/storage';
import type { HostKind } from '@openheaders/core/types';
import { logger as consoleLogger } from '@openheaders/core/utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { installMcpServer, type McpServerInstall } from '../../../src/daemon/mcp-install';
import { createPeerExecuteOptIn } from '../../../src/daemon/peer-execute-opt-in';
import { createHostStorageFake } from '../_host-storage-fake';

let install: McpServerInstall | null = null;

beforeEach(() => {
  setHostStorage(createHostStorageFake());
});

afterEach(() => {
  install?.dispose();
  install = null;
});

describe('installMcpServer — the switch as the handler reads it', () => {
  it('is off until the setting is on, and follows each flip without a reinstall', async () => {
    install = await installMcpServer({ serverVersion: '2026.11.0' });
    expect(install.isEnabled()).toBe(false);

    await hostStorage.set(OH.settingsUser, { 'mcp.enabled': true });
    expect(install.isEnabled()).toBe(true);

    await hostStorage.set(OH.settingsUser, { 'mcp.enabled': false });
    expect(install.isEnabled()).toBe(false);
  });

  it('reads a switch that was already on at install', async () => {
    await hostStorage.set(OH.settingsUser, { 'mcp.enabled': true });
    install = await installMcpServer({ serverVersion: '2026.11.0' });
    expect(install.isEnabled()).toBe(true);
  });
});

describe('installMcpServer — a send asked from another device', () => {
  /** What a call is answered once the switch is passed: this rig loads no workspace, and the tool says so. */
  const PAST_THE_SWITCH = 'no active workspace on this host';
  let server: Server | null = null;

  /**
   * A send of a saved request through the install's own endpoint, from
   * an address that reads as another device: asked again at each call,
   * answered in the tool's words.
   */
  async function aSendFromAnotherDevice(hostKind: HostKind): Promise<() => Promise<string>> {
    setHostLogger(consoleLogger);
    await ensureSyntheticIdentity({ hostKind, now: '2026-12-31T00:00:00.000Z' });
    const { secret } = await mintDaemonAuthToken({ label: 'an agent on another machine' });
    await hostStorage.set(OH.settingsUser, { 'mcp.enabled': true, 'mcp.allowExecute': true });
    const installed = await installMcpServer({
      serverVersion: '2026.12.2',
      peerExecute: createPeerExecuteOptIn({ hostKind }),
      resolvePeer: () => '203.0.113.7',
    });
    install = installed;
    const listening = createServer((req, res) => {
      if (!installed.handler(req, res)) res.end();
    });
    server = listening;
    await new Promise<void>((resolve) => listening.listen(0, '127.0.0.1', resolve));
    const { port } = listening.address() as AddressInfo;
    return async () => {
      const response = await fetch(`http://127.0.0.1:${port}${MCP_HTTP_PATH}`, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${secret}`,
          'content-type': 'application/json',
          accept: 'application/json, text/event-stream',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'tools/call',
          params: { name: 'requests_send', arguments: { uid: 'req-openheaders-io' } },
        }),
      });
      const body = (await response.json()) as {
        result?: { content: Array<{ text: string }> };
        error?: { message: string };
      };
      if (body.result === undefined) throw new Error(`HTTP ${response.status}: ${body.error?.message ?? 'no result'}`);
      return body.result.content[0].text;
    };
  }

  afterEach(async () => {
    const listening = server;
    server = null;
    if (listening !== null) await new Promise<void>((resolve) => listening.close(() => resolve()));
    clearIdentitySnapshot();
  });

  it('is refused on a desktop app until its switch for other devices is on, and follows the flip without a reinstall', async () => {
    const answer = await aSendFromAnotherDevice('desktop');
    expect(await answer()).toBe(REMOTE_PEER_EXECUTE_DISABLED_MESSAGE);

    await createPeerExecuteOptIn({ hostKind: 'desktop' }).setRemote(true);
    expect(await answer()).toContain(PAST_THE_SWITCH);
  });

  it('is sent by a server until its switch for other devices is off', async () => {
    const answer = await aSendFromAnotherDevice('daemon');
    expect(await answer()).toContain(PAST_THE_SWITCH);

    await createPeerExecuteOptIn({ hostKind: 'daemon' }).setRemote(false);
    expect(await answer()).toBe(REMOTE_PEER_EXECUTE_DISABLED_MESSAGE);
  });
});
