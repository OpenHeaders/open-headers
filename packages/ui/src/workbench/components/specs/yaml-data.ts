/**
 * A value of data given as JSON, as the lines a YAML text writes it in
 * under a key — an example's value, typed as the JSON it is read as.
 * This module knows nothing of any format.
 *
 * The JSON is read as JSON first: a text that is none is refused with
 * the sentence the JSON reader says. It is then read by the YAML parser,
 * which reads JSON too, with integers read whole so a long one keeps
 * every digit; what that reader refuses — one name said twice in a
 * mapping — is refused with its sentence.
 *
 * The lines are the entry as it reads, its key first, at a 2-space
 * relative indent: a collection opens into a block under the key, an
 * empty one and a plain value stand on the key's line, a string drops
 * the quotes it does not need, and one that holds lines is a block.
 */

import { Document, parseDocument, visit } from 'yaml';

export type YamlData =
  /** The entry's lines, its key first. */
  | { lines: string[] }
  /** Why the text is no value a YAML text can say, in the reader's own sentence. */
  | { fault: string };

/** The reader's sentence without the excerpt it draws under it. */
function sentence(message: string): string {
  return message.split('\n', 1)[0].replace(/:$/, '');
}

/**
 * A document's collections opened into blocks and its strings left to
 * the quotes they need: how a text read from JSON is written as YAML.
 */
export function yamlOpened(doc: Document): void {
  visit(doc, {
    Collection(_key, node) {
      // An empty collection has no block form.
      if (node.items.length > 0) node.flow = false;
    },
    Scalar(_key, node) {
      if (typeof node.value === 'string') delete node.type;
    },
  });
}

/** Why a text is no JSON, in the JSON reader's own sentence; null for one that is. */
function jsonFault(json: string): string | null {
  try {
    JSON.parse(json);
    return null;
  } catch (err) {
    return err instanceof Error ? err.message : String(err);
  }
}

/** The entry `key` saying the value `json` is, as the lines a YAML text writes; or why the text is no such value. */
export function yamlDataLines(key: string, json: string): YamlData {
  const fault = jsonFault(json);
  if (fault !== null) return { fault };
  const read = parseDocument(json, { intAsBigInt: true });
  if (read.errors.length > 0) return { fault: sentence(read.errors[0].message) };
  yamlOpened(read);
  const holder = new Document({});
  holder.set(key, read.contents);
  return { lines: holder.toString({ indent: 2, lineWidth: 0, singleQuote: true }).replace(/\n$/, '').split('\n') };
}
