/**
 * The entry of a room's thread, built as a node host's build would
 * build it: bundled once from the unit's sources, as a file a thread is
 * started from and as the text of one. A thread takes no part in the
 * test runner's transform, so nothing less than a built entry runs on
 * one.
 */

import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const ENTRY = fileURLToPath(new URL('../../src/node/room-thread-entry.ts', import.meta.url));

export interface BuiltEntry {
  /** The entry as a module file. */
  file: URL;
  /** The entry as the text of a script, for a host that resolves no file beside itself. */
  text: string;
  remove(): Promise<void>;
}

async function bundled(format: 'esm' | 'cjs'): Promise<string> {
  const built = await build({
    entryPoints: [ENTRY],
    bundle: true,
    write: false,
    platform: 'node',
    format,
    logLevel: 'silent',
  });
  const [output] = built.outputFiles;
  if (built.outputFiles.length !== 1 || output === undefined) throw new Error("the thread's entry is not one file");
  return output.text;
}

export async function buildThreadEntry(): Promise<BuiltEntry> {
  const folder = await mkdtemp(join(tmpdir(), 'script-room-entry-'));
  const file = join(folder, 'room-thread-entry.mjs');
  await writeFile(file, await bundled('esm'));
  return {
    file: pathToFileURL(file),
    text: await bundled('cjs'),
    remove: () => rm(folder, { recursive: true, force: true }),
  };
}
