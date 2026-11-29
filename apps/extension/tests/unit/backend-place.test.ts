/**
 * The place a joined backend reads as (the Backup and Sync UX plan D3):
 * the kind off core's rule, the name label-first — a server then by the
 * workspace group it provides, then its address's host; an unlabelled
 * desktop app carries no name, it IS this computer.
 */

import { backendAddressText, backendPlace, desktopAppRecord, urlHost } from '@openheaders/ui/shared/backend';
import { describe, expect, it } from 'vitest';

describe('backendPlace', () => {
  it("the label wins on every host; the kind stays the record's", () => {
    expect(backendPlace('extension', { label: ' Acme ', url: 'wss://acme.openheaders.io' }, ['Other'])).toEqual({
      kind: 'server',
      name: 'Acme',
    });
    expect(backendPlace('extension', { label: 'My Mac', url: 'ws://127.0.0.1:8137' }, [])).toEqual({
      kind: 'desktop-app',
      name: 'My Mac',
    });
  });

  it('an unlabelled loopback address from a browser host is the desktop app on this computer, nameless', () => {
    expect(backendPlace('extension', { label: '', url: 'ws://127.0.0.1:8137' }, ['my-mac'])).toEqual({
      kind: 'desktop-app',
      name: null,
    });
    expect(backendPlace('web', { label: '', url: 'ws://localhost:8137' }, [])).toEqual({
      kind: 'desktop-app',
      name: null,
    });
  });

  it('a loopback daemon on another port is a server on this computer from a browser host too', () => {
    expect(backendPlace('extension', { label: 'Daemon A', url: 'ws://127.0.0.1:19537' }, ['my-mac'])).toEqual({
      kind: 'server',
      name: 'Daemon A',
    });
    expect(backendPlace('extension', { label: '', url: 'ws://127.0.0.1:19337' }, ['my-mac'])).toEqual({
      kind: 'server',
      name: 'my-mac',
    });
  });

  it('on the desktop host a loopback address is a server on this computer, named by its host', () => {
    expect(backendPlace('desktop', { label: '', url: 'ws://127.0.0.1:9137' }, [])).toEqual({
      kind: 'server',
      name: '127.0.0.1',
    });
  });

  it('a server is named by the workspace group it provides', () => {
    expect(backendPlace('extension', { label: '', url: 'wss://acme.openheaders.io' }, ['Acme'])).toEqual({
      kind: 'server',
      name: 'Acme',
    });
  });

  it('a nameless server falls back to its address host, the raw address when it does not parse', () => {
    expect(backendPlace('extension', { label: '', url: 'wss://acme.openheaders.io:8443' }, [])).toEqual({
      kind: 'server',
      name: 'acme.openheaders.io',
    });
    expect(urlHost('not a url')).toBe('not a url');
  });

  it('the desktop app record is the one the place rule calls the desktop app — never a loopback daemon on another port', () => {
    const desktop = { url: 'ws://127.0.0.1:8137' };
    const daemon = { url: 'ws://127.0.0.1:19537' };
    const server = { url: 'wss://acme.openheaders.io' };
    expect(desktopAppRecord('extension', [server, daemon, desktop])).toBe(desktop);
    expect(desktopAppRecord('extension', [server, daemon])).toBeUndefined();
    expect(desktopAppRecord('desktop', [desktop])).toBeUndefined();
  });

  it("a backend present by construction — the web tab's serving daemon — is the server its group names", () => {
    expect(backendPlace('web', null, ['Acme'])).toEqual({ kind: 'server', name: 'Acme' });
    expect(backendPlace('web', null, [])).toEqual({ kind: 'server', name: null });
  });
});

describe('backendAddressText', () => {
  it("a server's stored address reads as the address of its page", () => {
    expect(backendAddressText('server', 'wss://acme.openheaders.io')).toBe('https://acme.openheaders.io');
    expect(backendAddressText('server', 'wss://acme.openheaders.io:8443')).toBe('https://acme.openheaders.io:8443');
    expect(backendAddressText('server', 'ws://192.168.1.20:8137')).toBe('http://192.168.1.20:8137');
    expect(backendAddressText('server', 'ws://127.0.0.1:19337')).toBe('http://127.0.0.1:19337');
  });

  it("the desktop app's reads as its host and port", () => {
    expect(backendAddressText('desktop-app', 'ws://127.0.0.1:8137')).toBe('127.0.0.1:8137');
    expect(backendAddressText('desktop-app', 'ws://localhost:8137')).toBe('localhost:8137');
  });

  it('an address that does not parse shows as stored', () => {
    expect(backendAddressText('server', 'ws://')).toBe('ws://');
    expect(backendAddressText('desktop-app', 'not a url')).toBe('not a url');
  });
});
