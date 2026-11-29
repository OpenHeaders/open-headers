/**
 * The request overview's list as data: the container's own level, every
 * request inside it at any depth with the folders it lives in, the
 * kinds they are of, what a search and a set of kinds leave, and where
 * the requests found by what they hold stand.
 */

import type { TreeNode } from '@openheaders/core/types';
import type { SearchFirstHit } from '@openheaders/ui/shared/search';
import {
  buildOverviewModel,
  contentMatches,
  matchingRequests,
} from '@openheaders/ui/workbench/components/overviews/request-overview-model';
import { describe, expect, it } from 'vitest';

const ADDRESSES: Record<string, string> = {
  reqping1: 'https://api.openheaders.io/healthz',
  reqlist1: 'https://api.openheaders.io/v1/accounts',
  reqmake1: 'https://api.openheaders.io/v1/accounts',
  reqrfnd1: 'https://api.openheaders.io/v1/charges/{{chargeId}}/refunds',
  reqpurge: 'https://api.openheaders.io/v1/cache',
  grpwatch: 'grpc.openheaders.io:443 · LedgerService/Watch',
  wsstream: 'wss://events.openheaders.io/v1/stream',
  siochat1: 'wss://events.openheaders.io/socket.io',
  mqttdev1: 'mqtts://broker.openheaders.io:8883',
  gqltenan: 'https://api.openheaders.io/graphql',
};

const TREE: TreeNode[] = [
  {
    type: 'folder',
    uid: 'fldacct1',
    name: 'Accounts',
    path: 'requests/smoke/accounts',
    children: [
      { type: 'request', uid: 'reqlist1', name: 'List accounts', path: 'requests/smoke/accounts/list', method: 'GET' },
      {
        type: 'request',
        uid: 'reqmake1',
        name: 'Create account',
        path: 'requests/smoke/accounts/make',
        method: 'POST',
      },
    ],
  },
  {
    type: 'folder',
    uid: 'fldpaym1',
    name: 'Payments',
    path: 'requests/smoke/payments',
    children: [
      {
        type: 'folder',
        uid: 'fldrfnd1',
        name: 'Refunds',
        path: 'requests/smoke/payments/refunds',
        children: [
          {
            type: 'request',
            uid: 'reqrfnd1',
            name: 'Refund a charge',
            path: 'requests/smoke/payments/refunds/refund',
            method: 'POST',
          },
        ],
      },
    ],
  },
  { type: 'folder', uid: 'fldempty', name: 'Later', path: 'requests/smoke/later', children: [] },
  { type: 'graphql-request', uid: 'gqltenan', name: 'Tenant with its accounts', path: 'requests/smoke/tenant' },
  { type: 'mqtt-request', uid: 'mqttdev1', name: 'Device telemetry', path: 'requests/smoke/telemetry' },
  { type: 'websocket-request', uid: 'siochat1', name: 'Support chat', path: 'requests/smoke/chat', flavor: 'socketio' },
  { type: 'websocket-request', uid: 'wsstream', name: 'Event stream', path: 'requests/smoke/stream', flavor: 'raw' },
  { type: 'grpc-request', uid: 'grpwatch', name: 'Watch ledger', path: 'requests/smoke/watch' },
  { type: 'request', uid: 'reqpurge', name: 'Purge the cache', path: 'requests/smoke/purge', method: 'PURGE' },
  { type: 'request', uid: 'reqping1', name: 'Health check', path: 'requests/smoke/ping', method: 'GET' },
];

const model = buildOverviewModel(TREE, (uid) => ADDRESSES[uid] ?? '');

