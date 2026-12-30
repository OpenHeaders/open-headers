/**
 * Proto collection generation plan (the gRPC-client plan Phase G). Pins:
 *   - one GrpcRequest per rpc named after it, method ref + ids-only
 *     specLink on the seed, example message pre-filled;
 *   - services group in declaration order; the method count aggregates
 *     across services;
 *   - the plan folders a service only when there is more than one, and
 *     the tree it draws is that landing;
 *   - an rpc whose input type does not resolve still plans (message
 *     omitted — the editor's Use Example Message stays one click away);
 *   - unparseable files surface on parseFailures while parsed files
 *     still plan;
 *   - a plan from what a server answered under reflection is the same
 *     plan with no specLink: each request carries the address and the
 *     lock its server is reached by.
 */

import type { Spec } from '@openheaders/core/types';
import { deriveGrpcMethodsFrom } from '@openheaders/ui/workbench/components/grpc-request-editor/method-selector';
import {
  buildProtoCollectionPlan,
  buildReflectedCollectionPlan,
  plannedProtoTree,
} from '@openheaders/ui/workbench/components/specs/proto-collection-plan';
import { describe, expect, it } from 'vitest';
import { GREETER_FILE, GREETER_SERVICE } from '../../helpers/grpc-reflected-files';

const BOOKS_PROTO = [
  'syntax = "proto3";',
  'package library.v1;',
  '',
  'message GetBookRequest { string name = 1; }',
  'message Book { string name = 1; string title = 2; }',
  'message WatchBooksRequest { int32 count = 1; }',
  '',
  'service Library {',
  '  rpc GetBook(GetBookRequest) returns (Book);',
  '  rpc WatchBooks(WatchBooksRequest) returns (stream Book);',
  '}',
  '',
  'service Shelf {',
  '  rpc GetBook(GetBookRequest) returns (Book);',
  '}',
  '',
].join('\n');

function makeSpec(overrides: Partial<Spec> = {}): Spec {
  return {
    schemaVersion: 5,
    uid: 'spc00001',
    path: 'specs/books-spc00001',
    name: 'Books API',
    format: 'protobuf',
    rootFileUid: 'fil00001',
    files: [{ uid: 'fil00001', fileName: 'index.proto', content: BOOKS_PROTO }],
    ...overrides,
  };
}

describe('buildProtoCollectionPlan', () => {
  it('plans one request per rpc with method, specLink, and example message on the seed', () => {
    const plan = buildProtoCollectionPlan(makeSpec());
    expect(plan.methodCount).toBe(3);
    expect(plan.services.map((s) => s.service)).toEqual(['library.v1.Library', 'library.v1.Shelf']);
    const [library] = plan.services;
    expect(library?.requests.map((r) => r.name)).toEqual(['GetBook', 'WatchBooks']);
    const getBook = library?.requests[0];
    expect(getBook?.seed.method).toEqual({ service: 'library.v1.Library', rpc: 'GetBook' });
    expect(getBook?.seed.specLink).toEqual({ specUid: 'spc00001' });
    expect(JSON.parse(getBook?.seed.message ?? '')).toEqual({ name: 'name' });
  });

  it('folders a service when there is more than one, and draws that landing', () => {
    const plan = buildProtoCollectionPlan(makeSpec());
    expect(plan.foldered).toBe(true);
    const tree = plannedProtoTree(plan);
    expect(tree.folderCount).toBe(2);
    expect(tree.requestCount).toBe(3);
    expect(tree.children.map((node) => [node.kind, node.name])).toEqual([
      ['folder', 'library.v1.Library'],
      ['folder', 'library.v1.Shelf'],
    ]);
    const [library] = tree.children;
    expect(library?.kind === 'folder' ? library.children : []).toEqual([
      { kind: 'request', key: 'request:0', name: 'GetBook', lead: { kind: 'grpc' } },
      { kind: 'request', key: 'request:1', name: 'WatchBooks', lead: { kind: 'grpc' } },
    ]);
  });

  it('lands a single service flat', () => {
    const content = [
      'syntax = "proto3";',
      'package library.v1;',
      'message GetBookRequest { string name = 1; }',
      'message Book { string name = 1; }',
      'service Library {',
      '  rpc GetBook(GetBookRequest) returns (Book);',
      '}',
    ].join('\n');
    const plan = buildProtoCollectionPlan(makeSpec({ files: [{ uid: 'fil00001', fileName: 'index.proto', content }] }));
    expect(plan.foldered).toBe(false);
    expect(plannedProtoTree(plan).children).toEqual([
      { kind: 'request', key: 'request:0', name: 'GetBook', lead: { kind: 'grpc' } },
    ]);
  });

  it('omits the message when the rpc input type does not resolve', () => {
    const content = [
      'syntax = "proto3";',
      'package library.v1;',
      'message Book { string name = 1; }',
      'service Library {',
      '  rpc GetBook(missing.Request) returns (Book);',
      '}',
    ].join('\n');
    const plan = buildProtoCollectionPlan(makeSpec({ files: [{ uid: 'fil00001', fileName: 'index.proto', content }] }));
    expect(plan.methodCount).toBe(1);
    expect(plan.services[0]?.requests[0]?.seed.message).toBeUndefined();
    expect(plan.issues.length).toBeGreaterThan(0);
  });

  it('surfaces unparseable files while parsed files still plan', () => {
    const plan = buildProtoCollectionPlan(
      makeSpec({
        files: [
          { uid: 'fil00001', fileName: 'index.proto', content: BOOKS_PROTO },
          { uid: 'fil00002', fileName: 'broken.proto', content: 'service {' },
        ],
      }),
    );
    expect(plan.methodCount).toBe(3);
    expect(plan.parseFailures.map((f) => f.path)).toEqual(['broken.proto']);
  });

  it('plans empty for a document with no services', () => {
    const plan = buildProtoCollectionPlan(
      makeSpec({
        files: [{ uid: 'fil00001', fileName: 'index.proto', content: 'syntax = "proto3";\nmessage Empty {}\n' }],
      }),
    );
    expect(plan.methodCount).toBe(0);
    expect(plan.services).toEqual([]);
  });
});

describe('buildReflectedCollectionPlan', () => {
  const REFLECTED = deriveGrpcMethodsFrom({ kind: 'descriptors', files: [GREETER_FILE] });

  it('plans one request per method the server answered with, each reaching that server and linking no spec', () => {
    const plan = buildReflectedCollectionPlan(REFLECTED, { url: '{{baseUrl}}', tls: false });

    expect(plan.methodCount).toBe(4);
    expect(plan.services.map((s) => s.service)).toEqual([GREETER_SERVICE]);
    expect(plan.services[0]?.requests.map((r) => r.name)).toEqual([
      'SayHello',
      'SayHelloAgain',
      'SayGoodbye',
      'WatchHellos',
    ]);
    const sayHello = plan.services[0]?.requests[0];
    expect(sayHello?.seed).toEqual({
      method: { service: GREETER_SERVICE, rpc: 'SayHello' },
      url: '{{baseUrl}}',
      tls: false,
      message: JSON.stringify({ name: 'name' }, null, 2),
    });
  });

  it('lands a server of one service flat', () => {
    const plan = buildReflectedCollectionPlan(REFLECTED, { url: 'grpc.openheaders.io:443', tls: true });

    expect(plan.foldered).toBe(false);
    expect(plannedProtoTree(plan).folderCount).toBe(0);
    expect(plan.services[0]?.requests[0]?.seed.tls).toBe(true);
  });
});
