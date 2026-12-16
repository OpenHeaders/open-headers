/**
 * What a new token and a pairing are made from, read with no dialog:
 * what may be connected and what that decides; who may be picked — the
 * active people, the active service accounts apart, never a deactivated
 * user — each with the email and the workspaces the picker shows; what
 * a pick binds the token to; how much of a code's time is left; and the
 * one address of this server a dialog shows for the other device, by
 * the host the dialog stands in.
 */

import {
  KIND_NAMES,
  KINDS_OFFERED,
  nameExample,
  takesCommand,
} from '@openheaders/ui/workbench/components/server-admin/devices/device-kind';
import {
  hasOwners,
  NO_OWNERS,
  NOBODY,
  ownerOf,
  ownersMatching,
  ownersOf,
  userIdOf,
} from '@openheaders/ui/workbench/components/server-admin/devices/device-owner';
import { timeLeft } from '@openheaders/ui/workbench/components/server-admin/devices/PairingWait';
import {
  otherAddresses,
  pairingLinkShown,
  serverAddressShown,
  serverUrlShown,
} from '@openheaders/ui/workbench/components/server-admin/devices/server-address';
import type { ServerWorkspace } from '@openheaders/ui/workbench/components/server-admin/use-server-directory';
import { describe, expect, it } from 'vitest';
import { makeDirectoryUser } from '../helpers/directory-user';

const workspaceOf = (id: string): ServerWorkspace => ({ id, name: id === 'ws-main' ? 'Workspace' : id });

const DIRECTORY = [
  makeDirectoryUser({
    userId: 'u-jane',
    displayName: 'Jane Doe',
    email: 'jane.doe@openheaders.io',
    grants: [
      { workspaceId: 'ws-main', role: 'editor' },
      { workspaceId: 'ws-lab', role: 'auditor' },
    ],
  }),
  makeDirectoryUser({ userId: 'u-ci', displayName: 'CI deploy', kind: 'service', email: null }),
  makeDirectoryUser({ userId: 'u-richard', displayName: 'Richard Roe', email: 'richard.roe@openheaders.io' }),
  makeDirectoryUser({ userId: 'u-gone', displayName: 'Mary Major', deactivatedAt: 900 }),
  makeDirectoryUser({ userId: 'u-old-ci', displayName: 'Old deploy', kind: 'service', deactivatedAt: 900 }),
];

const LISTENING = {
  port: 8137,
  addresses: [{ host: '127.0.0.1' }, { host: '192.168.1.20', iface: 'en0' }, { host: '10.0.0.4', iface: 'utun3' }],
};

describe('what a new device is', () => {
  it('offers a pairing the two kinds that take a code, and a token those and a command line', () => {
    expect(KINDS_OFFERED.pair.map((offer) => offer.kind)).toEqual(['extension', 'desktop']);
    expect(KINDS_OFFERED.token.map((offer) => offer.kind)).toEqual(['desktop', 'extension', 'cli']);
  });

  it('names every kind it offers', () => {
    for (const offer of [...KINDS_OFFERED.pair, ...KINDS_OFFERED.token]) expect(KIND_NAMES[offer.kind]).toBeTruthy();
  });

  it('hands a command line its token by a command, and an app its token in a window', () => {
    expect(takesCommand('cli')).toBe(true);
    expect(takesCommand('desktop')).toBe(false);
    expect(takesCommand('extension')).toBe(false);
  });

  it('shows a script’s name as a command line’s example, and a person’s device for the rest and before a pick', () => {
    expect(nameExample('cli')).toBe('workbench.serverAdmin.devices.generateNamePlaceholder');
    expect(nameExample('desktop')).toBe('workbench.serverAdmin.devices.pair.namePlaceholder');
    expect(nameExample('extension')).toBe('workbench.serverAdmin.devices.pair.namePlaceholder');
    expect(nameExample(undefined)).toBe('workbench.serverAdmin.devices.pair.namePlaceholder');
  });
});