describe('buildOverviewModel', () => {
  it('lists the container’s own level in the tree’s order, a folder with the requests inside it at any depth', () => {
    expect(
      model.level.map((row) =>
        row.kind === 'folder' ? `${row.folder.name}:${row.folder.requestCount}` : row.request.name,
      ),
    ).toEqual([
      'Accounts:2',
      'Payments:1',
      'Later:0',
      'Tenant with its accounts',
      'Device telemetry',
      'Support chat',
      'Event stream',
      'Watch ledger',
      'Purge the cache',
      'Health check',
    ]);
  });

  it('holds every request inside, each with the folders it lives in', () => {
    expect(model.requests).toHaveLength(10);
    expect(model.folderCount).toBe(4);
    const refund = model.requests.find((request) => request.uid === 'reqrfnd1');
    expect(refund?.folders).toEqual(['Payments', 'Refunds']);
    expect(refund?.address).toBe('https://api.openheaders.io/v1/charges/{{chargeId}}/refunds');
    expect(model.requests.find((request) => request.uid === 'reqping1')?.folders).toEqual([]);
  });

  it('counts the kinds: the usual verbs in their order, an unusual verb after them, then the families', () => {
    expect(model.marks.map((mark) => `${mark.label}:${mark.count}`)).toEqual([
      'GET:2',
      'POST:2',
      'PURGE:1',
      'gRPC:1',
      'WS:1',
      'S.IO:1',
      'MQTT:1',
      'GQL:1',
    ]);
  });

  it('keeps a verb apart from a family of the same letters', () => {
    const lookalike = buildOverviewModel(
      [
        { type: 'request', uid: 'reqverb1', name: 'A verb named MQTT', path: 'requests/smoke/verb', method: 'MQTT' },
        { type: 'mqtt-request', uid: 'mqttdev1', name: 'Device telemetry', path: 'requests/smoke/telemetry' },
      ],
      () => '',
    );
    expect(lookalike.marks.map((mark) => mark.key)).toEqual(['http:MQTT', 'mqtt']);
  });
});

describe('matchingRequests', () => {
  const names = (query: string, kinds: string[] = []) =>
    matchingRequests(model.requests, query, new Set(kinds)).map((request) => request.name);

  it('reads the name and the address, in any case, at any depth', () => {
    expect(names('ACCOUNT')).toEqual(['List accounts', 'Create account', 'Tenant with its accounts']);
    expect(names('chargeid')).toEqual(['Refund a charge']);
    expect(names('  healthz ')).toEqual(['Health check']);
  });

  it('leaves the kinds asked for; none asked for is every kind', () => {
    expect(names('', ['http:POST'])).toEqual(['Create account', 'Refund a charge']);
    expect(names('', ['http:POST', 'grpc'])).toEqual(['Create account', 'Refund a charge', 'Watch ledger']);
    expect(names('')).toHaveLength(10);
  });

  it('holds a search and a kind together', () => {
    expect(names('account', ['http:GET'])).toEqual(['List accounts']);
    expect(names('nothing-is-named-this')).toEqual([]);
  });
});

describe('contentMatches', () => {
  const hit = (docId: string): SearchFirstHit => ({
    docId,
    section: 'body',
    text: '"owner": "account"',
    at: 10,
    length: 7,
    cut: false,
  });
  // Arrived out of the tree's order, and one for a request the name already answers for.
  const hits = new Map(['reqping1', 'reqrfnd1', 'reqlist1', 'grpwatch'].map((uid) => [uid, hit(uid)]));
  const names = (query: string, kinds: string[] = []) =>
    contentMatches(model.requests, query, new Set(kinds), hits).map((row) =>
      row.kind === 'hit' ? `${row.request.name} · ${row.hit.section}` : row.kind,
    );

  it('places the requests found by what they hold in the tree’s order, each with where', () => {
    expect(names('account')).toEqual(['Refund a charge · body', 'Watch ledger · body', 'Health check · body']);
  });

  it('leaves out a request its name or its address already answers for', () => {
    expect(matchingRequests(model.requests, 'account', new Set()).map((request) => request.uid)).toContain('reqlist1');
    expect(names('account')).not.toContain('List accounts · body');
  });

  it('holds the kinds asked for, and is empty while nothing was found', () => {
    expect(names('account', ['grpc'])).toEqual(['Watch ledger · body']);
    expect(contentMatches(model.requests, 'account', new Set(), new Map())).toEqual([]);
  });
});
