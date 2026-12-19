/**
 * The API Requests tree's rows: each collection, and under an open one
 * its folders and its requests of every kind in their one order; under an
 * open request the responses saved from it; under an open container that
 * holds nothing, the block that says so.
 *
 * A walk over the one tree all request kinds share. A row carries what
 * its face reads of what it stands for, each record read once by uid.
 */

import type {
  TreeNode as CoreTreeNode,
  GraphqlRequest,
  GrpcRequest,
  HttpMethod,
  MqttRequest,
  Request,
  WebSocketRequest,
} from '@openheaders/core/types';
import type { TreeRow } from '../../rows/tree-row';
import { blockPlaces, type EmptyBlockPlaces } from '../empty-block';

export const REQUESTS_TREE = 'requests';

export interface RequestCollectionFacts {
  readonly type: 'collection';
  readonly uid: string;
  readonly path: string;
  /** This device holds the collection back — the row says so. */
  readonly held: boolean;
  /** A trust stands on the collection that this device can take back. */
  readonly trusted: boolean;
}

export interface RequestFolderFacts {
  readonly type: 'folder';
  readonly uid: string;
  readonly path: string;
  readonly collectionId: string;
}

interface LeafFacts {
  readonly uid: string;
  readonly dirty: boolean;
  /** Responses are saved under the request: its row opens. */
  readonly hasExamples: boolean;
}

export interface HttpRequestFacts extends LeafFacts {
  readonly type: 'request';
  readonly method: HttpMethod;
  /** The request's record; absent until it has reached the page. */
  readonly request: Request | undefined;
}

export interface GraphqlRequestFacts extends LeafFacts {
  readonly type: 'graphql-request';
  readonly request: GraphqlRequest | undefined;
}

export interface GrpcRequestFacts extends LeafFacts {
  readonly type: 'grpc-request';
  readonly request: GrpcRequest | undefined;
}

export interface WebSocketRequestFacts extends LeafFacts {
  readonly type: 'websocket-request';
  readonly flavor: 'raw' | 'socketio';
  readonly request: WebSocketRequest | undefined;
}

export interface MqttRequestFacts extends LeafFacts {
  readonly type: 'mqtt-request';
  readonly request: MqttRequest | undefined;
}

/** The kind of exchange a saved response was captured from. */
export type ExampleFamily = 'http' | 'grpc' | 'websocket' | 'mqtt';

export interface ExampleFacts {
  readonly type: 'example';
  readonly family: ExampleFamily;
  readonly uid: string;
  /** The request the response was saved from. */
  readonly requestUid: string;
}

export interface RequestEmptyFacts {
  readonly type: 'empty';
  readonly container: 'collection' | 'folder';
  readonly path: string;
  readonly collectionId: string;
}

export type RequestContainerFacts = RequestCollectionFacts | RequestFolderFacts;
export type SessionRequestFacts = GrpcRequestFacts | WebSocketRequestFacts | MqttRequestFacts;

export interface RequestsRow extends TreeRow {
  readonly tree: typeof REQUESTS_TREE;
  readonly of:
    | RequestContainerFacts
    | HttpRequestFacts
    | GraphqlRequestFacts
    | SessionRequestFacts
    | ExampleFacts
    | RequestEmptyFacts;
}

export function isRequestsRow(row: TreeRow): row is RequestsRow {
  return row.tree === REQUESTS_TREE;
}

/** A saved response as a row reads it. */
interface NamedExample {
  uid: string;
  name: string;
}

type ExamplesByRequest = ReadonlyMap<string, readonly NamedExample[]>;

export interface RequestRowsInput {
  trees: readonly { uid: string; name: string; path: string; tree: CoreTreeNode[] }[];
  requestsByUid: ReadonlyMap<string, Request>;
  grpcRequestsByUid: ReadonlyMap<string, GrpcRequest>;
  webSocketRequestsByUid: ReadonlyMap<string, WebSocketRequest>;
  mqttRequestsByUid: ReadonlyMap<string, MqttRequest>;
  graphqlRequestsByUid: ReadonlyMap<string, GraphqlRequest>;
  /** Saved responses by the request they were saved from, capture order — one map a kind of exchange. */
  examples: Readonly<Record<ExampleFamily, ExamplesByRequest>>;
  dirtyRequestUids: ReadonlySet<string> | undefined;
  /** Whether this device holds a collection back; false for all until the record is known. */
  isHeld: (collectionUid: string) => boolean;
  /** Whether a trust of this device stands on a collection. */
  isTrusted: (collectionUid: string) => boolean;
  /** The places an empty container's block takes: what the person may add there decides it. */
  emptyPlaces: EmptyBlockPlaces;
  isExpandedKey: (id: string) => boolean;
  /** Lower-cased filter the rows are cut to; empty keeps every row its expansion shows. */
  lowerFilter: string;
}

const EXAMPLE_ID_PREFIX: Record<ExampleFamily, string> = {
  http: 'resp-example-',
  grpc: 'grpc-example-',
  websocket: 'ws-example-',
  mqtt: 'mqtt-example-',
};

const NO_EXAMPLES: readonly NamedExample[] = [];

/** Filter-mode pruning: no empty containers under a live filter. */
function subtreeHasRequestMatch(nodes: readonly CoreTreeNode[], lowerFilter: string): boolean {
  for (const node of nodes) {
    if (node.type === 'folder') {
      if (node.name.toLowerCase().includes(lowerFilter)) return true;
      if (subtreeHasRequestMatch(node.children, lowerFilter)) return true;
    } else if (node.type !== 'rule' && node.type !== 'template' && node.name.toLowerCase().includes(lowerFilter)) {
      return true;
    }
  }
  return false;
}

