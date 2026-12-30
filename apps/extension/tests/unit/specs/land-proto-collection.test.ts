/**
 * The landing of a gRPC collection plan into a collection already made.
 * Pins:
 *   - a foldered plan makes a service's folder and then its requests,
 *     service by service, and hands back the requests in that order;
 *   - a flat plan makes no folder and files its requests in the
 *     collection itself;
 *   - a folder that does not land is counted and leaves its requests in
 *     the collection; a request that does not land is counted and is
 *     not among the requests handed back.
 */

import type { GrpcRequest, Spec } from '@openheaders/core/types';
import { landProtoCollectionPlan } from '@openheaders/ui/workbench/components/specs/land-proto-collection';
import { buildProtoCollectionPlan } from '@openheaders/ui/workbench/components/specs/proto-collection-plan';
import { describe, expect, it, vi } from 'vitest';

const TWO_SERVICES = [
  'syntax = "proto3";',
  'package library.v1;',
  'message GetBookRequest { string name = 1; }',
  'message Book { string name = 1; }',
  'service Library {',
  '  rpc GetBook(GetBookRequest) returns (Book);',
  '  rpc ListBooks(GetBookRequest) returns (Book);',
  '}',
  'service Shelf {',
  '  rpc GetShelf(GetBookRequest) returns (Book);',
  '}',
].join('\n');

const ONE_SERVICE = [
  'syntax = "proto3";',
  'package library.v1;',
  'message GetBookRequest { string name = 1; }',
  'message Book { string name = 1; }',
  'service Library {',
  '  rpc GetBook(GetBookRequest) returns (Book);',
  '}',
].join('\n');

function specOf(content: string): Spec {
  return {
    schemaVersion: 5,
    uid: 'spc00001',
    path: 'specs/books-spc00001',
    name: 'Books API',
    format: 'protobuf',
    rootFileUid: 'fil00001',
    files: [{ uid: 'fil00001', fileName: 'index.proto', content }],
  };
}

const COLLECTION = 'requests/books-col00001';

/** The write legs, each call noted in the order it was made. */
function legs(refuse: { folder?: string; request?: string } = {}) {
  const made: string[] = [];
  const createFolder = vi.fn(async (name: string, parentPath: string) => {
    if (name === refuse.folder) return null;
    made.push(`folder ${parentPath}/${name}`);
    return { uid: `fld-${name}`, path: `${parentPath}/${name}`, name };
  });
  const createGrpcRequest = vi.fn(
    async (input: { name: string; parentPath: string; seed?: Partial<GrpcRequest> }): Promise<GrpcRequest | null> => {
      if (input.name === refuse.request) return null;
      made.push(`request ${input.parentPath}/${input.name}`);
      return {
        schemaVersion: 5,
        uid: `grq-${input.name}`,
        path: `${input.parentPath}/${input.name}`,
        name: input.name,
        url: '',
        tls: true,
        message: '',
        metadata: [],
        ...input.seed,
      };
    },
  );
  return { made, createFolder, createGrpcRequest };
}

describe('landProtoCollectionPlan', () => {
  it('makes a service’s folder and then its requests, service by service', async () => {
    const plan = buildProtoCollectionPlan(specOf(TWO_SERVICES));
    const writes = legs();

    const landing = await landProtoCollectionPlan(plan, COLLECTION, writes);

    expect(writes.made).toEqual([
      `folder ${COLLECTION}/library.v1.Library`,
      `request ${COLLECTION}/library.v1.Library/GetBook`,
      `request ${COLLECTION}/library.v1.Library/ListBooks`,
      `folder ${COLLECTION}/library.v1.Shelf`,
      `request ${COLLECTION}/library.v1.Shelf/GetShelf`,
    ]);
    expect(landing.requests.map((request) => request.name)).toEqual(['GetBook', 'ListBooks', 'GetShelf']);
    expect(landing.requests[0]?.specLink).toEqual({ specUid: 'spc00001' });
    expect(landing.failed).toBe(0);
  });

  it('files a flat plan’s requests in the collection itself', async () => {
    const plan = buildProtoCollectionPlan(specOf(ONE_SERVICE));
    const writes = legs();

    const landing = await landProtoCollectionPlan(plan, COLLECTION, writes);

    expect(writes.createFolder).not.toHaveBeenCalled();
    expect(writes.made).toEqual([`request ${COLLECTION}/GetBook`]);
    expect(landing.failed).toBe(0);
  });

  it('counts a folder that does not land and leaves its requests in the collection', async () => {
    const plan = buildProtoCollectionPlan(specOf(TWO_SERVICES));
    const writes = legs({ folder: 'library.v1.Shelf' });

    const landing = await landProtoCollectionPlan(plan, COLLECTION, writes);

    expect(writes.made).toContain(`request ${COLLECTION}/GetShelf`);
    expect(landing.requests).toHaveLength(3);
    expect(landing.failed).toBe(1);
  });

  it('counts a request that does not land and hands back the rest', async () => {
    const plan = buildProtoCollectionPlan(specOf(TWO_SERVICES));
    const writes = legs({ request: 'ListBooks' });

    const landing = await landProtoCollectionPlan(plan, COLLECTION, writes);

    expect(landing.requests.map((request) => request.name)).toEqual(['GetBook', 'GetShelf']);
    expect(landing.failed).toBe(1);
  });
});
