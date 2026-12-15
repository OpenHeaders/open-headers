/**
 * Where a scaffolded part lands in a YAML text — the placement half of
 * an outline row's Add, shared by the formats written in YAML. A
 * format says WHAT to write and under which section (`YamlInsertPlan`);
 * this module says WHERE, and knows nothing of any format.
 *
 * The spot comes from the same `yaml.parseDocument` AST ranges the
 * outlines derive from: a block collection's nodeEnd sits at the start
 * of the line after its last child (trailing newline included, a blank
 * line that follows left out), so appends insert there with the last
 * child's line prefix as the indentation source — `- ` sequence markers
 * ride the prefix. Absent sections are created (nested wrappers
 * included) at the document tail. A section's path may step through a
 * sequence by an item's index, into the mapping that item is.
 *
 * No plan where a section exists as a flow collection or holds a
 * scalar: the text would have to be rewritten, not added to.
 */

import type { Pair, YAMLMap, YAMLSeq } from 'yaml';
import { isMap, isScalar, isSeq, parseDocument, stringify } from 'yaml';
import type { SpecInsertion, SpecSnippet } from './spec-insertion';

/** The section a part lands in: its key path from the root, and whether its entries are `- ` items. */
export interface YamlSection {
  path: string[];
  seq: boolean;
}

export interface YamlInsertPlan {
  snippet: SpecSnippet;
  section: YamlSection;
}

export function keyString(pair: Pair): string | null {
  return isScalar(pair.key) && (typeof pair.key.value === 'string' || typeof pair.key.value === 'number')
    ? String(pair.key.value)
    : null;
}

export function findPair(map: YAMLMap, key: string): Pair | null {
  return map.items.find((item) => keyString(item) === key) ?? null;
}

/** Existing keys of a map section — uniqueness source. */
export function mapKeys(map: YAMLMap): Set<string> {
  const keys = new Set<string>();
  for (const item of map.items) {
    const key = keyString(item);
    if (key !== null) keys.add(key);
  }
  return keys;
}

/** The map a key path leads to from the root; null where a level is absent or no map. */
export function mapAt(root: YAMLMap, keyPath: string[]): YAMLMap | null {
  let map: YAMLMap | null = root;
  for (const key of keyPath) {
    if (!map) return null;
    const pair: Pair | null = findPair(map, key);
    map = pair && isMap(pair.value) ? pair.value : null;
  }
  return map;
}

/** The keys of the map a key path leads to — empty where there is none. */
export function keysAt(root: YAMLMap, keyPath: string[]): Set<string> {
  const map = mapAt(root, keyPath);
  return map ? mapKeys(map) : new Set();
}

/** A string as one YAML scalar on its line, quoted only where the text needs it. */
export function yamlScalar(value: string): string {
  // A line break would make the writer answer with a block; a JSON string is a YAML scalar too.
  if (/[\r\n]/.test(value)) return JSON.stringify(value);
  return stringify(value, { lineWidth: 0, singleQuote: true }).trimEnd();
}

/** The root mapping of a text; null while it does not parse to one. */
export function parseYamlRoot(content: string): YAMLMap | null {
  const doc = parseDocument(content);
  return doc.errors.length > 0 || !isMap(doc.contents) ? null : doc.contents;
}

/** A node's place in the text: where it starts, where its value ends, where the node ends. */
export function nodeRange(node: unknown): [number, number, number] | null {
  if (node !== null && typeof node === 'object' && 'range' in node) {
    const range = (node as { range?: [number, number, number] | null }).range;
    if (Array.isArray(range)) return range;
  }
  return null;
}

/** Where the line a place is on starts. */
export function lineStart(content: string, offset: number): number {
  return content.lastIndexOf('\n', offset - 1) + 1;
}

interface Spot {
  insertAt: number;
  /** First inserted line's full prefix (spaces, `- ` for seq entries). */
  firstPrefix: string;
  /** Continuation lines' indentation (spaces of firstPrefix's width). */
  restIndent: string;
  /** Wrapper lines to emit before the snippet (absent section keys). */
  wrapperLines: string[];
}

/** Append spot inside an existing block collection with ≥1 item. */
function appendSpot(content: string, collection: YAMLMap | YAMLSeq): Spot | null {
  const items = collection.items as unknown[];
  if (items.length === 0 || collection.flow) return null;
  const last = items[items.length - 1];
  // Map items are Pairs (no range) — anchor on the key; seq items are
  // nodes with their own range.
  const lastPair = last as Pair;
  const anchor = isSeq(collection) ? nodeRange(last) : (nodeRange(lastPair.key) ?? nodeRange(lastPair.value));
  const end = nodeRange(collection);
  if (!anchor || !end) return null;
  const start = lineStart(content, anchor[0]);
  const firstPrefix = content.slice(start, anchor[0]);
  return {
    insertAt: end[2],
    firstPrefix,
    restIndent: ' '.repeat(firstPrefix.length),
    wrapperLines: [],
  };
}

