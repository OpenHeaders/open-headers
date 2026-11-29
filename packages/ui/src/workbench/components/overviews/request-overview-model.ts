/**
 * The request overview's list, as data: what a request collection or a
 * request folder holds at its own level, every request inside it at any
 * depth, and the kinds those requests are of.
 *
 * Built in ONE walk of the container's tree, once per change of the
 * tree or of a request's address. A request's name and address are
 * lower-cased here, so a keystroke in the search costs one `includes`
 * a request and no allocation.
 *
 * What a request HOLDS is not in the model: the search reads it off the
 * UI thread (`use-content-search`) and the list places what comes back
 * ({@link contentMatches}).
 */

import type { HttpMethod, TreeNode } from '@openheaders/core/types';
import type { SearchFirstHit } from '@openheaders/ui/shared/search';

export type OverviewRequestType = 'request' | 'grpc-request' | 'websocket-request' | 'mqtt-request' | 'graphql-request';

/** A request's kind as the list names it: the HTTP verb, or the family's code. */
export interface OverviewMark {
  /** What the filter keys on — `http:GET`, `grpc`, `websocket`, `socketio`, `mqtt`, `graphql`. */
  key: string;
  /** What the row and the chip say: the verb whole, or the sidebar's family code. */
  label: string;
}

export interface OverviewRequest {
  uid: string;
  name: string;
  type: OverviewRequestType;
  method?: HttpMethod;
  flavor?: 'raw' | 'socketio';
  mark: OverviewMark;
  /** Where the request goes, as it is written. */
  address: string;
  /** The folders between the container and the request, outermost first; none at the container's own level. */
  folders: readonly string[];
  /** Name and address, lower-cased — what the search reads. */
  haystack: string;
}

export interface OverviewFolder {
  uid: string;
  name: string;
  /** Requests inside it, at any depth. */
  requestCount: number;
}

export type OverviewRow =
  | { kind: 'folder'; folder: OverviewFolder }
  | { kind: 'request'; request: OverviewRequest }
  /** A request the search found by what it holds, with where. */
  | { kind: 'hit'; request: OverviewRequest; hit: SearchFirstHit };

export interface OverviewMarkCount extends OverviewMark {
  count: number;
}

export interface OverviewModel {
  /** The container's own level, in the tree's order. */
  level: readonly OverviewRow[];
  /** Every request inside, at any depth, in the tree's order. */
  requests: readonly OverviewRequest[];
  /** Folders inside, at any depth. */
  folderCount: number;
  /** The kinds the requests are of, each with how many — verbs first, then the families. */
  marks: readonly OverviewMarkCount[];
}

