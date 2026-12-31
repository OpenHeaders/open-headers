/**
 * What the three store submission suites share: a stand-in for a store's
 * API that records every request it is sent, a package file to send,
 * and the script run as a child process against the stand-in.
 */

import { execFile } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import * as path from 'node:path';

export type Seen = { method: string; url: string; headers: IncomingHttpHeaders; body: Buffer };
export type Answer = { status?: number; headers?: Record<string, string>; body?: unknown };
export type Outcome = { code: number; stdout: string; stderr: string };

export const PACKAGE_BYTES = Buffer.from('PK\u0003\u0004 a stand-in for the package');

let server: Server | undefined;
let workDir: string | undefined;

/** A stand-in API on a free local port; `answer` sees each request and every one before it. */
export async function startStore(
  answer: (seen: Seen, earlier: Seen[]) => Answer,
): Promise<{ base: string; requests: Seen[] }> {
  const requests: Seen[] = [];
  const started = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on('data', (chunk: Buffer) => chunks.push(chunk));
    request.on('end', () => {
      const seen: Seen = {
        method: request.method ?? '',
        url: request.url ?? '',
        headers: request.headers,
        body: Buffer.concat(chunks),
      };
      const reply = answer(seen, requests);
      requests.push(seen);
      response.writeHead(reply.status ?? 200, { 'content-type': 'application/json', ...reply.headers });
      response.end(reply.body === undefined ? '' : JSON.stringify(reply.body));
    });
  });
  server = started;
  await new Promise<void>((resolve) => started.listen(0, '127.0.0.1', resolve));
  const address = started.address();
  if (!address || typeof address === 'string') throw new Error('the stand-in store did not bind');
  return { base: `http://127.0.0.1:${address.port}`, requests };
}

/** The test's one folder for the run's files, with the package in it. */
export function stageFiles(files: Record<string, string | Buffer> = {}): { dir: string; zip: string } {
  const dir = workDir ?? mkdtempSync(path.join(tmpdir(), 'oh-store-submit-'));
  workDir = dir;
  const zip = path.join(dir, 'open-headers-store-v2026.12.3.zip');
  writeFileSync(zip, PACKAGE_BYTES);
  for (const [name, content] of Object.entries(files)) writeFileSync(path.join(dir, name), content);
  return { dir, zip };
}

/**
 * The script as a child process, asynchronously: the stand-in lives in
 * this process, and a blocking spawn would never let it answer. Looks
 * are a millisecond apart, and the runner's own summary file is never
 * written to.
 */
export function runStoreScript(name: string, args: string[], env: Record<string, string>): Promise<Outcome> {
  const script = path.resolve(__dirname, `../../../../../scripts/stores/${name}.mjs`);
  return new Promise((resolve) => {
    execFile(
      process.execPath,
      [script, ...args],
      { encoding: 'utf8', env: { ...process.env, GITHUB_STEP_SUMMARY: '', STORE_POLL_MS: '1', ...env } },
      (error, stdout, stderr) => {
        resolve({ code: error ? (typeof error.code === 'number' ? error.code : 1) : 0, stdout, stderr });
      },
    );
  });
}

export const calls = (requests: Seen[]): string[] => requests.map((seen) => `${seen.method} ${seen.url}`);

export async function closeStore(): Promise<void> {
  if (workDir) rmSync(workDir, { recursive: true, force: true });
  workDir = undefined;
  const running = server;
  server = undefined;
  if (running) await new Promise<void>((resolve) => running.close(() => resolve()));
}