describe('who a new device is for', () => {
  it('offers the active people and the active service accounts apart, in the directory’s order, each with its email and workspaces', () => {
    expect(ownersOf(DIRECTORY, workspaceOf)).toEqual({
      people: [
        {
          userId: 'u-jane',
          name: 'Jane Doe',
          email: 'jane.doe@openheaders.io',
          access: [
            { workspace: { id: 'ws-main', name: 'Workspace' }, role: 'editor' },
            { workspace: { id: 'ws-lab', name: 'ws-lab' }, role: 'auditor' },
          ],
        },
        { userId: 'u-richard', name: 'Richard Roe', email: 'richard.roe@openheaders.io', access: [] },
      ],
      services: [{ userId: 'u-ci', name: 'CI deploy', email: null, access: [] }],
    });
  });

  it('has nobody to pick on a server with no directory, or with only deactivated users', () => {
    expect(hasOwners(NO_OWNERS)).toBe(false);
    expect(hasOwners(ownersOf([makeDirectoryUser({ deactivatedAt: 900 })], workspaceOf))).toBe(false);
    expect(hasOwners(ownersOf(DIRECTORY, workspaceOf))).toBe(true);
  });

  it('binds a token to the user picked, and to no user for nobody or for nothing picked', () => {
    expect(userIdOf('u-jane')).toBe('u-jane');
    expect(userIdOf(NOBODY)).toBeUndefined();
    expect(userIdOf(undefined)).toBeUndefined();
  });

  it('finds the user picked, and nobody for nobody, for nothing picked and for a user who is not offered', () => {
    const owners = ownersOf(DIRECTORY, workspaceOf);
    expect(ownerOf(owners, 'u-ci')?.name).toBe('CI deploy');
    expect(ownerOf(owners, 'u-richard')?.name).toBe('Richard Roe');
    expect(ownerOf(owners, NOBODY)).toBeNull();
    expect(ownerOf(owners, undefined)).toBeNull();
    expect(ownerOf(owners, 'u-gone')).toBeNull();
  });

  it('leaves a search those whose name or email holds the words typed, whatever their case', () => {
    const owners = ownersOf(DIRECTORY, workspaceOf);
    expect(ownersMatching(owners, '  ')).toBe(owners);
    expect(ownersMatching(owners, 'doe')).toEqual({ people: [owners.people[0]], services: [] });
    expect(ownersMatching(owners, 'RICHARD.ROE@')).toEqual({ people: [owners.people[1]], services: [] });
    expect(ownersMatching(owners, 'deploy')).toEqual({ people: [], services: owners.services });
    expect(ownersMatching(owners, 'nobody of that name')).toEqual({ people: [], services: [] });
  });
});

describe('the time a code has left', () => {
  const pairing = { startedAt: 1_000, expiresAt: 301_000 };

  it('is whole at the start, half at the middle and nothing at the end', () => {
    expect(timeLeft(pairing, 1_000)).toBe(1);
    expect(timeLeft(pairing, 151_000)).toBe(0.5);
    expect(timeLeft(pairing, 301_000)).toBe(0);
  });

  it('never reads past either end, and is nothing for a code with no time at all', () => {
    expect(timeLeft(pairing, 0)).toBe(1);
    expect(timeLeft(pairing, 999_000)).toBe(0);
    expect(timeLeft({ startedAt: 5_000, expiresAt: 5_000 }, 5_000)).toBe(0);
  });
});

describe('the address of this server a dialog shows', () => {
  it('is the address in the bar of a served tab, whatever the server listens on', () => {
    expect(serverAddressShown('web', LISTENING)).toBe(window.location.host);
    expect(serverAddressShown('web')).toBe(window.location.host);
    expect(serverUrlShown('web')).toBe(window.location.origin);
  });

  it('is the first address the network gave a host that is the server itself, never this computer’s own when there is another', () => {
    expect(serverAddressShown('desktop', LISTENING)).toBe('192.168.1.20:8137');
    expect(serverAddressShown('desktop', { port: 8137, addresses: [{ host: '127.0.0.1' }] })).toBe('127.0.0.1:8137');
  });

  it('is unknown to a host that is the server itself until a pairing says what it listens on', () => {
    expect(serverAddressShown('desktop')).toBeNull();
    expect(serverAddressShown('desktop', { port: 8137, addresses: [] })).toBeNull();
    expect(serverUrlShown('desktop')).toBeNull();
  });

  it('keeps every other address for the closed part, each with the network it is on', () => {
    expect(otherAddresses('192.168.1.20:8137', LISTENING)).toEqual([
      { address: '127.0.0.1:8137', iface: null },
      { address: '10.0.0.4:8137', iface: 'utun3' },
    ]);
    expect(otherAddresses(window.location.host, LISTENING)).toHaveLength(3);
  });

  it('shows one link for a device with no box for a code: the served tab’s own, else the first off this computer', () => {
    const links = [
      { url: 'http://127.0.0.1:8137/pair/123456', iface: null },
      { url: 'http://192.168.1.20:8137/pair/123456', iface: 'en0' },
    ];
    expect(pairingLinkShown('web', '123456', links)).toBe(`${window.location.origin}/pair/123456`);
    expect(pairingLinkShown('desktop', '123456', links)).toBe('http://192.168.1.20:8137/pair/123456');
    expect(pairingLinkShown('desktop', '123456', [links[0]])).toBe('http://127.0.0.1:8137/pair/123456');
    expect(pairingLinkShown('desktop', '123456', [])).toBeNull();
  });
});
