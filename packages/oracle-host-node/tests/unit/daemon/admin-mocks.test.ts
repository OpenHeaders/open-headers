/**
 * A server's mocks as its administrator reads them: every mock that
 * runs whichever workspace it belongs to, a mock's address only to a
 * reader who may read its workspace, whose values it answers with and
 * the calls it took; Stop; and what a host that is no server answers.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@openheaders/core/logger', () => ({
  hostLogger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { adminMocksOf, createAdminMocks, type WorkspaceReader } from '../../../src/daemon/admin-mocks';
import {
  createMockDoor,
  createMockPathLetters,
  createServedMockListener,
  createServerMockPolicy,
  type MockDoor,
} from '../../../src/mock';
import { localPolicy, makeMock, send, WORKSPACE } from '../_mock-fixtures';
import { buildAdminChannels } from './_admin-channels-rig';

const ADDRESS = 'https://mocks.openheaders.io';
const OTHER_WORKSPACE = 'workspace-2';
const WHOLE = /^https:\/\/mocks\.openheaders\.io\/notes-[a-z0-9]{8}$/;

let doors: MockDoor[] = [];

function serverDoor(): MockDoor {
  const door = createMockDoor({
    policy: createServerMockPolicy(ADDRESS),
    listen: (runner) =>
      createServedMockListener({
        runner,
        address: ADDRESS,
        host: '127.0.0.1',
        port: 0,
        lettersOf: createMockPathLetters(Buffer.alloc(32, 7)),
        peerOf: () => '203.0.113.7',
      }),
    onChanged: () => {},
    onCalls: () => {},
  });
  doors.push(door);
  return door;
}

/** A server's door with one mock in each of two workspaces, John Doe's values and Jane Doe's. */
async function twoWorkspaces(): Promise<MockDoor> {
  const door = serverDoor();
  await door.start({ workspaceId: WORKSPACE, mock: makeMock(), values: {} }, undefined, undefined, 'john-doe');
  await door.start({ workspaceId: OTHER_WORKSPACE, mock: makeMock(), values: {} }, undefined, undefined, 'jane-doe');
  return door;
}

/** A reader who may read the first workspace alone; it counts how often it was resolved. */
function readsTheFirst(asked: string[] = []): WorkspaceReader {
  return async (userId) => {
    asked.push(userId);
    return (workspaceId) => workspaceId === WORKSPACE;
  };
}

afterEach(async () => {
  await Promise.all(doors.map((door) => door.dispose()));
  doors = [];
});

describe('what a server says of its mocks to an administrator', () => {
  it('lists every running mock, and says a mock’s address only where the reader may read its workspace', async () => {
    const door = await twoWorkspaces();
    const asked: string[] = [];
    const mocks = createAdminMocks({ address: ADDRESS, stated: true, door, readerOf: readsTheFirst(asked) });

    const said = await mocks.read('john-doe');

    expect(said.address).toBe(ADDRESS);
    expect(said.stated).toBe(true);
    expect(said.mocks).toEqual([
      {
        workspaceId: WORKSPACE,
        mockUid: 'mock0001',
        name: 'Notes',
        address: expect.stringMatching(WHOLE),
        valuesBy: { userId: 'john-doe', you: true },
        startedAt: expect.any(Number),
        calls: 0,
      },
      {
        workspaceId: OTHER_WORKSPACE,
        mockUid: 'mock0001',
        name: 'Notes',
        valuesBy: { userId: 'jane-doe', you: false },
        startedAt: expect.any(Number),
        calls: 0,
      },
    ]);
    expect(asked).toEqual(['john-doe']);
  });

  it('says every address to this host’s own surface, which names no reader', async () => {
    const door = await twoWorkspaces();
    const asked: string[] = [];
    const mocks = createAdminMocks({ address: ADDRESS, stated: true, door, readerOf: readsTheFirst(asked) });

    const said = await mocks.read(null);

    expect(said.mocks.map((mock) => mock.address)).toEqual([
      expect.stringMatching(WHOLE),
      expect.stringMatching(WHOLE),
    ]);
    expect(said.mocks.map((mock) => mock.valuesBy?.you)).toEqual([false, false]);
    expect(asked).toEqual([]);
  });

  it('names no person on a mock started by no named one', async () => {
    const door = serverDoor();
    await door.start({ workspaceId: WORKSPACE, mock: makeMock(), values: {} });
    const mocks = createAdminMocks({ address: ADDRESS, stated: true, door, readerOf: readsTheFirst() });

    expect((await mocks.read('john-doe')).mocks[0].valuesBy).toBeUndefined();
  });

  it('counts the calls a mock took since it started', async () => {
    const door = createMockDoor({ policy: localPolicy, onChanged: () => {}, onCalls: () => {} });
    doors.push(door);
    const started = await door.start({ workspaceId: WORKSPACE, mock: makeMock(), values: {} }, 0);
    if (!started.ok) throw new Error('not started');
    await send(started.port, 'GET /tasks/7');
    await send(started.port, 'GET /tasks/8');
    const mocks = createAdminMocks({ address: null, stated: false, door, readerOf: readsTheFirst() });

    expect((await mocks.read(null)).mocks.map((mock) => mock.calls)).toEqual([2]);
  });

  it('a server with no address has no door: it says so and lists nothing, asking nothing of the reader', async () => {
    const asked: string[] = [];
    const mocks = createAdminMocks({ address: null, stated: false, door: null, readerOf: readsTheFirst(asked) });

    expect(await mocks.read('john-doe')).toEqual({ address: null, stated: false, mocks: [] });
    expect(await mocks.stop(WORKSPACE, 'mock0001')).toBe(false);
    expect(asked).toEqual([]);
  });

  it('says an address it worked out as not stated', async () => {
    const mocks = createAdminMocks({
      address: 'http://127.0.0.1:8139',
      stated: false,
      door: serverDoor(),
      readerOf: readsTheFirst(),
    });

    expect(await mocks.read('john-doe')).toEqual({ address: 'http://127.0.0.1:8139', stated: false, mocks: [] });
  });
});