const VERB_ORDER: readonly string[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'];
const FAMILY_ORDER: readonly string[] = ['grpc', 'websocket', 'socketio', 'mqtt', 'graphql'];

const GRPC_MARK: OverviewMark = { key: 'grpc', label: 'gRPC' };
const WEBSOCKET_MARK: OverviewMark = { key: 'websocket', label: 'WS' };
const SOCKETIO_MARK: OverviewMark = { key: 'socketio', label: 'S.IO' };
const MQTT_MARK: OverviewMark = { key: 'mqtt', label: 'MQTT' };
const GRAPHQL_MARK: OverviewMark = { key: 'graphql', label: 'GQL' };

const HTTP_KEY_PREFIX = 'http:';

/** The verb a mark names; null for a family's. */
export function markVerb(mark: OverviewMark): string | null {
  return mark.key.startsWith(HTTP_KEY_PREFIX) ? mark.label : null;
}

function requestOf(
  node: TreeNode,
  folders: readonly string[],
  addressOf: (uid: string) => string,
): OverviewRequest | null {
  let mark: OverviewMark;
  let method: HttpMethod | undefined;
  let flavor: 'raw' | 'socketio' | undefined;
  switch (node.type) {
    case 'request':
      mark = { key: `${HTTP_KEY_PREFIX}${node.method}`, label: node.method };
      method = node.method;
      break;
    case 'grpc-request':
      mark = GRPC_MARK;
      break;
    case 'websocket-request':
      mark = node.flavor === 'socketio' ? SOCKETIO_MARK : WEBSOCKET_MARK;
      flavor = node.flavor;
      break;
    case 'mqtt-request':
      mark = MQTT_MARK;
      break;
    case 'graphql-request':
      mark = GRAPHQL_MARK;
      break;
    default:
      return null;
  }
  const address = addressOf(node.uid);
  return {
    uid: node.uid,
    name: node.name,
    type: node.type,
    method,
    flavor,
    mark,
    address,
    folders,
    haystack: `${node.name}\n${address}`.toLowerCase(),
  };
}

/** Verbs in the order a person expects them, an unusual verb after them by name, then the families. */
function markRank(mark: OverviewMark): [number, number, string] {
  const verb = markVerb(mark);
  if (verb === null) return [2, FAMILY_ORDER.indexOf(mark.key), ''];
  const known = VERB_ORDER.indexOf(verb);
  return known === -1 ? [1, 0, verb] : [0, known, ''];
}

function compareMarks(a: OverviewMark, b: OverviewMark): number {
  const [groupA, placeA, nameA] = markRank(a);
  const [groupB, placeB, nameB] = markRank(b);
  return groupA - groupB || placeA - placeB || nameA.localeCompare(nameB);
}

export function buildOverviewModel(nodes: readonly TreeNode[], addressOf: (uid: string) => string): OverviewModel {
  const requests: OverviewRequest[] = [];
  const counts = new Map<string, OverviewMarkCount>();
  let folderCount = 0;

  const collect = (node: TreeNode, folders: readonly string[]): OverviewRequest | null => {
    const request = requestOf(node, folders, addressOf);
    if (request === null) return null;
    requests.push(request);
    const held = counts.get(request.mark.key);
    if (held === undefined) counts.set(request.mark.key, { ...request.mark, count: 1 });
    else held.count += 1;
    return request;
  };

  const walk = (children: readonly TreeNode[], folders: readonly string[]): void => {
    for (const node of children) {
      if (node.type === 'folder') {
        folderCount += 1;
        walk(node.children, [...folders, node.name]);
      } else {
        collect(node, folders);
      }
    }
  };

  const level: OverviewRow[] = [];
  for (const node of nodes) {
    if (node.type === 'folder') {
      folderCount += 1;
      const before = requests.length;
      walk(node.children, [node.name]);
      level.push({
        kind: 'folder',
        folder: { uid: node.uid, name: node.name, requestCount: requests.length - before },
      });
      continue;
    }
    const request = collect(node, []);
    if (request !== null) level.push({ kind: 'request', request });
  }

  return { level, requests, folderCount, marks: [...counts.values()].sort(compareMarks) };
}

/** The requests a search and a set of kinds leave, in the tree's order; an empty set of kinds leaves every kind. */
export function matchingRequests(
  requests: readonly OverviewRequest[],
  query: string,
  markKeys: ReadonlySet<string>,
): OverviewRequest[] {
  const needle = query.trim().toLowerCase();
  const out: OverviewRequest[] = [];
  for (const request of requests) {
    if (markKeys.size > 0 && !markKeys.has(request.mark.key)) continue;
    if (needle !== '' && !request.haystack.includes(needle)) continue;
    out.push(request);
  }
  return out;
}

/**
 * The requests a search found by what they hold alone, in the tree's
 * order — the rows that stand after {@link matchingRequests}'. A
 * request its name or its address already answers for is not among
 * them: it keeps its address.
 */
export function contentMatches(
  requests: readonly OverviewRequest[],
  query: string,
  markKeys: ReadonlySet<string>,
  hits: ReadonlyMap<string, SearchFirstHit>,
): OverviewRow[] {
  const out: OverviewRow[] = [];
  if (hits.size === 0) return out;
  const needle = query.trim().toLowerCase();
  for (const request of requests) {
    const hit = hits.get(request.uid);
    if (hit === undefined) continue;
    if (markKeys.size > 0 && !markKeys.has(request.mark.key)) continue;
    if (request.haystack.includes(needle)) continue;
    out.push({ kind: 'hit', request, hit });
  }
  return out;
}
