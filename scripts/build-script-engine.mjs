/**
 * Build the script engine — the JavaScript engine compiled to
 * WebAssembly that every host's script room runs a script in — and the
 * two things that must agree with it: its loader and its function
 * table. One build makes the three, from pinned inputs and nothing
 * else:
 *
 *   • the engine's single-file source, fetched by its release address
 *     and refused unless its hash is the one `native/script-engine/
 *     inputs.json` names;
 *   • this repo's C side between the engine and its host
 *     (`native/script-engine/c/interface.c`);
 *   • the compiler, as one container image named by its digest.
 *
 *   node scripts/build-script-engine.mjs          # build; write the outputs and their record
 *   node scripts/build-script-engine.mjs --check  # build; compare with the committed outputs
 *
 * The build also writes the file's bytes once more as a text module,
 * the one way every host takes them.
 *
 * The outputs are committed (`packages/script-room/src/engine/built/`)
 * with a record of what made them, so no ordinary build of any
 * platform needs the compiler: a workflow runs `--check` whenever an
 * input moves, and the unit's own suite holds each committed file to
 * the record's hash.
 *
 * What the build leaves out of the file, beside what the compiler's
 * flags below say: the engine's file-and-process library is not
 * compiled in (its build switch is never defined), and the engine's
 * source is compiled as fetched — nothing is laid over it.
 *
 * Needs a container runtime (`docker`) and Node. Every path the
 * compiler sees is inside the container, and the image is one
 * platform's by its digest, so the outputs do not depend on the
 * machine the build ran on.
 */

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { exportedNames, readHostFunctions, renderFunctionTable } from './lib/script-engine-c-side.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const engineRoot = path.join(repoRoot, 'native', 'script-engine');
const inputsPath = path.join(engineRoot, 'inputs.json');
const cSidePath = path.join(engineRoot, 'c', 'interface.c');
const builtDir = path.join(repoRoot, 'packages', 'script-room', 'src', 'engine', 'built');

const WASM_FILE = 'engine.wasm';
const LOADER_FILE = 'engine.mjs';
const LOADER_TYPES_FILE = 'engine.d.mts';
const TABLE_FILE = 'function-table.ts';
const BYTES_FILE = 'engine-bytes.ts';
const RECORD_FILE = 'build-record.json';

/**
 * The WebAssembly file once more, as a module that holds its bytes in
 * base64. A host imports it: a browser bundle, a single-file server, a
 * worker thread and a document with no network all get the bytes the
 * same way, with nothing fetched and nothing read from a disk.
 */
function renderBytesModule(wasm) {
  return [
    "// biome-ignore-all format: written by the engine's build, one line",
    '/**',
    ` * The script engine's WebAssembly file as text — the bytes of \`./${WASM_FILE}\``,
    ' * in base64, so every host takes them the same way: imported, never',
    ' * fetched and never read from a disk.',
    ' *',
    " * WRITTEN BY THE ENGINE'S BUILD (`scripts/build-script-engine.mjs`) from",
    ' * the file it compiled, and recorded with it in `./build-record.json`.',
    ' * Never edited by hand.',
    ' */',
    '',
    'export const ENGINE_WASM_BASE64 =',
    `  '${wasm.toString('base64')}';`,
    '',
  ].join('\n');
}

/**
 * The loader's type, beside it: a host calls it with the memory and the
 * compiled file it hands in, and with where the engine's own output
 * goes — the loader sends it to the host's console unless told.
 */
const LOADER_TYPES = [
  '// Written by the engine\'s build (`scripts/build-script-engine.mjs`) beside the loader it types.',
  "import type { EmscriptenModuleLoaderOptions, QuickJSEmscriptenModule } from '@jitl/quickjs-ffi-types';",
  '',
  'export interface EngineLoaderOptions extends EmscriptenModuleLoaderOptions {',
  "  /** Takes a line the engine's C side writes to its standard output. */",
  '  print?(line: string): void;',
  "  /** Takes a line the engine's C side writes to its standard error. */",
  '  printErr?(line: string): void;',
  '}',
  '',
  'declare function loadEngine(options?: EngineLoaderOptions): Promise<QuickJSEmscriptenModule>;',
  'export default loadEngine;',
  '',
].join('\n');

