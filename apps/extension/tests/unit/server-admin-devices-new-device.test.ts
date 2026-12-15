/**
 * What a new token and a pairing are made from, read with no dialog:
 * who may be picked — the active people, the active service accounts
 * apart, never a deactivated user — what a pick binds the token to, and
 * the one address of this server a dialog shows for the other device,
 * by the host the dialog stands in.
 */

import {
  hasOwners,
  isServiceOwner,
  NO_OWNERS,
  NOBODY,
  ownerNameOf,
  ownersOf,
  userIdOf,
} from '@openheaders/ui/workbench/components/server-admin/devices/device-owner';
import {
  otherAddresses,
  pairingLinkShown,
  serverAddressShown,
  serverUrlShown,
} from '@openheaders/ui/workbench/components/server-admin/devices/server-address';
import { describe, expect, it } from 'vitest';
import { makeDirectoryUser } from '../helpers/directory-user';

const DIRECTORY = [
  makeDirectoryUser({ userId: 'u-jane', displayName: 'Jane Doe' }),
  makeDirectoryUser({ userId: 'u-ci', displayName: 'CI deploy', kind: 'service', email: null }),
  makeDirectoryUser({ userId: 'u-richard', displayName: 'Richard Roe' }),
  makeDirectoryUser({ userId: 'u-gone', displayName: 'Mary Major', deactivatedAt: 900 }),
  makeDirectoryUser({ userId: 'u-old-ci', displayName: 'Old deploy', kind: 'service', deactivatedAt: 900 }),
];

const LISTENING = {
  port: 8137,
  addresses: [{ host: '127.0.0.1' }, { host: '192.168.1.20', iface: 'en0' }, { host: '10.0.0.4', iface: 'utun3' }],
};

describe('who a new device is for', () => {
  it('offers the active people and the active service accounts apart, in the directory’s order', () => {
    expect(ownersOf(DIRECTORY)).toEqual({
      people: [
        { userId: 'u-jane', name: 'Jane Doe' },
        { userId: 'u-richard', name: 'Richard Roe' },
      ],
      services: [{ userId: 'u-ci', name: 'CI deploy' }],
    });
  });

  it('has nobody to pick on a server with no directory, or with only deactivated users', () => {
    expect(hasOwners(NO_OWNERS)).toBe(false);
    expect(hasOwners(ownersOf([makeDirectoryUser({ deactivatedAt: 900 })]))).toBe(false);
    expect(hasOwners(ownersOf(DIRECTORY))).toBe(true);
  });

  it('binds a token to the user picked, and to no user for nobody or for nothing picked', () => {
    expect(userIdOf('u-jane')).toBe('u-jane');
    expect(userIdOf(NOBODY)).toBeUndefined();
    expect(userIdOf(undefined)).toBeUndefined();
  });

  it('names the user picked, and names nobody for nobody', () => {
    const owners = ownersOf(DIRECTORY);
    expect(ownerNameOf(owners, 'u-ci')).toBe('CI deploy');
    expect(ownerNameOf(owners, 'u-richard')).toBe('Richard Roe');
    expect(ownerNameOf(owners, NOBODY)).toBeNull();
    expect(ownerNameOf(owners, 'u-gone')).toBeNull();
  });

  it('knows a service account from a person', () => {
    const owners = ownersOf(DIRECTORY);
    expect(isServiceOwner(owners, 'u-ci')).toBe(true);
    expect(isServiceOwner(owners, 'u-jane')).toBe(false);
    expect(isServiceOwner(owners, NOBODY)).toBe(false);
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
