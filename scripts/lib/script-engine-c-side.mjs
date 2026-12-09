/**
 * The script engine's C side, read as the list of functions it gives the
 * host — the one source of both things that must agree with the built
 * WebAssembly file: the list of names the compiler is told to export,
 * and the table the host calls them through.
 *
 * The C side follows one convention: a function the host may call is
 * named `QTS_…` and is defined at the start of a line, its opening
 * brace on that line. A return type may be wrapped in a marker —
 * `MaybeAsync(T)` is `T` in this build, and a function marked
 * `AsyncifyOnly` or `DebugOnly` is not in this build at all.
 *
 * A value crosses as a number, with three exceptions the table states:
 * a `char *` crosses as text, a `bool` as a boolean, and `void` returns
 * nothing. The C side's own `…Char` types are pointers and cross as
 * numbers — the spelling `char*` is matched as written, with its case.
 */

const DEFINITION = /^([\w()* ]+[\s*]+)(QTS_\w+)\((.*?)\) ?{$/gm;
const MARKER = /^(\w+)\((.+)\)$/;
const LEFT_OUT_MARKERS = ['AsyncifyOnly', 'DebugOnly'];

/** A C type with its markers taken off: the bare type and the markers it wore. */
function unwrapMarkers(cType) {
  const markers = [];
  let bare = cType.trim();
  for (let match = MARKER.exec(bare); match !== null; match = MARKER.exec(bare)) {
    markers.push(match[1]);
    bare = match[2].trim();
  }
  return { bare, markers };
}

/** How a value of a C type crosses: `'string'`, `'boolean'`, `'number'`, or `null` for nothing. */
function crossingOf(bareType) {
  const spelled = bareType.replace(/\bconst\b/, '').trim().split(' ').join('');
  if (spelled.includes('char*')) return 'string';
  if (spelled.includes('*')) return 'number';
  if (spelled === 'bool') return 'boolean';
  if (spelled === 'void') return null;
  // A C number, an enum, or a named type of the C side (a flags value, an id).
  return 'number';
}

function parametersOf(list, functionName) {
  if (list.trim() === '') return [];
  return list.split(',').map((parameter) => {
    const crossing = crossingOf(unwrapMarkers(parameter.replace(/\b\w+$/, '')).bare);
    if (crossing === null) throw new Error(`${functionName}: a parameter of type void`);
    return crossing;
  });
}

/**
 * The functions the C side gives the host in this build, in the order
 * they are defined: `{ name, returns, parameters }`.
 */
export function readHostFunctions(cSource) {
  const functions = [];
  for (const match of cSource.matchAll(DEFINITION)) {
    const [, returnType, name, parameterList] = match;
    const { bare, markers } = unwrapMarkers(returnType);
    if (markers.some((marker) => LEFT_OUT_MARKERS.includes(marker))) continue;
    functions.push({ name, returns: crossingOf(bare), parameters: parametersOf(parameterList, name) });
  }
  if (functions.length === 0) throw new Error('the C side defines no host function');
  return functions;
}

/** The names the compiler exports: every host function, and the allocator pair the host copies text with. */
export function exportedNames(functions) {
  return [...functions.map((fn) => `_${fn.name}`), '_malloc', '_free'];
}

function literal(crossing) {
  return crossing === null ? 'null' : `'${crossing}'`;
}

/** The function table's source: one member a host function, typed by the binding's own interface. */
export function renderFunctionTable(functions) {
  const members = functions.map((fn) => `  readonly ${fn.name}: QuickJSFFI['${fn.name}'];`);
  const assignments = functions.map(
    (fn) =>
      `    this.${fn.name} = module.cwrap('${fn.name}', ${literal(fn.returns)}, [${fn.parameters.map(literal).join(', ')}]);`,
  );
  return [
    '// biome-ignore-all format: written by the engine\'s build, one line a function',
    '/**',
    ' * The script engine\'s function table — every function the engine\'s C',
    ' * side gives the host, each called through the built file\'s own export.',
    ' *',
    ' * WRITTEN BY THE ENGINE\'S BUILD (`scripts/build-script-engine.mjs`) from',
    ' * the C side, with the WebAssembly file and its loader, and recorded',
    ' * with them in `./build-record.json`. Never edited by hand: the three',
    ' * agree because one build made them.',
    ' */',
    '',
    "import type { QuickJSEmscriptenModule, QuickJSFFI } from '@jitl/quickjs-ffi-types';",
    '',
    'export class EngineFunctionTable implements QuickJSFFI {',
    '  /** This build is the plain release build. */',
    '  readonly DEBUG = false;',
    ...members,
    '',
    '  constructor(module: QuickJSEmscriptenModule) {',
    ...assignments,
    '  }',
    '}',
    '',
  ].join('\n');
}
