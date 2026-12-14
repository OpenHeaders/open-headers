/**
 * Spec editor language services — the Monaco glue over the pure cores
 * (`spec-doc-path.ts` navigation + `openapi-annotations.ts` catalog).
 *
 * Three services, vendor parity:
 * - hover: the specification's own description of the field under the
 *   cursor, titled with the document's format label;
 * - links on local `$ref` values (`#/components/…`) — the persistent
 *   underline + "Follow link (cmd/ctrl+click)" affordance, opened by a
 *   registered link opener that jumps inside the document (the target
 *   resolves at click time, so an edited buffer never jumps stale);
 * - go-to-definition on the same values — F12 / peek parity.
 *
 * Providers register once per Monaco instance for the spec syntaxes
 * (same `WeakSet` idiom as the JWT link plane) and gate per model
 * through a registry the editor tab feeds on mount — every other
 * YAML/JSON editor in the app hits the registry miss and pays nothing.
 * Documents parse at most once per model version (the providers fire
 * on mouse moves; the cache makes repeat hovers free).
 *
 * A fourth service serves every format: the spec's parts as the
 * symbols Go to symbol lists (`spec-symbols.ts`). It registers for the
 * ONE model, exclusively — a JSON spec lists its parts, not the JSON
 * language's every key, and no other editor's symbols change — and
 * reads the text when it is asked, never while typing.
 */

import type { Monaco } from '@monaco-editor/react';
import { readDeclaredSpecVersion } from '@openheaders/core/spec-version';
import type { SpecFormat } from '@openheaders/core/types';
import type * as monaco from 'monaco-editor';
import type { Document } from 'yaml';
import { type AnnotatedSpecFormat, annotatedFormatOf, lookupSpecAnnotation } from './openapi-annotations';
import { collectSpecRefs, parseSpecDocument, resolveSpecPointer, specPathAtOffset } from './spec-doc-path';
import { specFormatLabel } from './spec-format-labels';
import { type SpecSymbol, specOutlineSymbols } from './spec-symbols';
import { buildSpecOutlineGroups } from './spec-validation';

/** Monaco language ids a spec root file can carry. */
const SPEC_LANGUAGES: ReadonlyArray<string> = ['yaml', 'json'];

/** The `$ref` link urls' scheme — claimed by the in-document opener. */
const REF_LINK_SCHEME = 'openheaders-spec';

interface SpecModelEntry {
  /** The format the spec was made as: what its hover says where its text declares no version. */
  format: AnnotatedSpecFormat;
  /** The mounted editor — the link opener jumps through it. */
  editor: monaco.editor.IStandaloneCodeEditor;
}

/** Models currently backing an annotated spec editor, by URI. */
const specModels = new Map<string, SpecModelEntry>();

/** Monaco instances that already carry the providers. */
const registeredApis = new WeakSet<Monaco>();

/** Last parse per model — keyed by version so unchanged buffers never
 *  re-parse across hover/definition fires. */
const documentCache = new Map<string, { version: number; doc: Document | null }>();

function specDocumentFor(model: monaco.editor.ITextModel): Document | null {
  const uri = model.uri.toString();
  const version = model.getVersionId();
  const cached = documentCache.get(uri);
  if (cached !== undefined && cached.version === version) return cached.doc;
  const doc = parseSpecDocument(model.getValue());
  documentCache.set(uri, { version, doc });
  return doc;
}

function rangeOf(model: monaco.editor.ITextModel, start: number, end: number): monaco.IRange {
  const from = model.getPositionAt(start);
  const to = model.getPositionAt(end);
  return {
    startLineNumber: from.lineNumber,
    startColumn: from.column,
    endLineNumber: to.lineNumber,
    endColumn: to.column,
  };
}

function provideSpecHover(model: monaco.editor.ITextModel, position: monaco.Position): monaco.languages.Hover | null {
  const entry = specModels.get(model.uri.toString());
  if (entry === undefined) return null;
  const doc = specDocumentFor(model);
  if (doc === null) return null;
  const hit = specPathAtOffset(doc, model.getOffsetAt(position));
  if (hit === null) return null;
  const declared = readDeclaredSpecVersion(model.getValue(), 'openapi');
  const text = lookupSpecAnnotation(hit.path, annotatedFormatOf(declared, entry.format));
  if (text === null) return null;
  return {
    range: rangeOf(model, hit.start, hit.end),
    contents: [{ value: `**${specFormatLabel(entry.format, declared)}**` }, { value: text }],
  };
}

function provideSpecLinks(model: monaco.editor.ITextModel): monaco.languages.ILinksList | null {
  if (!specModels.has(model.uri.toString())) return null;
  const doc = specDocumentFor(model);
  if (doc === null) return null;
  const links: monaco.languages.ILink[] = collectSpecRefs(doc).map((site) => ({
    range: rangeOf(model, site.start, site.end),
    // The target re-resolves at open time against the then-current
    // buffer — the url carries only the pointer and the model.
    url: `${REF_LINK_SCHEME}:ref?model=${encodeURIComponent(model.uri.toString())}&pointer=${encodeURIComponent(site.pointer)}`,
    tooltip: 'Follow link',
  }));
  return { links };
}

function openSpecRefLink(resource: monaco.Uri): boolean {
  if (resource.scheme !== REF_LINK_SCHEME) return false;
  const params = new URLSearchParams(resource.query);
  const modelUri = params.get('model');
  const pointer = params.get('pointer');
  if (modelUri === null || pointer === null) return true;
  const entry = specModels.get(modelUri);
  const model = entry?.editor.getModel();
  if (entry === undefined || !model) return true;
  const doc = specDocumentFor(model);
  if (doc === null) return true;
  const target = resolveSpecPointer(doc, pointer);
  if (target === null) return true;
  const position = model.getPositionAt(target.start);
  entry.editor.setPosition(position);
  entry.editor.revealPositionInCenterIfOutsideViewport(position);
  entry.editor.focus();
  return true;
}