/** What the loader gives the host beside the engine's own functions. */
const RUNTIME_METHODS = ['cwrap', 'stringToUTF8', 'lengthBytesUTF8', 'UTF8ToString', 'HEAPU8', 'HEAP8'];

/**
 * The compiler's flags, every step. The memory is the host's to hand in
 * (so its maximum is the host's), nothing is linked that was not asked
 * for, a system call the engine names and the build lacks is a build
 * error and never a stub, and there is no filesystem.
 */
const COMMON_FLAGS = [
  '-Oz',
  '-flto',
  '-sMODULARIZE=1',
  '-sEXPORT_ES6=1',
  '-sEXPORT_NAME=ScriptEngine',
  '-sENVIRONMENT=web,worker',
  '-sIMPORTED_MEMORY=1',
  '-sALLOW_MEMORY_GROWTH=1',
  '-sALLOW_TABLE_GROWTH=1',
  '-sSTACK_SIZE=5MB',
  '-sINVOKE_RUN=0',
  '-sSUPPORT_ERRNO=0',
  '-sFILESYSTEM=0',
  '-sIGNORE_MISSING_MAIN=0',
  '--no-entry',
  '-sAUTO_JS_LIBRARIES=0',
  '-lccall.js',
  '-sAUTO_NATIVE_LIBRARIES=0',
  '-sAUTO_ARCHIVE_INDEXES=0',
  '-sDEFAULT_TO_CXX=0',
  '-sALLOW_UNIMPLEMENTED_SYSCALLS=0',
  '-Wno-unused-command-line-argument',
];

function fail(message) {
  console.error(`build-script-engine: ${message}`);
  process.exit(1);
}

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

function readInputs() {
  const inputs = JSON.parse(readFileSync(inputsPath, 'utf8'));
  const { engine, toolchain } = inputs;
  if (!/^v\d+\.\d+\.\d+$/.test(engine.release)) fail(`the engine's release is not a version: ${engine.release}`);
  if (!/^[0-9a-f]{64}$/.test(engine.sha256)) fail("the engine's archive has no sha256");
  if (!/^sha256:[0-9a-f]{64}$/.test(toolchain.digest)) fail('the compiler image is not named by a digest');
  return inputs;
}

async function fetchEngineArchive(engine) {
  const response = await fetch(engine.archive);
  if (!response.ok) fail(`the engine's archive answered ${response.status}: ${engine.archive}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  const found = sha256(bytes);
  if (found !== engine.sha256) {
    fail(`the engine's archive is not the pinned one — sha256 ${found}, pinned ${engine.sha256}`);
  }
  return bytes;
}

/** One argument of a shell line, quoted whole. */
function quoted(argument) {
  if (argument.includes("'")) fail(`an argument holds a quote: ${argument}`);
  return `'${argument}'`;
}

function shellLine(args) {
  return args.map(quoted).join(' ');
}

/** The steps the container runs, in its own `/work`: unpack, compile the two sources, link. */
function containerScript(engine) {
  return [
    'set -eu',
    'cd /work',
    'python3 -m zipfile -e engine.zip engine',
    'mkdir -p obj out',
    shellLine([
      'emcc',
      ...COMMON_FLAGS,
      '-DQTS_USE_QUICKJS_NG',
      '-Wcast-function-type',
      '-Iengine',
      '-c',
      '-o',
      'obj/interface.o',
      'c/interface.c',
    ]),
    shellLine([
      'emcc',
      ...COMMON_FLAGS,
      '-D_GNU_SOURCE',
      `-DCONFIG_VERSION="${engine.release}"`,
      '-c',
      '-o',
      'obj/engine.o',
      'engine/quickjs-amalgam.c',
    ]),
    shellLine([
      'emcc',
      ...COMMON_FLAGS,
      '--closure',
      '1',
      '-sEXPORTED_FUNCTIONS=@exported-functions.json',
      '-sEXPORTED_RUNTIME_METHODS=@runtime-methods.json',
      '-o',
      `out/${LOADER_FILE}`,
      'obj/interface.o',
      'obj/engine.o',
    ]),
    // The container writes as its own user; the host must be able to read and remove what it wrote.
    'chmod -R a+rwX /work',
    '',
  ].join('\n');
}

