import { describe, expect, it } from 'vitest';
import { InMemoryDocumentStore, type MutationBody, type MutationEnvelope } from '../../../src/sync';

const REQUEST = 'request';
const FOLDER = 'folder';
const LOGIN = 'req-login';
const HEALTH = 'req-health';
const HEADERS = 'headers';

let made = 0;
/** A write, each later than the one made before it. */
function write(body: MutationBody): MutationEnvelope {
  made += 1;
  return {
    mutationId: `m-${made}`,
    hlc: { physicalMs: 1_800_000_000_000 + made, logical: 0, nodeId: 'node-john' },
    origin: { surfaceId: 'workbench', deviceId: 'device-john' },
    workspaceId: 'ws-1',
    orgId: 'org-1',
    mutatorVersion: 1,
    body,
  };
}

const create = (id: string, name: string): MutationEnvelope =>
  write({ kind: 'create', type: REQUEST, id, payload: { name, url: `https://api.openheaders.io/${id}` } });
const rename = (id: string, name: string): MutationEnvelope =>
  write({ kind: 'setField', type: REQUEST, id, path: 'name', value: name });
const addHeader = (id: string, itemId: string): MutationEnvelope =>
  write({ kind: 'addToSet', type: REQUEST, id, path: HEADERS, itemId, item: { name: itemId } });
const remove = (id: string): MutationEnvelope => write({ kind: 'delete', type: REQUEST, id });
const createFolder = (id: string, name: string): MutationEnvelope =>
  write({ kind: 'create', type: FOLDER, id, payload: { name } });
const renameFolder = (id: string, name: string): MutationEnvelope =>
  write({ kind: 'setField', type: FOLDER, id, path: 'name', value: name });

/** A store that holds two requests, the first with one header. */
function aStore(): InMemoryDocumentStore {
  const store = new InMemoryDocumentStore();
  for (const envelope of [create(LOGIN, 'Login'), addHeader(LOGIN, 'accept'), create(HEALTH, 'Health')]) {
    store.apply(envelope);
  }
  return store;
}

