/**
 * A spec's document as plain values — what a card or a reader walks
 * once a YAML or JSON text is parsed: a value under a name its author
 * chose, a JSON Pointer's segments, a local reference followed or
 * given another name for a place it goes through, and every mapping
 * the document holds with the names down to it. No format's anatomy
 * lives here.
 */

export type Json = Record<string, unknown>;

/** How many references in a row are followed before a value reads as unsaid. */
export const MAX_REFERENCE_HOPS = 4;

/** How deep a document is walked for its mappings. */
const MAX_WALK_DEPTH = 64;

export function isRecord(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function text(value: unknown): string | undefined {
  if (typeof value === 'string') return value === '' ? undefined : value;
  return typeof value === 'number' || typeof value === 'boolean' ? String(value) : undefined;
}

/** A value under a name the document's author chose. */
export function own(value: unknown, key: string): unknown {
  return isRecord(value) && Object.hasOwn(value, key) ? value[key] : undefined;
}

export function refOf(value: unknown): string | undefined {
  return isRecord(value) && typeof value.$ref === 'string' ? value.$ref : undefined;
}

/** Whether a reference stays in its own text; any other names another file. */
export function isLocalRef(ref: string): boolean {
  return ref.startsWith('#/');
}

/** A name as a pointer writes it, and as it is read back. */
function written(name: string): string {
  return name.replace(/~/g, '~0').replace(/\//g, '~1');
}

function read(segment: string): string {
  return segment.replace(/~1/g, '/').replace(/~0/g, '~');
}

export function pointerSegments(pointer: string): string[] {
  return pointer.slice(2).split('/').map(read);
}

/** The pointer to a place by the names down to it, `~` and `/` written out. */
export function pointerOf(segments: readonly string[]): string {
  return `#/${segments.map(written).join('/')}`;
}

/**
 * A reference that goes through a place — to it, or to anything written
 * under it — saying `name` where it says the place's own; every other
 * name of the pointer stays as it is written. Null for a reference that
 * goes another way, and for one to another file.
 */
export function pointerRenamed(ref: string, place: readonly string[], name: string): string | null {
  if (!isLocalRef(ref)) return null;
  const segments = ref.slice(2).split('/');
  if (segments.length < place.length || place.some((held, index) => read(segments[index]) !== held)) return null;
  segments[place.length - 1] = written(name);
  return `#/${segments.join('/')}`;
}

export function valueAt(root: Json, segments: readonly string[]): unknown {
  let at: unknown = root;
  for (const segment of segments) {
    at = Array.isArray(at) ? at[Number(segment)] : own(at, segment);
    if (at === undefined) return undefined;
  }
  return at;
}

export function pointerTarget(root: Json, pointer: string): unknown {
  return valueAt(root, pointerSegments(pointer));
}

/**
 * Every mapping a document holds, the document itself first and each
 * before what it holds, with the names from the root down to it; an
 * item of a list goes by its place in the list.
 */
export function eachRecord(root: Json, visit: (record: Json, path: readonly string[]) => void): void {
  const walk = (value: unknown, path: readonly string[], depth: number): void => {
    if (depth > MAX_WALK_DEPTH) return;
    if (Array.isArray(value)) {
      value.forEach((entry, index) => {
        walk(entry, [...path, String(index)], depth + 1);
      });
      return;
    }
    if (!isRecord(value)) return;
    visit(value, path);
    for (const [key, entry] of Object.entries(value)) walk(entry, [...path, key], depth + 1);
  };
  walk(root, [], 0);
}

/** What a value is once its local references are followed; a reference to another file stays as written. */
export function resolved(root: Json, value: unknown): { value: unknown; external?: string } {
  let at = value;
  for (let hop = 0; hop < MAX_REFERENCE_HOPS; hop++) {
    const ref = refOf(at);
    if (ref === undefined) return { value: at };
    if (!isLocalRef(ref)) return { value: undefined, external: ref };
    at = pointerTarget(root, ref);
  }
  return { value: undefined };
}
