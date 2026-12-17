/**
 * The exit join: `finish` resolves only once the events the command
 * recorded have saved their state to `cli.json`. Its own file, because
 * the config store is slowed here for every case.
 */

import { mkdtemp, rm } from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type * as ConfigStore from '../../src/config-store';
import { bootCliProductTelemetry } from '../../src/product-telemetry';

const disk = vi.hoisted(() => ({ inFlight: 0 }));

vi.mock('../../src/config-store', async (importOriginal) => {
  const real = await importOriginal<typeof ConfigStore>();
  const slowed = async <T>(work: () => Promise<T>): Promise<T> => {
    disk.inFlight += 1;
    try {
      await new Promise((resolve) => setTimeout(resolve, 20));
      return await work();
    } finally {
      disk.inFlight -= 1;
    }
  };
  return {
    ...real,
    readCliConfig: (filePath: string) => slowed(() => real.readCliConfig(filePath)),
    writeCliConfig: (filePath: string, config: ConfigStore.CliConfig) =>
      slowed(() => real.writeCliConfig(filePath, config)),
  };
});

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), 'oh-cli-telemetry-finish-'));
});

afterEach(async () => {
  await vi.waitFor(() => expect(disk.inFlight).toBe(0));
  await rm(dir, { recursive: true, force: true });
});

it('leaves no config read or write running once finish resolves', async () => {
  const handle = await bootCliProductTelemetry({
    env: {},
    platform: 'darwin',
    arch: 'arm64',
    osRelease: '24.1.0',
    cliVersion: '2026.7.2',
    channel: 'npm',
    configPath: path.join(dir, 'openheaders', 'cli.json'),
    wire: { deliver: async () => 'delivered' },
    now: () => 1_760_000_000_000,
  });
  handle.track({ name: 'request_sent', protocol: 'http' });
  await handle.finish();
  expect(disk.inFlight).toBe(0);
});
