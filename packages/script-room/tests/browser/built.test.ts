/**
 * The unit as a browser host's build bundles it: the worker's entry as
 * the one text a worker is started from, with the engine in it and
 * nothing of Node; and the page's and the frame's own sides, which carry
 * no engine and no runner.
 */

import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { describe, expect, it } from 'vitest';
import { ENGINE_WASM_BASE64 } from '../../src/engine/built/engine-bytes';
import { INSIDE_RUNNER_TEXT } from '../../src/inside/built/runner-text';

function source(name: string): string {
  return fileURLToPath(new URL(`../../src/browser/${name}.ts`, import.meta.url));
}

async function bundled(names: string[], format: 'iife' | 'esm'): Promise<string[]> {
  const built = await build({
    entryPoints: names.map(source),
    bundle: true,
    write: false,
    outdir: 'out',
    platform: 'browser',
    format,
    logLevel: 'silent',
  });
  return built.outputFiles.map((output) => output.text);
}

/** What is on a room's thread alone: the engine's bytes, the runner's text, the engine's binding. */
function onTheWorkerAlone(): string[] {
  // A stretch of the runner's text that a bundler writes the same whatever quotes it holds the text in.
  const runnerStretch = /[\w.(){}=,;:!?&|+*<> -]{48,}/.exec(INSIDE_RUNNER_TEXT)?.[0];
  if (runnerStretch === undefined) throw new Error("the runner's text has no stretch to look for");
  return [ENGINE_WASM_BASE64.slice(0, 256), runnerStretch, 'newQuickJSWASMModuleFromVariant'];
}

describe("the worker's entry, bundled for a browser", () => {
  it('is one text with the engine and the runner in it, and nothing of Node', async () => {
    const texts = await bundled(['room-worker-entry'], 'iife');
    expect(texts).toHaveLength(1);
    const [text = ''] = texts;
    for (const mark of onTheWorkerAlone()) expect(text).toContain(mark);
    expect(text).not.toMatch(/["']node:/);
  });
});

describe("the page's and the frame's sides, bundled for a browser", () => {
  it('carry no engine and no runner: both are on the worker alone', async () => {
    const text = (await bundled(['frame-threads', 'sandbox-page'], 'esm')).join('\n');
    expect(text).toContain('frameThreads');
    expect(text).toContain('serveSandboxPage');
    for (const mark of onTheWorkerAlone()) expect(text).not.toContain(mark);
  });
});
