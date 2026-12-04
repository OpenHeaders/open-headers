/**
 * `structuredClone` for an engine that has none, as the script editor
 * declares it: one value in, a copy of it out that shares nothing with
 * the first. It copies what the engine can hold — plain data, arrays
 * with their holes, dates, regular expressions, maps, sets, errors,
 * buffers and their views — keeps one copy of whatever the value holds
 * twice, a value that holds itself among them, and fails as a platform
 * does (`DataCloneError`) on what no copy can be made of: a function, a
 * symbol, a promise, a weak holder.
 *
 * An object of a class comes out as plain data, as on a platform: a
 * copy carries no prototype of the script's.
 */

/** The errors a copy keeps the kind of; any other comes out as an `Error`. */
const ERROR_KINDS = [EvalError, RangeError, ReferenceError, SyntaxError, TypeError, URIError] as const;

const VIEW_KINDS = [
  Int8Array,
  Uint8Array,
  Uint8ClampedArray,
  Int16Array,
  Uint16Array,
  Int32Array,
  Uint32Array,
  Float32Array,
  Float64Array,
  BigInt64Array,
  BigUint64Array,
] as const;

function notCloned(what: string): DOMException {
  return new DOMException(`${what} could not be cloned.`, 'DataCloneError');
}

/** Puts `value` under `key` as an ordinary property, whatever the key is called. */
function put(holder: object, key: string, value: unknown): void {
  Object.defineProperty(holder, key, { value, writable: true, enumerable: true, configurable: true });
}

/** The copies made so far, by what each is a copy of. */
type Copies = Map<object, unknown>;

function copyOfError(error: Error, copies: Copies): Error {
  const Kind = ERROR_KINDS.find((kind) => error instanceof kind && error.name === kind.name) ?? Error;
  const copy = new Kind(`${error.message}`);
  copies.set(error, copy);
  if (typeof error.stack === 'string') {
    Object.defineProperty(copy, 'stack', { value: error.stack, writable: true, configurable: true });
  }
  if ('cause' in error) {
    Object.defineProperty(copy, 'cause', { value: copyOf(error.cause, copies), writable: true, configurable: true });
  }
  return copy;
}

function copyOfView(view: ArrayBufferView, copies: Copies): ArrayBufferView {
  const buffer = copyOf(view.buffer, copies);
  if (!(buffer instanceof ArrayBuffer)) throw notCloned('A view of a shared buffer');
  if (view instanceof DataView) return new DataView(buffer, view.byteOffset, view.byteLength);
  for (const Kind of VIEW_KINDS) {
    if (view instanceof Kind) return new Kind(buffer, view.byteOffset, view.length);
  }
  throw notCloned('This view of a buffer');
}

function copyOfObject(value: object, copies: Copies): unknown {
  if (value instanceof Date) return new Date(value.getTime());
  if (value instanceof RegExp) return new RegExp(value.source, value.flags);
  if (value instanceof Boolean || value instanceof Number || value instanceof String || value instanceof BigInt) {
    return Object(value.valueOf());
  }
  if (value instanceof ArrayBuffer) return value.slice(0);
  if (ArrayBuffer.isView(value)) return copyOfView(value, copies);
  if (value instanceof Error) return copyOfError(value, copies);
  if (
    value instanceof Promise ||
    value instanceof WeakMap ||
    value instanceof WeakSet ||
    value instanceof WeakRef ||
    value instanceof SharedArrayBuffer
  ) {
    throw notCloned(`#<${value.constructor.name}>`);
  }

  if (value instanceof Map) {
    const copy = new Map<unknown, unknown>();
    copies.set(value, copy);
    for (const [key, held] of value) copy.set(copyOf(key, copies), copyOf(held, copies));
    return copy;
  }
  if (value instanceof Set) {
    const copy = new Set<unknown>();
    copies.set(value, copy);
    for (const held of value) copy.add(copyOf(held, copies));
    return copy;
  }

  const copy: object = Array.isArray(value) ? new Array(value.length) : {};
  copies.set(value, copy);
  for (const key of Object.keys(value)) put(copy, key, copyOf(Reflect.get(value, key), copies));
  return copy;
}

function copyOf(value: unknown, copies: Copies): unknown {
  if (typeof value === 'function') throw notCloned(`${value.name || 'A function'}`);
  if (typeof value === 'symbol') throw notCloned(value.toString());
  if (typeof value !== 'object' || value === null) return value;
  if (copies.has(value)) return copies.get(value);

  const copy = copyOfObject(value, copies);
  copies.set(value, copy);
  return copy;
}

export function structuredClone(value: unknown): unknown {
  return copyOf(value, new Map());
}
