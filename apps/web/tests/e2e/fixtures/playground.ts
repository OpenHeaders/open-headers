/**
 * The playground a served-tab spec dials: its one origin (the device
 * api, the GraphQL and the OAuth probes) and the probes on their own
 * ports beside it — the gRPC probe, the MQTT broker.
 *
 * Started unless its origin already answers; the one started here is
 * the one stopped.
 */

import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect } from '@playwright/test';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../..');
const PLAYGROUND_DIR = path.join(REPO_ROOT, 'playground');

const PLAYGROUND_ORIGIN = 'http://127.0.0.1:3000';
/** The gRPC probe: plaintext h2c, two services, server reflection. */
export const PLAYGROUND_GRPC_PORT = 3130;

async function answers(url: string): Promise<boolean> {
  try {
    await fetch(url);
    return true;
  } catch {
    return false;
  }
}

/** Have the playground up; the answer stops it, if it was started here. */
export async function ensurePlayground(): Promise<() => void> {
  if (await answers(PLAYGROUND_ORIGIN)) return () => undefined;
  // Its own process group: the dev server is a child of the package runner.
  const playground = spawn('pnpm', ['--dir', PLAYGROUND_DIR, 'dev'], { detached: true, stdio: 'ignore' });
  await expect.poll(() => answers(PLAYGROUND_ORIGIN), { timeout: 30_000 }).toBe(true);
  return () => {
    if (playground.pid !== undefined) process.kill(-playground.pid, 'SIGTERM');
  };
}
