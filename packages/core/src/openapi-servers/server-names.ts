/**
 * The name each server of an OpenAPI document goes by, and what the
 * document says of a name that cannot be one server's. Read once of a
 * document's list, for every reader that says a server: none of them
 * reads a server's `name` itself.
 *
 * A server goes by the name it says, where its text's servers say one
 * (`server-rule`). One that says none goes by none: it is known by its
 * URL, as every server of an older text is. A name is one server's: a
 * later server that says it goes by it all the same, and the document
 * is said to be wrong there.
 */

import type { OpenApiServerRule } from './server-rule';

/** A server's name as the document's list writes it. */
export interface OpenApiServerNameWritten {
  /** Where the server stands in the list. */
  at: number;
  name: string;
}

/** A name a server says that an earlier server of the list says too. */
export interface OpenApiServerFault {
  kind: 'repeated-name';
  /** Where the server stands in the list. */
  at: number;
  name: string;
  /** Where the first server of the name stands. */
  first: number;
}

export interface OpenApiServers {
  /** The name a server goes by, by where it stands in the document's list; none for a server that goes by none. */
  names: ReadonlyMap<number, string>;
  faults: readonly OpenApiServerFault[];
}

function word(value: unknown): string | undefined {
  if (typeof value === 'string') return value === '' ? undefined : value;
  return typeof value === 'number' ? String(value) : undefined;
}

/** The names a document's servers write, read off the list's value; a server that says none writes none. */
export function openApiServerNamesWritten(listed: unknown): OpenApiServerNameWritten[] {
  if (!Array.isArray(listed)) return [];
  return listed.flatMap((entry: unknown, at): OpenApiServerNameWritten[] => {
    if (typeof entry !== 'object' || entry === null) return [];
    const said: { name?: unknown } = entry;
    const name = word(said.name);
    return name === undefined ? [] : [{ at, name }];
  });
}

/** The name each server a document's list writes goes by, by the document's rule. */
export function openApiServers(rule: OpenApiServerRule, written: readonly OpenApiServerNameWritten[]): OpenApiServers {
  const names = new Map<number, string>();
  const faults: OpenApiServerFault[] = [];
  if (!rule.names) return { names, faults };
  const firstOf = new Map<string, number>();
  for (const { at, name } of written) {
    names.set(at, name);
    const first = firstOf.get(name);
    if (first === undefined) firstOf.set(name, at);
    else faults.push({ kind: 'repeated-name', at, name, first });
  }
  return { names, faults };
}