function provideSpecDefinition(
  model: monaco.editor.ITextModel,
  position: monaco.Position,
): monaco.languages.Definition | null {
  if (!specModels.has(model.uri.toString())) return null;
  const doc = specDocumentFor(model);
  if (doc === null) return null;
  const hit = specPathAtOffset(doc, model.getOffsetAt(position));
  // Only the reference VALUE jumps — the `$ref` key is a plain field.
  if (hit === null || hit.token !== 'value' || hit.path[hit.path.length - 1] !== '$ref') return null;
  if (hit.value === undefined || !hit.value.startsWith('#/')) return null;
  const target = resolveSpecPointer(doc, hit.value);
  if (target === null) return null;
  return { uri: model.uri, range: rangeOf(model, target.start, target.end) };
}

function ensureProviders(monacoApi: Monaco): void {
  if (registeredApis.has(monacoApi)) return;
  registeredApis.add(monacoApi);
  const hoverProvider: monaco.languages.HoverProvider = {
    provideHover: (model, position) => provideSpecHover(model, position),
  };
  const definitionProvider: monaco.languages.DefinitionProvider = {
    provideDefinition: (model, position) => provideSpecDefinition(model, position),
  };
  const linkProvider: monaco.languages.LinkProvider = {
    provideLinks: (model) => provideSpecLinks(model),
  };
  for (const language of SPEC_LANGUAGES) {
    monacoApi.languages.registerHoverProvider(language, hoverProvider);
    monacoApi.languages.registerDefinitionProvider(language, definitionProvider);
    monacoApi.languages.registerLinkProvider(language, linkProvider);
  }
  monacoApi.editor.registerLinkOpener({ open: (resource: monaco.Uri) => openSpecRefLink(resource) });
}

/** The engine's symbol kind for each kind of part — its icon in the list. */
const SYMBOL_KINDS: Record<SpecSymbol['kind'], keyof typeof monaco.languages.SymbolKind> = {
  server: 'Constant',
  tag: 'Property',
  path: 'Namespace',
  webhook: 'Event',
  operation: 'Method',
  schema: 'Struct',
  securityScheme: 'Key',
  securityRequirement: 'Key',
  package: 'Package',
  import: 'File',
  service: 'Interface',
  rpc: 'Method',
  message: 'Struct',
  enum: 'Enum',
  channel: 'Event',
  component: 'Object',
  type: 'Class',
  field: 'Field',
  interface: 'Interface',
  union: 'Class',
  enumValue: 'EnumMember',
  input: 'Struct',
  inputField: 'Field',
  scalar: 'Variable',
  directive: 'Function',
};

function documentSymbol(
  monacoApi: Monaco,
  model: monaco.editor.ITextModel,
  symbol: SpecSymbol,
): monaco.languages.DocumentSymbol {
  const start = model.getPositionAt(symbol.offset);
  // A part with no end of its own spans its line.
  const end =
    symbol.end !== undefined
      ? model.getPositionAt(symbol.end)
      : { lineNumber: start.lineNumber, column: model.getLineMaxColumn(start.lineNumber) };
  return {
    name: symbol.name,
    detail: symbol.detail,
    kind: monacoApi.languages.SymbolKind[SYMBOL_KINDS[symbol.kind]],
    tags: [],
    range: {
      startLineNumber: start.lineNumber,
      startColumn: start.column,
      endLineNumber: end.lineNumber,
      endColumn: end.column,
    },
    selectionRange: {
      startLineNumber: start.lineNumber,
      startColumn: start.column,
      endLineNumber: start.lineNumber,
      endColumn: start.column,
    },
    children: symbol.children.map((child) => documentSymbol(monacoApi, model, child)),
  };
}

/** The spec's parts as this one model's symbols; every other provider
 *  for the model's language stands down for it. */
function registerSpecSymbols(
  monacoApi: Monaco,
  model: monaco.editor.ITextModel,
  format: SpecFormat,
): monaco.IDisposable {
  const provider: monaco.languages.DocumentSymbolProvider = {
    displayName: specFormatLabel(format, null),
    provideDocumentSymbols: (asked) => {
      const groups = buildSpecOutlineGroups(asked.getValue(), format);
      return groups === null
        ? []
        : specOutlineSymbols(groups).map((symbol) => documentSymbol(monacoApi, asked, symbol));
    },
  };
  return monacoApi.languages.registerDocumentSymbolProvider(
    { scheme: model.uri.scheme, pattern: model.uri.fsPath, exclusive: true },
    provider,
  );
}

/**
 * Enroll a mounted spec editor's model for the language services: the
 * symbols for every format; hover, links and go-to-definition for the
 * OpenAPI formats (the catalog has nothing for the others, so their
 * registry stays clean). Call the disposable on unmount; the three
 * OpenAPI providers themselves live for the app (registry-gated),
 * matching the completion/JWT planes.
 */
export function attachSpecEditorServices(
  editor: monaco.editor.IStandaloneCodeEditor,
  monacoApi: Monaco,
  format: SpecFormat,
): monaco.IDisposable {
  const model = editor.getModel();
  if (model === null) return { dispose: () => {} };
  const symbols = registerSpecSymbols(monacoApi, model, format);
  if (format !== 'openapi-3.0' && format !== 'openapi-3.1') return symbols;
  const uri = model.uri.toString();
  specModels.set(uri, { format, editor });
  ensureProviders(monacoApi);
  return {
    dispose: () => {
      symbols.dispose();
      specModels.delete(uri);
      documentCache.delete(uri);
    },
  };
}
