/**
 * What an OpenAPI or AsyncAPI spec's text is written in — YAML or JSON —
 * read from the text, never from the file's name: the label, the
 * colouring and, at Save, the root file's extension all follow it.
 *
 * A text that opens with `{` or `[` and is valid JSON is JSON; a text
 * that opens with anything else is YAML. What lies between — a brace
 * half typed, an empty text — keeps the syntax it had, so the label
 * never flips on a line that is still being written.
 */

import type { Spec, SpecFile, SpecFormat } from '@openheaders/core/types';
import { specRootFile } from './spec-root-file';

export type SpecTextSyntax = 'yaml' | 'json';

export const SPEC_TEXT_SYNTAX_LABELS: Record<SpecTextSyntax, string> = { yaml: 'YAML', json: 'JSON' };

/** The formats written in YAML or JSON; a Protobuf or GraphQL root has a syntax of its own. */
export function specFormatHasTextSyntax(format: SpecFormat): boolean {
  return format !== 'protobuf' && format !== 'graphql';
}

export function specTextSyntax(text: string, held: SpecTextSyntax): SpecTextSyntax {
  const first = /\S/.exec(text)?.[0];
  if (first === undefined) return held;
  if (first !== '{' && first !== '[') return 'yaml';
  try {
    JSON.parse(text);
    return 'json';
  } catch {
    return held;
  }
}

/** The syntax a root file's name says: `.json` is JSON, every other name YAML. */
export function specFileNameSyntax(fileName: string): SpecTextSyntax {
  return fileName.toLowerCase().endsWith('.json') ? 'json' : 'yaml';
}

const savedSyntaxes = new WeakMap<SpecFile, SpecTextSyntax>();

/**
 * The syntax of a root file as it is saved: its text's, the name's
 * where the text does not say. Told once per file row — a row is
 * replaced, never changed — so the sidebar's rows never read a saved
 * text twice.
 */
export function specFileSyntax(file: SpecFile): SpecTextSyntax {
  const held = savedSyntaxes.get(file);
  if (held !== undefined) return held;
  const syntax = specTextSyntax(file.content, specFileNameSyntax(file.fileName));
  savedSyntaxes.set(file, syntax);
  return syntax;
}

/**
 * The name a root file carries for a text of `syntax`: its base name
 * with the extension swapped. A name that already says the syntax is
 * kept as written, so `.yml` stays `.yml`.
 */
export function specFileNameForSyntax(fileName: string, syntax: SpecTextSyntax): string {
  if (specFileNameSyntax(fileName) === syntax) return fileName;
  if (syntax === 'yaml') return `${fileName.slice(0, -'.json'.length)}.yaml`;
  return `${fileName.replace(/\.ya?ml$/i, '')}.json`;
}

/**
 * The name a spec's root file is saved under when its text is of
 * `syntax`: the name that syntax asks for — unless another file of the
 * spec already has it, and then the name it had, with the one it could
 * not take. A Protobuf or GraphQL root keeps its name.
 */
export function specRootFileNameAtSave(
  spec: Spec,
  rootFile: SpecFile,
  syntax: SpecTextSyntax,
): { fileName: string; taken: string | null } {
  if (!specFormatHasTextSyntax(spec.format)) return { fileName: rootFile.fileName, taken: null };
  const wanted = specFileNameForSyntax(rootFile.fileName, syntax);
  const lower = wanted.toLowerCase();
  const taken = spec.files.some((file) => file.uid !== rootFile.uid && file.fileName.toLowerCase() === lower);
  return taken ? { fileName: rootFile.fileName, taken: wanted } : { fileName: wanted, taken: null };
}

/**
 * Why a file cannot be renamed to `fileName`: the syntax its saved text
 * is written in, when it is the root of a YAML-or-JSON spec and the
 * name says the other one — the next Save would only put the name
 * back. Null where the name stands.
 */
export function specFileRenameRefusal(spec: Spec, file: SpecFile, fileName: string): SpecTextSyntax | null {
  if (!specFormatHasTextSyntax(spec.format) || specRootFile(spec)?.uid !== file.uid) return null;
  const syntax = specFileSyntax(file);
  return specFileNameSyntax(fileName) === syntax ? null : syntax;
}
