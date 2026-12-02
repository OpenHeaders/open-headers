/**
 * Where a window may take itself. The cases a window met on a real
 * shell — a local file, a local port, a host written after a name and
 * an `@`, a host outside the machine — are kept here against the rule
 * a built app's window states (its bundle's own page) and against the
 * one a dev window states (the dev server's page); a file address is
 * read as the file it names, on Windows without regard to case; the
 * script room's window goes nowhere.
 */

import { describe, expect, it } from 'vitest';
import { isOwnPage, mayNavigate, NOWHERE, ownPageOnly } from '@/main/bootstrap/navigation-rule';

const BUILT_PAGE = 'file:///Applications/OpenHeaders.app/Contents/Resources/app.asar/out/renderer/index.html';
const DEV_PAGE = 'http://localhost:5173';
const WINDOWS_PAGE =
  'file:///C:/Users/John%20Doe/AppData/Local/Programs/OpenHeaders/resources/app.asar/out/renderer/index.html';

describe("a built app's window — its bundle's own page and nowhere else", () => {
  const rule = ownPageOnly(BUILT_PAGE);
  const may = (address: string) => mayNavigate(rule, address, 'darwin');

  it('may load its own page again, whatever the query or the fragment', () => {
    expect(may(BUILT_PAGE)).toBe(true);
    expect(may(`${BUILT_PAGE}?view=activity`)).toBe(true);
    expect(may(`${BUILT_PAGE}#/requests/r1`)).toBe(true);
  });

  it.each([
    ['a local file', 'file:///etc/hosts'],
    ['another page of its own bundle', BUILT_PAGE.replace('index.html', 'sandbox.html')],
    ['a file beside its bundle', BUILT_PAGE.replace('out/renderer/index.html', 'out/main/index.js')],
    ['its own folder', BUILT_PAGE.replace('index.html', '')],
    ['a local port', 'http://localhost:8137/'],
    ['a host written after a name and an @', 'http://localhost:x@127.0.0.1:8137/'],
    ['an outside host', 'https://openheaders.io/'],
    ['a file on another machine', BUILT_PAGE.replace('file:///', 'file://files.openheaders.io/')],
    ['a script address', 'javascript:alert(1)'],
    ['a data address', 'data:text/html,<h1>x</h1>'],
    ['an address that does not parse', 'not an address'],
    ['an empty address', ''],
  ])('may not go to %s', (_what, address) => {
    expect(may(address)).toBe(false);
  });

  it('reads a file address as the file it names: escapes and dot segments', () => {
    expect(may(BUILT_PAGE.replace('OpenHeaders.app', 'Open%48eaders.app'))).toBe(true);
    expect(may(BUILT_PAGE.replace('index.html', './index.html'))).toBe(true);
    expect(may(BUILT_PAGE.replace('index.html', 'assets/../index.html'))).toBe(true);
    expect(may(BUILT_PAGE.replace('index.html', '../renderer/index.html'))).toBe(true);
    expect(may(BUILT_PAGE.replace('index.html', '../main/index.html'))).toBe(false);
  });

  it('refuses a file address whose escapes do not read', () => {
    expect(may(BUILT_PAGE.replace('index.html', '%E0%A4%A.html'))).toBe(false);
  });

  it('keeps a file name apart from one that differs by case, off Windows', () => {
    expect(may(BUILT_PAGE.replace('index.html', 'INDEX.html'))).toBe(false);
  });
});