/** Spot right after a key whose value is empty (plain `paths:`). */
function afterKeySpot(content: string, pair: Pair, seqEntry: boolean): Spot | null {
  const keyRange = nodeRange(pair.key);
  if (!keyRange) return null;
  const keyColumn = keyRange[0] - lineStart(content, keyRange[0]);
  const newline = content.indexOf('\n', keyRange[1]);
  const insertAt = newline === -1 ? content.length : newline + 1;
  const indent = ' '.repeat(keyColumn + 2);
  return {
    insertAt,
    // Scaffold convention: the `- ` marker sits at the child indent,
    // entry content two deeper.
    firstPrefix: seqEntry ? `${indent}- ` : indent,
    restIndent: seqEntry ? `${indent}  ` : indent,
    wrapperLines: [],
  };
}

/** Emit wrapper key lines for the missing tail of a key-path, stepping
 *  the indentation down to where the snippet's entries land. */
function wrapRemainder(spot: Spot, missing: string[], seqEntry: boolean, atRoot = false): Spot {
  const wrapperLines = [...spot.wrapperLines];
  // A key is written under the keys beside it: the prefix of a mapping's last key may hold a sequence's `- `.
  let indent = atRoot ? '' : spot.restIndent;
  for (const key of missing) {
    wrapperLines.push(`${indent}${key}:`);
    indent = `${indent}  `;
  }
  return {
    insertAt: spot.insertAt,
    firstPrefix: seqEntry ? `${indent}- ` : indent,
    restIndent: seqEntry ? `${indent}  ` : indent,
    wrapperLines,
  };
}

/**
 * Resolve the spot for a section key-path from the root, creating the
 * missing tail levels as wrapper lines.
 */
function sectionSpot(content: string, root: YAMLMap, { path: keyPath, seq: seqEntry }: YamlSection): Spot | null {
  let map = root;
  for (let depth = 0; depth < keyPath.length; depth++) {
    const pair = findPair(map, keyPath[depth]);
    const isLeaf = depth === keyPath.length - 1;
    if (pair) {
      const value = pair.value;
      if (isLeaf) {
        if ((isSeq(value) || isMap(value)) && value.items.length > 0) {
          if (value.flow) return null;
          return appendSpot(content, value);
        }
        if ((isSeq(value) || isMap(value)) && value.flow) return null;
        if (value !== null && !isScalar(value)) return null;
        if (isScalar(value) && value.value !== null) return null;
        return afterKeySpot(content, pair, seqEntry);
      }
      if (isMap(value)) {
        map = value;
        continue;
      }
      // A sequence's index names its item: the path goes on in the mapping that item is.
      const item = isSeq(value) ? value.items[Number(keyPath[depth + 1])] : undefined;
      if (isMap(item)) {
        if (depth + 1 === keyPath.length - 1) {
          // The path ends at the item: an entry lands as the last of the mapping the item is, under the
          // keys beside it — the last of them may stand on the item's `- `.
          const spot = seqEntry || item.flow ? null : appendSpot(content, item);
          return spot === null ? null : { ...spot, firstPrefix: spot.restIndent };
        }
        map = item;
        depth += 1;
        continue;
      }
      if (value === null || (isScalar(value) && value.value === null)) {
        // Existing empty wrapper (`components:`) — create the rest
        // of the path under it.
        const spot = afterKeySpot(content, pair, false);
        if (!spot) return null;
        return wrapRemainder(spot, keyPath.slice(depth + 1), seqEntry);
      }
      return null;
    }
    // Key absent from this level: create the remainder. At the root,
    // that means appending a new top-level section at the document
    // tail; deeper, appending inside the resolved map.
    if (map === root) {
      const insertAt = content.length;
      const spot: Spot = { insertAt, firstPrefix: '', restIndent: '', wrapperLines: [] };
      return wrapRemainder(spot, keyPath.slice(depth), seqEntry, true);
    }
    const container = appendSpot(content, map);
    if (!container) return null;
    return wrapRemainder(container, keyPath.slice(depth), seqEntry);
  }
  return null;
}

/** A plan as an edit of `content`, whose root mapping is `root`; null where the section takes no added text. */
export function placeYamlSnippet(content: string, root: YAMLMap, plan: YamlInsertPlan): SpecInsertion | null {
  const spot = sectionSpot(content, root, plan.section);
  if (!spot) return null;
  const { lines, token, headed } = plan.snippet;
  const wrappers = spot.wrapperLines.map((line) => `${line}\n`).join('');
  // Splicing mid-document always lands at a line start (nodeEnd /
  // after-key-newline); only a tail append can meet a missing final
  // newline.
  const lead = spot.insertAt > 0 && content[spot.insertAt - 1] !== '\n' ? `\n${wrappers}` : wrappers;
  // A line that says nothing stays empty: lines a format writes again as they stood may hold one.
  const body = `${lines
    .map((line, i) => (i === 0 ? `${spot.firstPrefix}${line}` : line === '' ? '' : `${spot.restIndent}${line}`))
    .join('\n')}\n`;
  // The token is the snippet's: a wrapper key is never what gets selected.
  const selectionStart = spot.insertAt + lead.length + body.indexOf(token);
  return {
    offset: spot.insertAt,
    text: `${lead}${body}`,
    selectionStart,
    selectionEnd: selectionStart + token.length,
    ...(headed === true ? { part: spot.insertAt + lead.length + spot.firstPrefix.length } : {}),
  };
}