function runContainer(workDir, toolchain) {
  const image = `${toolchain.image}:${toolchain.version}@${toolchain.digest}`;
  const result = spawnSync(
    'docker',
    ['run', '--rm', '--platform', toolchain.platform, '-v', `${workDir}:/work`, image, 'bash', '/work/build.sh'],
    { stdio: 'inherit' },
  );
  if (result.error) fail(`the container runtime did not start: ${result.error.message}`);
  if (result.status !== 0) fail(`the compiler's container ended with ${result.status}`);
}

/** Build into a fresh directory; the outputs and their record, as bytes by file name. */
async function build() {
  const inputs = readInputs();
  const cSide = readFileSync(cSidePath);
  const functions = readHostFunctions(cSide.toString('utf8'));
  const archive = await fetchEngineArchive(inputs.engine);

  const workDir = mkdtempSync(path.join(tmpdir(), 'script-engine-'));
  try {
    mkdirSync(path.join(workDir, 'c'));
    writeFileSync(path.join(workDir, 'c', 'interface.c'), cSide);
    writeFileSync(path.join(workDir, 'engine.zip'), archive);
    writeFileSync(path.join(workDir, 'exported-functions.json'), JSON.stringify(exportedNames(functions)));
    writeFileSync(path.join(workDir, 'runtime-methods.json'), JSON.stringify(RUNTIME_METHODS));
    writeFileSync(path.join(workDir, 'build.sh'), containerScript(inputs.engine));
    runContainer(workDir, inputs.toolchain);

    const wasm = readFileSync(path.join(workDir, 'out', WASM_FILE));
    const outputs = new Map([
      [WASM_FILE, wasm],
      [LOADER_FILE, readFileSync(path.join(workDir, 'out', LOADER_FILE))],
      [LOADER_TYPES_FILE, Buffer.from(LOADER_TYPES, 'utf8')],
      [TABLE_FILE, Buffer.from(renderFunctionTable(functions), 'utf8')],
      [BYTES_FILE, Buffer.from(renderBytesModule(wasm), 'utf8')],
    ]);
    const record = {
      inputs,
      cSide: { sha256: sha256(cSide) },
      outputs: Object.fromEntries([...outputs].map(([name, bytes]) => [name, { sha256: sha256(bytes) }])),
    };
    outputs.set(RECORD_FILE, Buffer.from(`${JSON.stringify(record, null, 2)}\n`, 'utf8'));
    return outputs;
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}

function writeOutputs(outputs) {
  mkdirSync(builtDir, { recursive: true });
  for (const [name, bytes] of outputs) {
    writeFileSync(path.join(builtDir, name), bytes);
    console.log(`build-script-engine: wrote ${path.relative(repoRoot, path.join(builtDir, name))} (${bytes.length} bytes)`);
  }
}

function checkOutputs(outputs) {
  const different = [];
  for (const [name, bytes] of outputs) {
    let committed = null;
    try {
      committed = readFileSync(path.join(builtDir, name));
    } catch {
      // A file that is not there differs.
    }
    if (committed === null || !committed.equals(bytes)) different.push(name);
  }
  if (different.length > 0) {
    fail(`the committed outputs are not what the pinned inputs build — differing: ${different.join(', ')}`);
  }
  console.log('build-script-engine: the committed outputs are what the pinned inputs build');
}

const args = process.argv.slice(2);
const unknown = args.filter((arg) => arg !== '--check');
if (unknown.length > 0) fail(`unknown argument ${unknown.join(' ')} (known: --check)`);

const outputs = await build();
if (args.includes('--check')) checkOutputs(outputs);
else writeOutputs(outputs);
