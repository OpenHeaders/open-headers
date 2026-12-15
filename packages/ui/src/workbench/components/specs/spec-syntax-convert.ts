/**
 * A spec's text converted between YAML and JSON — pure, text in, text
 * out; the tab applies the result as one edit.
 *
 * Both ways go through the YAML document (JSON is read by the same
 * parser), with integers read whole so a long one keeps every digit.
 * To JSON, a number keeps its spelling wherever JSON can spell it; an
 * alias is written out where it stands; comments have nowhere to go,
 * so the result says how many the text held. To YAML, collections open
 * into blocks and a string drops the quotes it does not need
 * (`yaml-data`).
 *
 * A text that does not parse, or holds what JSON cannot spell, is
 * refused with one sentence in the parser's own register.
 */

import type { Document, Scalar, YAMLMap, YAMLSeq } from 'yaml';
import { isAlias, isMap, isNode, isScalar, isSeq, parseDocument, visit } from 'yaml';
import type { SpecTextSyntax } from './spec-text-syntax';
import { yamlOpened } from './yaml-data';

export type SpecConversion =
  | {
      ok: true;
      text: string;
      /** Comment lines the text held that the result does not. */
      commentsLost: number;
    }
  | { ok: false; message: string };

/** How the result is indented — the editor's own two facts. */
export interface SpecConvertIndent {
  tabSize: number;
  insertSpaces: boolean;
}

class Refusal extends Error {}

/** A number as JSON itself would write it. */
const JSON_NUMBER = /^-?(0|[1-9]\d*)(\.\d+)?([eE][-+]?\d+)?$/;

function lineOf(text: string, node: { range?: [number, number, number] | null }): number {
  const offset = node.range?.[0] ?? 0;
  let line = 1;
  for (let index = text.indexOf('\n'); index !== -1 && index < offset; index = text.indexOf('\n', index + 1)) line++;
  return line;
}

interface JsonWrite {
  text: string;
  doc: Document;
  unit: string;
  /** Collections being written — an alias back into one would never end. */
  open: Set<unknown>;
}

function jsonScalar(node: Scalar, ctx: JsonWrite): string {
  const value = node.value;
  if (typeof value === 'bigint' || typeof value === 'number') {
    if (node.source !== undefined && JSON_NUMBER.test(node.source)) return node.source;
    if (typeof value === 'bigint') return value.toString();
    if (!Number.isFinite(value)) {
      throw new Refusal(`JSON has no spelling for ${node.source ?? String(value)} at line ${lineOf(ctx.text, node)}`);
    }
  }
  return JSON.stringify(value) ?? 'null';
}

/** A mapping key as JSON's string — a plain value by its text, as the parser itself reads a key. */
function jsonKey(key: unknown, ctx: JsonWrite): string {
  const node = isAlias(key) ? key.resolve(ctx.doc) : key;
  if (node === null || node === undefined) return '';
  if (!isScalar(node)) {
    const line = isNode(node) ? ` at line ${lineOf(ctx.text, node)}` : '';
    throw new Refusal(`A key that is a list or a mapping has no spelling in JSON${line}`);
  }
  return node.value === null ? '' : String(node.value);
}

function jsonCollection(node: YAMLMap | YAMLSeq, ctx: JsonWrite, indent: string): string {
  if (ctx.open.has(node)) throw new Refusal(`An alias holds itself at line ${lineOf(ctx.text, node)}`);
  const brackets = isMap(node) ? '{}' : '[]';
  if (node.items.length === 0) return brackets;
  ctx.open.add(node);
  const inner = indent + ctx.unit;
  const entries = isMap(node)
    ? node.items.map((pair) => `${JSON.stringify(jsonKey(pair.key, ctx))}: ${jsonNode(pair.value, ctx, inner)}`)
    : node.items.map((item) => jsonNode(item, ctx, inner));
  ctx.open.delete(node);
  return `${brackets[0]}\n${entries.map((entry) => inner + entry).join(',\n')}\n${indent}${brackets[1]}`;
}

function jsonNode(node: unknown, ctx: JsonWrite, indent: string): string {
  if (isAlias(node)) {
    const target = node.resolve(ctx.doc);
    if (target === undefined) throw new Refusal(`The alias *${node.source} names no anchor`);
    return jsonNode(target, ctx, indent);
  }
  if (isScalar(node)) return jsonScalar(node, ctx);
  if (isMap(node) || isSeq(node)) return jsonCollection(node, ctx, indent);
  return 'null';
}

function commentLines(comment: string | null | undefined): number {
  // A blank line between two comments reads as an empty line here; an
  // empty comment reads as a space.
  return comment ? comment.split('\n').filter((line) => line !== '').length : 0;
}

/** How many comment lines a document holds — read off its nodes, so a `#` inside a string is not one. */
export function countSpecComments(doc: Document): number {
  let count = commentLines(doc.commentBefore) + commentLines(doc.comment);
  visit(doc, {
    Node(_key, node) {
      count += commentLines(node.commentBefore) + commentLines(node.comment);
    },
  });
  return count;
}

function toJson(text: string, doc: Document, indent: SpecConvertIndent): SpecConversion {
  const unit = indent.insertSpaces ? ' '.repeat(indent.tabSize) : '\t';
  const body = jsonNode(doc.contents, { text, doc, unit, open: new Set() }, '');
  return { ok: true, text: `${body}\n`, commentsLost: countSpecComments(doc) };
}

function toYaml(doc: Document, indent: SpecConvertIndent): SpecConversion {
  yamlOpened(doc);
  return { ok: true, text: doc.toString({ indent: Math.max(1, indent.tabSize), lineWidth: 0 }), commentsLost: 0 };
}

/** The parser's sentence without the excerpt it draws under it. */
export function specParseSentence(message: string): string {
  return message.split('\n', 1)[0].replace(/:$/, '');
}

/**
 * A document written in a syntax. `text` is what the document was read
 * from, for the line a refusal names; empty for one read from no text.
 */
export function writeSpecDocument(
  text: string,
  doc: Document,
  to: SpecTextSyntax,
  indent: SpecConvertIndent,
): SpecConversion {
  try {
    return to === 'json' ? toJson(text, doc, indent) : toYaml(doc, indent);
  } catch (err) {
    if (err instanceof Refusal) return { ok: false, message: err.message };
    throw err;
  }
}

export function convertSpecText(text: string, to: SpecTextSyntax, indent: SpecConvertIndent): SpecConversion {
  const doc = parseDocument(text, { intAsBigInt: true });
  if (doc.errors.length > 0) return { ok: false, message: specParseSentence(doc.errors[0].message) };
  return writeSpecDocument(text, doc, to, indent);
}
