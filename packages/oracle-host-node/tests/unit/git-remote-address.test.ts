/**
 * A remote's address, read as git reads it (`git/remote-address.ts`),
 * and the ground a caller names one on: the host's operator any address
 * git takes, anyone else a network address.
 */

import { describe, expect, it } from 'vitest';
import { isRemoteAddressOnGround, readRemoteAddress } from '../../src/git/remote-address';

describe('readRemoteAddress', () => {
  it('reads a name before a double colon as a program of that name', () => {
    expect(readRemoteAddress('ext::sh -c "id"')).toEqual({ form: 'program', name: 'ext' });
    expect(readRemoteAddress('fd::3')).toEqual({ form: 'program', name: 'fd' });
    expect(readRemoteAddress('https::https://openheaders.io/r.git')).toEqual({ form: 'program', name: 'https' });
    expect(readRemoteAddress('git-helper+x.y::anything')).toEqual({ form: 'program', name: 'git-helper+x.y' });
    expect(readRemoteAddress('::bare')).toEqual({ form: 'program', name: '' });
  });

  it('reads scheme://… as that scheme, as written', () => {
    expect(readRemoteAddress('https://openheaders.io/r.git')).toEqual({ form: 'url', scheme: 'https' });
    expect(readRemoteAddress('ssh://git@openheaders.io:2222/r.git')).toEqual({ form: 'url', scheme: 'ssh' });
    expect(readRemoteAddress('git://openheaders.io/r.git')).toEqual({ form: 'url', scheme: 'git' });
    expect(readRemoteAddress('file:///srv/git/r.git')).toEqual({ form: 'url', scheme: 'file' });
    expect(readRemoteAddress('git+ssh://openheaders.io/r.git')).toEqual({ form: 'url', scheme: 'git+ssh' });
    expect(readRemoteAddress('HTTPS://openheaders.io/r.git')).toEqual({ form: 'url', scheme: 'HTTPS' });
  });

  it('reads a colon ahead of any slash as the short ssh form', () => {
    expect(readRemoteAddress('git@openheaders.io:team/r.git')).toEqual({ form: 'ssh', host: 'git@openheaders.io' });
    expect(readRemoteAddress('openheaders.io:r.git')).toEqual({ form: 'ssh', host: 'openheaders.io' });
    expect(readRemoteAddress('C:repos/r.git')).toEqual({ form: 'ssh', host: 'C' });
    expect(readRemoteAddress('[::1]:r.git')).toEqual({ form: 'ssh', host: '[' });
  });

  it('reads everything else as a path of the host', () => {
    expect(readRemoteAddress('/srv/git/r.git')).toEqual({ form: 'folder' });
    expect(readRemoteAddress('../r.git')).toEqual({ form: 'folder' });
    expect(readRemoteAddress('r.git')).toEqual({ form: 'folder' });
    expect(readRemoteAddress('./with:colon/r.git')).toEqual({ form: 'folder' });
    expect(readRemoteAddress('\\\\server\\share\\r.git')).toEqual({ form: 'folder' });
    expect(readRemoteAddress('')).toEqual({ form: 'folder' });
  });

  it('reads no address where :// follows a name that is no scheme', () => {
    expect(readRemoteAddress(' https://openheaders.io/r.git')).toEqual({ form: 'none' });
    expect(readRemoteAddress('host:x://y')).toEqual({ form: 'none' });
    expect(readRemoteAddress('ssh_x://openheaders.io/r.git')).toEqual({ form: 'none' });
  });
});

describe('isRemoteAddressOnGround', () => {
  const everyForm = [
    'https://openheaders.io/r.git',
    'git@openheaders.io:team/r.git',
    '/srv/git/r.git',
    'file:///srv/git/r.git',
    'ext::sh -c "id"',
    'C:repos/r.git',
  ];

  it('gives the operator any address', () => {
    for (const address of everyForm) expect(isRemoteAddressOnGround(address, 'any')).toBe(true);
  });

  it('gives anyone else the four network schemes and the short ssh form', () => {
    expect(isRemoteAddressOnGround('https://openheaders.io/r.git', 'network')).toBe(true);
    expect(isRemoteAddressOnGround('http://openheaders.io/r.git', 'network')).toBe(true);
    expect(isRemoteAddressOnGround('ssh://git@openheaders.io/r.git', 'network')).toBe(true);
    expect(isRemoteAddressOnGround('git://openheaders.io/r.git', 'network')).toBe(true);
    expect(isRemoteAddressOnGround('git@openheaders.io:team/r.git', 'network')).toBe(true);
  });

  it('refuses anyone else a folder of the host, under every spelling', () => {
    expect(isRemoteAddressOnGround('/srv/git/r.git', 'network')).toBe(false);
    expect(isRemoteAddressOnGround('../r.git', 'network')).toBe(false);
    expect(isRemoteAddressOnGround('r.git', 'network')).toBe(false);
    expect(isRemoteAddressOnGround('file:///srv/git/r.git', 'network')).toBe(false);
    expect(isRemoteAddressOnGround('\\\\server\\share\\r.git', 'network')).toBe(false);
  });

  it('refuses anyone else an address that runs a program', () => {
    expect(isRemoteAddressOnGround('ext::sh -c "id"', 'network')).toBe(false);
    expect(isRemoteAddressOnGround('fd::3', 'network')).toBe(false);
    expect(isRemoteAddressOnGround('https::https://openheaders.io/r.git', 'network')).toBe(false);
    expect(isRemoteAddressOnGround('ftp://openheaders.io/r.git', 'network')).toBe(false);
    expect(isRemoteAddressOnGround('codecommit://profile@repo', 'network')).toBe(false);
  });

  it('compares a scheme as written: git knows no other spelling of it', () => {
    expect(isRemoteAddressOnGround('HTTPS://openheaders.io/r.git', 'network')).toBe(false);
    expect(isRemoteAddressOnGround('git+ssh://openheaders.io/r.git', 'network')).toBe(false);
    expect(isRemoteAddressOnGround(' https://openheaders.io/r.git', 'network')).toBe(false);
  });

  it('refuses anyone else a short ssh form whose host is one character: a drive where git runs on Windows', () => {
    expect(isRemoteAddressOnGround('C:repos/r.git', 'network')).toBe(false);
    expect(isRemoteAddressOnGround('C:\\repos\\r.git', 'network')).toBe(false);
    expect(isRemoteAddressOnGround('ä:r.git', 'network')).toBe(false);
    expect(isRemoteAddressOnGround('[::1]:r.git', 'network')).toBe(false);
    expect(isRemoteAddressOnGround(':r.git', 'network')).toBe(false);
    expect(isRemoteAddressOnGround('ab:r.git', 'network')).toBe(true);
  });
});