describe('the reads of a store with writes folded over one entity', () => {
  it('read the entity with the writes applied, and the store keeps nothing of the fold', () => {
    const store = aStore();
    const before = store.canonicalSnapshot();
    const renamed = rename(LOGIN, 'Sign in');
    const added = addHeader(LOGIN, 'authorization');

    const reads = store.readsWith(REQUEST, LOGIN, [renamed, added]);

    expect(reads.materializeOne(REQUEST, LOGIN)?.data).toEqual({
      name: 'Sign in',
      url: 'https://api.openheaders.io/req-login',
      headers: [{ name: 'accept' }, { name: 'authorization' }],
    });
    expect(reads.liveSetItems(REQUEST, LOGIN, HEADERS).map(({ itemId }) => itemId)).toEqual([
      'accept',
      'authorization',
    ]);
    expect(reads.liveOrderedSetItems(REQUEST, LOGIN, HEADERS).map(({ itemId }) => itemId)).toEqual([
      'accept',
      'authorization',
    ]);

    expect(store.canonicalSnapshot()).toBe(before);
    expect(store.liveSetItems(REQUEST, LOGIN, HEADERS).map(({ itemId }) => itemId)).toEqual(['accept']);
    expect(store.hasMutation(renamed.mutationId)).toBe(false);
    expect(store.hasMutation(added.mutationId)).toBe(false);
  });

  it('read every other entity as the store holds it, and all of them with the one in its place', () => {
    const store = aStore();

    const reads = store.readsWith(REQUEST, LOGIN, [rename(LOGIN, 'Sign in')]);

    expect(reads.materializeOne(REQUEST, HEALTH)).toEqual(store.materializeOne(REQUEST, HEALTH));
    expect(reads.liveOrderedSetItems(REQUEST, HEALTH, HEADERS)).toEqual([]);
    expect(reads.materializeAll().map(({ id, data }) => [id, data])).toEqual([
      [HEALTH, { name: 'Health', url: 'https://api.openheaders.io/req-health' }],
      [LOGIN, { name: 'Sign in', url: 'https://api.openheaders.io/req-login', headers: [{ name: 'accept' }] }],
    ]);

    store.apply(rename(HEALTH, 'Status'));
    expect(reads.materializeOne(REQUEST, HEALTH)?.data).toMatchObject({ name: 'Status' });
  });

  it('read an entity the store never held from the writes alone', () => {
    const store = aStore();

    const reads = store.readsWith(REQUEST, 'req-new', [
      create('req-new', 'Invite'),
      rename('req-new', 'Invite member'),
    ]);

    expect(reads.materializeOne(REQUEST, 'req-new')?.data).toEqual({
      name: 'Invite member',
      url: 'https://api.openheaders.io/req-new',
    });
    expect(reads.materializeAll().map(({ id }) => id)).toEqual([HEALTH, LOGIN, 'req-new']);
    expect(store.materializeOne(REQUEST, 'req-new')).toBeNull();
  });

  it('do not read a write of another entity, of its kind or of another kind under its id', () => {
    const store = aStore();

    const reads = store.readsWith(REQUEST, LOGIN, [rename(HEALTH, 'Status'), renameFolder(LOGIN, 'Sign-in calls')]);

    expect(reads.materializeOne(REQUEST, LOGIN)).toEqual(store.materializeOne(REQUEST, LOGIN));
    expect(reads.materializeOne(REQUEST, HEALTH)?.data).toMatchObject({ name: 'Health' });
  });

  it('read a deleted entity as nothing, and past its delete as it last showed with the writes over it', () => {
    const store = aStore();
    store.apply(remove(LOGIN));
    const renamed = rename(LOGIN, 'Sign in');

    expect(store.readsWith(REQUEST, LOGIN, [renamed]).materializeOne(REQUEST, LOGIN)).toBeNull();

    const past = store.readsWith(REQUEST, LOGIN, [renamed], { pastDelete: true });
    expect(past.materializeOne(REQUEST, LOGIN)?.data).toEqual({
      name: 'Sign in',
      url: 'https://api.openheaders.io/req-login',
      headers: [{ name: 'accept' }],
    });
    expect(past.materializeAll().map(({ id }) => id)).toEqual([HEALTH, LOGIN]);

    expect(store.isTombstoned(REQUEST, LOGIN)).toBe(true);
    expect(store.materializeOne(REQUEST, LOGIN)).toBeNull();
  });

  it('read an entity the writes themselves delete as nothing, past a delete or not', () => {
    const store = aStore();
    const writes = [rename(LOGIN, 'Sign in'), remove(LOGIN)];

    expect(store.readsWith(REQUEST, LOGIN, writes).materializeOne(REQUEST, LOGIN)).toBeNull();
    expect(store.readsWith(REQUEST, LOGIN, writes, { pastDelete: true }).materializeOne(REQUEST, LOGIN)).toBeNull();
    expect(store.isTombstoned(REQUEST, LOGIN)).toBe(false);
  });

  it('read another entity the store does not hold as nothing, and its sets as none', () => {
    const store = aStore();

    const reads = store.readsWith(REQUEST, LOGIN, [rename(LOGIN, 'Sign in')]);

    expect(reads.materializeOne(REQUEST, 'req-search')).toBeNull();
    expect(reads.liveSetItems(REQUEST, 'req-search', HEADERS)).toEqual([]);
    expect(reads.liveOrderedSetItems(REQUEST, 'req-search', HEADERS)).toEqual([]);
  });

  it('list entities of two kinds by kind, then by id, two kinds under one id among them', () => {
    const store = aStore();
    store.apply(createFolder(LOGIN, 'Sign-in calls'));

    const reads = store.readsWith(REQUEST, LOGIN, [rename(LOGIN, 'Sign in')]);

    expect(reads.materializeAll().map(({ type, id, data }) => [type, id, data])).toEqual([
      [FOLDER, LOGIN, { name: 'Sign-in calls' }],
      [REQUEST, HEALTH, { name: 'Health', url: 'https://api.openheaders.io/req-health' }],
      [REQUEST, LOGIN, { name: 'Sign in', url: 'https://api.openheaders.io/req-login', headers: [{ name: 'accept' }] }],
    ]);
  });
});
