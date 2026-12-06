/**
 * A spec's document as plain values — what a card or a reader walks
 * once a YAML or JSON text is parsed: a value under a name its author
 * chose, a JSON Pointer's segments, a local reference followed. No
 * format's anatomy lives here.
 */

export type Json = Record<string, unknown>;

/** How many references in a row are followed before a value reads as unsaid. */
export const MAX_REFERENCE_HOPS = 4;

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

export function pointerSegments(pointer: string): string[] {
  return pointer
    .slice(2)
    .split('/')
    .map((segment) => segment.replace(/~1/g, '/').replace(/~0/g, '~'));
}

/** The pointer to a place by the names down to it, `~` and `/` written out. */
export function pointerOf(segments: readonly string[]): string {
  return `#/${segments.map((segment) => segment.replace(/~/g, '~0').replace(/\//g, '~1')).join('/')}`;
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
