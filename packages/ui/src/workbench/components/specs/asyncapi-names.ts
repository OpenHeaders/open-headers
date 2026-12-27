/**
 * AsyncAPI's names — what a text that names parts by their names
 * (`asyncapi-rule`) writes anew when such a part goes by another name,
 * and the other word an operation its channel writes can be written
 * under; read off the text's own syntax. A reference to a part is the
 * syntax's to follow (`yaml-references`); a name is the format's.
 *
 * A server of the document's own is named by the channels that list it
 * (`@openheaders/core/asyncapi`): each item of such a list that is its
 * name. A reusable security scheme is named by the ways to sign in that
 * need it — a server's, an operation's, an operation's trait's: each
 * key of a way that is its name. Each is written anew over its own
 * stretch, as the text writes a word there.
 *
 * A channel writes an operation under the word for its direction, one
 * under each word at most: the operation can be written under the other
 * word while its channel writes none there.
 */

import {
  ASYNCAPI_CHANNEL_SERVERS,
  ASYNCAPI_SECURITY,
  type AsyncApiRule,
  asyncApiAsksSchemes,
  asyncApiChannelOperationKeys,
  asyncApiChannelOperationRoom,
  asyncApiNamesServers,
  asyncApiOperationWrittenAt,
} from '@openheaders/core/asyncapi';
import type { YAMLMap } from 'yaml';
import { isMap, isScalar, isSeq } from 'yaml';
import { asyncApiRuleWritten } from './asyncapi-insert';
import type { SpecReplacement } from './spec-insertion';
import { yamlFlowWord } from './yaml-flow-list';
import { findPair, keyString, mapAt, mapKeys, nodeRange, yamlScalar } from './yaml-insert';

/** The sections whose entries name a part by its name, or hold an operation that does. */
const SECTIONS = [
  ['servers'],
  ['channels'],
  ['components', 'servers'],
  ['components', 'channels'],
  ['components', 'operationTraits'],
];

interface Holder {
  path: string[];
  map: YAMLMap;
}

/** Every entry of those sections, and under each the operations a channel writes itself. */
function holders(root: YAMLMap, rule: AsyncApiRule): Holder[] {
  const found: Holder[] = [];
  for (const section of SECTIONS) {
    for (const pair of mapAt(root, section)?.items ?? []) {
      const name = keyString(pair);
      if (name === null || !isMap(pair.value)) continue;
      found.push({ path: [...section, name], map: pair.value });
      for (const key of asyncApiChannelOperationKeys(rule)) {
        const written = findPair(pair.value, key)?.value;
        if (isMap(written)) found.push({ path: [...section, name, key], map: written });
      }
    }
  }
  return found;
}

/** A word written over a node, as the text writes one where the node stands. */
function over(node: unknown, name: string, flow: boolean): SpecReplacement[] {
  const range = nodeRange(node);
  return range === null
    ? []
    : [{ offset: range[0], end: range[1], text: flow ? yamlFlowWord(name) : yamlScalar(name) }];
}

/** The items of the list a part writes under `key` that are the word `old`, each saying `name`. */
function wordsNamed(part: YAMLMap, key: string, old: string, name: string): SpecReplacement[] {
  const listed = findPair(part, key)?.value;
  if (!isSeq(listed)) return [];
  return listed.items.flatMap((item) =>
    isScalar(item) && item.value === old ? over(item, name, listed.flow === true) : [],
  );
}

/** The keys of the ways a part writes under `key` that are the name `old`, each saying `name`. */
function keysNamed(part: YAMLMap, key: string, old: string, name: string): SpecReplacement[] {
  const ways = findPair(part, key)?.value;
  if (!isSeq(ways)) return [];
  return ways.items.flatMap((way) => {
    const named = isMap(way) ? findPair(way, old) : null;
    return named === null || !isMap(way) ? [] : over(named.key, name, way.flow === true || ways.flow === true);
  });
}

/**
 * What names by its name the part written at `place`, saying `name` for
 * it, in the order the text writes them: none for a part nothing names
 * so, and in a text that names its parts by reference.
 */
export function asyncApiNamedUses(root: YAMLMap, place: readonly string[], name: string): SpecReplacement[] {
  const rule = asyncApiRuleWritten(root);
  const old = place[place.length - 1];
  if (rule === null || !rule.byName || old === undefined) return [];
  const server = place.length === 2 && place[0] === 'servers';
  const scheme = place.length === 3 && place[0] === 'components' && place[1] === 'securitySchemes';
  if (!server && !scheme) return [];
  const uses = holders(root, rule).flatMap(({ path, map }) => {
    if (server) return asyncApiNamesServers(rule, path) ? wordsNamed(map, ASYNCAPI_CHANNEL_SERVERS, old, name) : [];
    return asyncApiAsksSchemes(rule, path) ? keysNamed(map, ASYNCAPI_SECURITY, old, name) : [];
  });
  return uses.sort((a, b) => a.offset - b.offset);
}

/**
 * The word the operation written at a place can be written under in
 * place of its own: the one its channel has room for. Null for a place
 * that holds no operation a channel writes, and where its channel
 * writes one under each word.
 */
export function asyncApiOperationTurn(root: YAMLMap, path: readonly string[]): string | null {
  const rule = asyncApiRuleWritten(root);
  if (rule === null || asyncApiOperationWrittenAt(rule, path) === null) return null;
  const channel = mapAt(root, path.slice(0, -1));
  return channel === null ? null : (asyncApiChannelOperationRoom(rule, [...mapKeys(channel)])?.key ?? null);
}
