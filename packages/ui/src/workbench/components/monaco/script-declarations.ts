/**
 * Where a name in a script buffer is declared — the seam between a
 * script editor's own checks and the Monaco TS language service, which
 * alone knows what a name in a buffer stands for (the language's own
 * global, a property, a parameter that shadows it, or no name at all
 * inside a text or a comment).
 *
 * The language service, once bootstrapped, installs the asker; a check
 * asks here. Kept apart from the service module for the reason
 * `./script-ambient` is: a script editor never imports Monaco's
 * TypeScript contribution (the ~8 MB worker bundle the Firefox build
 * stubs out, and a module jsdom cannot load). A build without the
 * service has no asker, and every ask is answered "declared nowhere".
 */

import type * as monaco from 'monaco-editor';

/** One declaration of a name, as the language service says it. */
export interface ScriptDeclaration {
  /** The file that holds it: a file of the language's library, one of the editor's own, or the buffer itself. */
  file: string;
  /** What it declares the name as, in the language service's words: `const`, `function`, `property`, `parameter`, `module`… */
  kind: string;
}

/** The declarations of the name standing at `offset` of the buffer `resource`; none where no name stands. */
export type ScriptDeclarationAsker = (resource: monaco.Uri, offset: number) => Promise<readonly ScriptDeclaration[]>;

let asker: ScriptDeclarationAsker | null = null;

/** The language service installs its answer here. */
export function installScriptDeclarationAsker(ask: ScriptDeclarationAsker): void {
  asker = ask;
}

/** A check's ask: the declarations of the name at `offset`. */
export function askScriptDeclarations(resource: monaco.Uri, offset: number): Promise<readonly ScriptDeclaration[]> {
  return asker === null ? Promise.resolve([]) : asker(resource, offset);
}
