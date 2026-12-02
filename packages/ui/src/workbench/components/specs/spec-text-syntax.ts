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

import type { SpecFormat } from '@openheaders/core/types';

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

/** The syntax of a root file as it is saved: its text's, the name's where the text does not say. */
export function specFileSyntax(file: { fileName: string; content: string }): SpecTextSyntax {
  return specTextSyntax(file.content, specFileNameSyntax(file.fileName));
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