describe("a dev window — the dev server's own page and nowhere else", () => {
  const rule = ownPageOnly(DEV_PAGE);
  const may = (address: string) => mayNavigate(rule, address, 'darwin');

  it('may load its own page again', () => {
    expect(may('http://localhost:5173/')).toBe(true);
    expect(may('http://localhost:5173/?t=1764707000000')).toBe(true);
    expect(may('HTTP://LOCALHOST:5173/#/requests')).toBe(true);
  });

  it.each([
    ['another local port', 'http://localhost:5174/'],
    ['the same port without a port', 'http://localhost/'],
    ['another page of the dev server', 'http://localhost:5173/sandbox.html'],
    ['a host written after a name and an @', 'http://localhost:5173@127.0.0.1:5173/'],
    ['its own host under a name', 'http://john-doe@localhost:5173/'],
    ['its own host under a name and a password', 'http://john-doe:secret@localhost:5173/'],
    ['a host that only begins like its own', 'http://localhost.openheaders.io:5173/'],
    ['the loopback address by number', 'http://127.0.0.1:5173/'],
    ['its own host over another scheme', 'https://localhost:5173/'],
    ['a local file', 'file:///etc/hosts'],
    ['an outside host', 'https://openheaders.io/'],
  ])('may not go to %s', (_what, address) => {
    expect(may(address)).toBe(false);
  });
});

describe('a file address on Windows', () => {
  const rule = ownPageOnly(WINDOWS_PAGE);
  const may = (address: string) => mayNavigate(rule, address, 'win32');

  it('is the same file whatever the case of its drive letter and of its path', () => {
    expect(may(WINDOWS_PAGE)).toBe(true);
    expect(may(WINDOWS_PAGE.replace('file:///C:/', 'file:///c:/'))).toBe(true);
    expect(may(WINDOWS_PAGE.replace('/Users/', '/USERS/').replace('index.html', 'Index.HTML'))).toBe(true);
  });

  it('is the same file written with backslashes or with its spaces unescaped', () => {
    expect(
      may(
        'file:///C:\\Users\\John Doe\\AppData\\Local\\Programs\\OpenHeaders\\resources\\app.asar\\out\\renderer\\index.html',
      ),
    ).toBe(true);
  });

  it.each([
    ['the same path on another drive', WINDOWS_PAGE.replace('file:///C:/', 'file:///D:/')],
    ['the same path on a share', WINDOWS_PAGE.replace('file:///C:/', 'file://fileserver/C$/')],
    ['a system file', 'file:///C:/Windows/System32/drivers/etc/hosts'],
    ['another page of its own bundle', WINDOWS_PAGE.replace('index.html', 'sandbox.html')],
    ['a local port', 'http://localhost:8137/'],
  ])('is not %s', (_what, address) => {
    expect(may(address)).toBe(false);
  });

  it('a page on a share is its own under any case of the share and of the path', () => {
    const shared = 'file://fileserver/apps/OpenHeaders/out/renderer/index.html';
    expect(isOwnPage(shared, 'file://FILESERVER/Apps/openheaders/out/renderer/index.html', 'win32')).toBe(true);
    expect(isOwnPage(shared, 'file://otherserver/apps/OpenHeaders/out/renderer/index.html', 'win32')).toBe(false);
    expect(isOwnPage(shared, 'file:///apps/OpenHeaders/out/renderer/index.html', 'win32')).toBe(false);
  });
});

describe("the script room's window — nowhere", () => {
  it.each([
    ['its own page', BUILT_PAGE.replace('index.html', 'sandbox.html')],
    ['a local file', 'file:///etc/hosts'],
    ['a local port', 'http://localhost:8137/'],
    ['a host written after a name and an @', 'http://localhost:x@127.0.0.1:8137/'],
    ['an outside host', 'https://openheaders.io/'],
  ])('may not go to %s', (_what, address) => {
    expect(mayNavigate(NOWHERE, address, 'darwin')).toBe(false);
    expect(mayNavigate(NOWHERE, address, 'win32')).toBe(false);
  });
});

describe('a rule stated with a page that is no address', () => {
  it('lets the window go nowhere', () => {
    expect(mayNavigate(ownPageOnly(''), '', 'darwin')).toBe(false);
    expect(mayNavigate(ownPageOnly('index.html'), 'index.html', 'darwin')).toBe(false);
  });
});