describe('an administrator’s Stop', () => {
  it('stops a mock of a workspace the administrator may not read, and says when none ran', async () => {
    const door = await twoWorkspaces();
    const mocks = createAdminMocks({ address: ADDRESS, stated: true, door, readerOf: readsTheFirst() });

    expect(await mocks.stop(OTHER_WORKSPACE, 'mock0001')).toBe(true);
    expect((await mocks.read('john-doe')).mocks.map((mock) => mock.workspaceId)).toEqual([WORKSPACE]);
    expect(door.handedBy(OTHER_WORKSPACE, 'mock0001')).toBeNull();
    expect(await mocks.stop(OTHER_WORKSPACE, 'mock0001')).toBe(false);
  });
});

describe('what a host hands its admin table', () => {
  it('hands a server’s mocks, and nothing for a host that is none', () => {
    expect(adminMocksOf(undefined, null)).toBeUndefined();
    expect(adminMocksOf({ policy: localPolicy }, null)).toBeUndefined();
    expect(
      adminMocksOf({ served: { address: ADDRESS, stated: true, host: '127.0.0.1', port: 0 } }, null),
    ).toBeDefined();
  });
});

describe('oh.daemon.mocks.*', () => {
  it('a host that hands no mocks answers no address and no row, and stops nothing', async () => {
    const table = buildAdminChannels();

    expect(await table.get('oh.daemon.mocks.list')?.({})).toEqual({ address: null, stated: false, mocks: [] });
    expect(await table.get('oh.daemon.mocks.stop')?.({ workspaceId: WORKSPACE, mockUid: 'mock0001' })).toEqual({
      ok: true,
      stopped: false,
    });
  });

  it('list reads as the peer the frame came from, and as this host’s own surface where none is named', async () => {
    const readers: Array<string | null> = [];
    const table = buildAdminChannels({
      mocks: {
        read: async (reader) => {
          readers.push(reader);
          return { address: ADDRESS, stated: true, mocks: [] };
        },
        stop: async () => false,
      },
    });
    const list = table.get('oh.daemon.mocks.list');

    expect(await list?.({}, { userId: 'john-doe', operator: false })).toEqual({
      address: ADDRESS,
      stated: true,
      mocks: [],
    });
    await list?.({});
    expect(readers).toEqual(['john-doe', null]);
  });

  it('stop names a mock by its workspace and its id, and refuses a frame that names neither', async () => {
    const stops: string[] = [];
    const table = buildAdminChannels({
      mocks: {
        read: async () => ({ address: ADDRESS, stated: true, mocks: [] }),
        stop: async (workspaceId, mockUid) => {
          stops.push(`${workspaceId} ${mockUid}`);
          return true;
        },
      },
    });
    const stop = table.get('oh.daemon.mocks.stop');

    expect(await stop?.({ workspaceId: WORKSPACE, mockUid: 'mock0001' })).toEqual({ ok: true, stopped: true });
    expect(await stop?.({ workspaceId: WORKSPACE })).toEqual({
      ok: false,
      error: 'a mock is named by its workspace and its id',
    });
    expect(await stop?.({ workspaceId: '', mockUid: 'mock0001' })).toMatchObject({ ok: false });
    expect(stops).toEqual([`${WORKSPACE} mock0001`]);
  });
});
