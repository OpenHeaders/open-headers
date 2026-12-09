/**
 * Monaco TS/JS language service — the heavy half of the editor bootstrap,
 * isolated so the Firefox build can swap it for a no-op stub (see
 * `ts-language-service.firefox.ts`).
 *
 * Importing this module pulls in Monaco's `language/typescript`
 * contribution, which registers the worker-backed language service
 * (semantic completions, diagnostics, hover types) and drags the TS
 * compiler plus the bundled `lib.*.d.ts` into the build as `ts.worker`
 * (~8 MB). Firefox add-on validation rejects any single file over 5 MB,
 * so the Firefox build aliases this module to the stub: editors keep
 * JS/TS syntax highlighting (the lightweight `basic-languages` tokenizers
 * imported by `bootstrap.ts`) but lose the language service.
 */

import type { ScriptKind } from '@openheaders/core/scripts';
import {
  getJavaScriptWorker,
  javascriptDefaults,
  ScriptTarget,
  typescriptDefaults,
} from 'monaco-editor/esm/vs/language/typescript/monaco.contribution';
import { OH_AMBIENT_DTS, ohAmbientDts } from '../script-editor/oh-types';
import { installScriptAmbientApplier } from './script-ambient';
import { installScriptDeclarationAsker } from './script-declarations';
import { installScriptGlobalsWriter } from './script-globals';

// `allowNonTsExtensions: true` + `allowJs: true` let inmemory JS models
// participate in the TS program alongside the ambient lib. The lib is
// the ECMAScript builtins alone — a script's host globals are declared
// by `sandbox-globals.ts` (the runtimes' shared surface, or the engine
// room's where this host's scripts run in it: `./script-globals`),
// never the browser lib, whose `window` members no runtime of ours
// offers.
const JS_COMPILER_OPTIONS = {
  target: ScriptTarget.ESNext,
  allowNonTsExtensions: true,
  allowJs: true,
  lib: ['esnext'],
  strict: false,
  noEmit: true,
};
const JS_DIAGNOSTICS_OPTIONS = {
  noSemanticValidation: false,
  noSyntaxValidation: false,
  // Silence top-level-await diagnostics (1375 / 1378) — the script
  // sandbox wraps user source in an async function, so
  // `await oh.variables.get(...)` at the top level is fine.
  diagnosticCodesToIgnore: [1375, 1378],
};

/**
 * Configure the JS/TS language service for every JS-flavored editor in
 * the app (scripts tab, raw-JavaScript body, …): compiler options,
 * diagnostics, and the ambient `oh.*` declaration. Runs synchronously at
 * bootstrap module-load so the first editor mounts with `oh.*` already in
 * the TS program (no race where tokens render before the lib registers).
 */
export function configureTsLanguageService(): void {
  javascriptDefaults.setCompilerOptions(JS_COMPILER_OPTIONS);
  javascriptDefaults.setDiagnosticsOptions(JS_DIAGNOSTICS_OPTIONS);
  // Applied to `typescriptDefaults` too so a user who ever points an
  // editor at `language="typescript"` still sees `oh.*`. Same ambient
  // file path keys the same lib slot in both services.
  typescriptDefaults.setCompilerOptions(JS_COMPILER_OPTIONS);
  typescriptDefaults.setDiagnosticsOptions(JS_DIAGNOSTICS_OPTIONS);
  // `file:///oh.d.ts` uses the `file` scheme Monaco auto-assigns to
  // anonymous models so the declaration and the user's model share a
  // program. Ambient `declare const oh: {…}` → visible globally in every
  // JS / TS model.
  javascriptDefaults.addExtraLib(OH_AMBIENT_DTS, 'file:///oh.d.ts');
  typescriptDefaults.addExtraLib(OH_AMBIENT_DTS, 'file:///oh.d.ts');
  // A script's globals: the shared surface now, and the engine room's
  // written over it at the first editor's mount on a host that declares
  // its scripts run there. The same lib path, replaced in place.
  installScriptGlobalsWriter((dts) => {
    javascriptDefaults.addExtraLib(dts, 'file:///oh-globals.d.ts');
    typescriptDefaults.addExtraLib(dts, 'file:///oh-globals.d.ts');
  });
  // The Scripts tab swaps the declaration for the slot kind under edit
  // — the HTTP pair's surface, or a session hook's own (`oh.connect`,
  // `oh.message`, `oh.close`). Re-adding under the SAME lib path
  // replaces the declaration in place, so every JS model re-types
  // against it.
  installScriptAmbientApplier((kind: ScriptKind) => {
    const dts = ohAmbientDts(kind);
    javascriptDefaults.addExtraLib(dts, 'file:///oh.d.ts');
    typescriptDefaults.addExtraLib(dts, 'file:///oh.d.ts');
  });
  // A script editor's own checks ask where a name of a buffer is
  // declared: the language worker's definitions, each by its file and
  // its kind.
  installScriptDeclarationAsker(async (resource, offset) => {
    const worker = await (await getJavaScriptWorker())(resource);
    const declared: readonly unknown[] = (await worker.getDefinitionAtPosition(resource.toString(), offset)) ?? [];
    return declared.flatMap((definition) =>
      typeof definition === 'object' &&
      definition !== null &&
      'fileName' in definition &&
      typeof definition.fileName === 'string' &&
      'kind' in definition &&
      typeof definition.kind === 'string'
        ? [{ file: definition.fileName, kind: definition.kind }]
        : [],
    );
  });
}

/**
 * Dynamically import the TS language worker (the ~8 MB compiler bundle).
 * Kept dynamic so it lands in its own chunk rather than the main editor
 * payload. Returns the `Worker` constructor for `MonacoEnvironment`.
 */
export async function loadTsWorker(): Promise<{ new (): Worker } | null> {
  const { default: TsWorker } = await import('monaco-editor/esm/vs/language/typescript/ts.worker?worker');
  return TsWorker;
}
