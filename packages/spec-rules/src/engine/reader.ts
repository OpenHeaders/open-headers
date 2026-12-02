/**
 * The engine's reader of references — one that reads nothing.
 *
 * The engine resolves a document's `$ref`s before its rules run, and
 * the reader it makes for itself when handed none fetches a web address
 * and opens a file a reference names. A spec's text is a stranger's: a
 * reference in it must never make the host that checks it call out or
 * read its own disk (the spec plane's law — no network, and an outside
 * reference is said as a note, never followed).
 *
 * This reader holds no way to read any scheme and does not follow a
 * reference out of the document; a reference inside the document
 * resolves as ever. On a host with no page policy around the engine —
 * the command line, a server — this is the wall, so it lives with the
 * engine and every host gets it.
 */

import { Resolver } from '@stoplight/json-ref-resolver';

export function createClosedReader(): Resolver {
  return new Resolver({ resolvers: {}, dereferenceRemote: false });
}