export function requestRows(input: RequestRowsInput): RequestsRow[] {
  const { lowerFilter } = input;
  const rows: RequestsRow[] = [];
  const dirty = (uid: string): boolean => input.dirtyRequestUids?.has(uid) ?? false;

  /** A request's row, and under it — while it is open — the responses saved from it. */
  const leaf = (
    id: string,
    name: string,
    depth: number,
    parentId: string,
    family: ExampleFamily,
    facts: (leafFacts: LeafFacts) => RequestsRow['of'],
    uid: string,
  ): void => {
    const examples = input.examples[family].get(uid) ?? NO_EXAMPLES;
    const hasExamples = examples.length > 0;
    rows.push({
      id,
      tree: REQUESTS_TREE,
      kind: 'leaf',
      label: name,
      depth,
      expandable: hasExamples,
      parentId,
      of: facts({ uid, dirty: dirty(uid), hasExamples }),
    });
    if (!hasExamples || !input.isExpandedKey(id)) return;
    for (const example of examples) {
      rows.push({
        id: `${EXAMPLE_ID_PREFIX[family]}${example.uid}`,
        tree: REQUESTS_TREE,
        kind: 'leaf',
        label: example.name,
        depth: depth + 1,
        expandable: false,
        parentId: id,
        of: { type: 'example', family, uid: example.uid, requestUid: uid },
      });
    }
  };

  const walk = (nodes: readonly CoreTreeNode[], depth: number, parentId: string, collectionId: string): number => {
    let listed = 0;
    for (const node of nodes) {
      if (node.type === 'folder') {
        if (
          lowerFilter &&
          !node.name.toLowerCase().includes(lowerFilter) &&
          !subtreeHasRequestMatch(node.children, lowerFilter)
        ) {
          continue;
        }
        const id = `req-folder-${node.uid}`;
        rows.push({
          id,
          tree: REQUESTS_TREE,
          kind: 'folder',
          label: node.name,
          depth,
          expandable: true,
          parentId,
          of: { type: 'folder', uid: node.uid, path: node.path, collectionId },
        });
        listed += 1;
        if (!input.isExpandedKey(id)) continue;
        const children = walk(node.children, depth + 1, id, collectionId);
        // The block only where the folder is TRULY empty in the data — a folder whose
        // children merely don't match the live filter shows nothing (the scaffold would lie).
        if (children === 0 && (!lowerFilter || node.children.length === 0)) {
          rows.push({
            id: `${id}-empty`,
            tree: REQUESTS_TREE,
            kind: 'placeholder',
            label: '',
            depth: depth + 1,
            expandable: false,
            parentId: id,
            ...blockPlaces(input.emptyPlaces.folder),
            of: { type: 'empty', container: 'folder', path: node.path, collectionId },
          });
        }
        continue;
      }
      if (node.type === 'rule' || node.type === 'template') continue;
      if (lowerFilter && !node.name.toLowerCase().includes(lowerFilter)) continue;
      listed += 1;
      const { uid, name } = node;
      if (node.type === 'request') {
        const { method } = node;
        leaf(
          `request-${uid}`,
          name,
          depth,
          parentId,
          'http',
          (facts) => ({ type: 'request', ...facts, method, request: input.requestsByUid.get(uid) }),
          uid,
        );
      } else if (node.type === 'graphql-request') {
        // A GraphQL send is an HTTP exchange — its captures are HTTP response
        // examples keyed by this request's uid, nested as under an HTTP request row.
        leaf(
          `graphql-request-${uid}`,
          name,
          depth,
          parentId,
          'http',
          (facts) => ({ type: 'graphql-request', ...facts, request: input.graphqlRequestsByUid.get(uid) }),
          uid,
        );
      } else if (node.type === 'grpc-request') {
        leaf(
          `grpc-request-${uid}`,
          name,
          depth,
          parentId,
          'grpc',
          (facts) => ({ type: 'grpc-request', ...facts, request: input.grpcRequestsByUid.get(uid) }),
          uid,
        );
      } else if (node.type === 'websocket-request') {
        const { flavor } = node;
        leaf(
          `websocket-request-${uid}`,
          name,
          depth,
          parentId,
          'websocket',
          (facts) => ({
            type: 'websocket-request',
            ...facts,
            flavor,
            request: input.webSocketRequestsByUid.get(uid),
          }),
          uid,
        );
      } else {
        leaf(
          `mqtt-request-${uid}`,
          name,
          depth,
          parentId,
          'mqtt',
          (facts) => ({ type: 'mqtt-request', ...facts, request: input.mqttRequestsByUid.get(uid) }),
          uid,
        );
      }
    }
    return listed;
  };

  for (const collection of input.trees) {
    if (
      lowerFilter &&
      !collection.name.toLowerCase().includes(lowerFilter) &&
      !subtreeHasRequestMatch(collection.tree, lowerFilter)
    ) {
      continue;
    }
    const id = `req-col-${collection.uid}`;
    rows.push({
      id,
      tree: REQUESTS_TREE,
      kind: 'group',
      label: collection.name,
      depth: 0,
      expandable: true,
      of: {
        type: 'collection',
        uid: collection.uid,
        path: collection.path,
        held: input.isHeld(collection.uid),
        trusted: input.isTrusted(collection.uid),
      },
    });
    if (!input.isExpandedKey(id)) continue;
    const children = walk(collection.tree, 1, id, collection.uid);
    if (children === 0 && (!lowerFilter || collection.tree.length === 0)) {
      rows.push({
        id: `${id}-empty`,
        tree: REQUESTS_TREE,
        kind: 'placeholder',
        label: '',
        depth: 1,
        expandable: false,
        parentId: id,
        ...blockPlaces(input.emptyPlaces.collection),
        of: { type: 'empty', container: 'collection', path: collection.path, collectionId: collection.uid },
      });
    }
  }

  return rows;
}
