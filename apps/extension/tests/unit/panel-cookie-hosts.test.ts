import { cookieHostRoster, requestChainUrls, requestOrigins } from '@openheaders/ui/panel/data/cookies/cookie-hosts';
import { describe, expect, it } from 'vitest';

function frame(url: string, isMainFrame = false) {
  return { url, origin: new URL(url).origin, isMainFrame };
}

function hop(sourceUrl: string, redirectUrl: string) {
  return { sourceUrl, redirectUrl, statusCode: 302, timestampMs: 0 };
}

describe('requestChainUrls', () => {
  it('yields every hop of a redirect chain, then where the request ended', () => {
    const urls = [
      ...requestChainUrls([
        { url: 'https://app.openheaders.io/a', redirectHops: [] },
        {
          url: 'https://app.openheaders.io/home',
          redirectHops: [
            hop('http://openheaders.io/', 'https://sso.openheaders.io/login'),
            hop('https://sso.openheaders.io/login', 'https://app.openheaders.io/home'),
          ],
        },
      ]),
    ];
    expect(urls).toEqual([
      'https://app.openheaders.io/a',
      'http://openheaders.io/',
      'https://sso.openheaders.io/login',
      'https://app.openheaders.io/home',
    ]);
  });
});

describe('requestOrigins', () => {
  it('keeps each origin once, in first-seen order', () => {
    expect(
      requestOrigins([
        'https://app.openheaders.io/a?x=1',
        'https://api.openheaders.io/v2/config',
        'https://app.openheaders.io/b#frag',
        'https://API.openheaders.io/v2/other',
      ]),
    ).toEqual(['https://app.openheaders.io', 'https://api.openheaders.io']);
  });

  it('reads a WebSocket address as the origin its handshake is sent to', () => {
    expect(requestOrigins(['wss://live.openheaders.io/socket', 'ws://127.0.0.1:3000/net/ws-echo'])).toEqual([
      'https://live.openheaders.io',
      'http://127.0.0.1:3000',
    ]);
  });

  it('keeps ports and schemes apart and drops what no cookie travels to', () => {
    expect(
      requestOrigins([
        'http://openheaders.io:3000/',
        'https://openheaders.io/',
        'https://user:secret@openheaders.io/private',
        'data:text/plain;base64,aGk=',
        'blob:https://app.openheaders.io/0b1c',
        'chrome-extension://abcdefghijklmnop/panel.html',
        'about:blank',
        'not a url',
      ]),
    ).toEqual(['http://openheaders.io:3000', 'https://openheaders.io']);
  });
});

describe('cookieHostRoster', () => {
  it('lists the page, its frames, the other hosts of its site, then other sites — each group by name', () => {
    const roster = cookieHostRoster(
      [frame('https://app.openheaders.io/dashboard?tab=1', true), frame('https://pay.openheaders.com/frame')],
      [
        'https://tracker.example.com',
        'https://cdn.openheaders.io',
        'https://app.openheaders.io',
        'https://api.openheaders.io',
        'https://openheaders.io',
        'https://analytics.example.com',
      ],
    );
    expect(roster.map((entry) => `${entry.relation}:${entry.key}`)).toEqual([
      'page:app.openheaders.io',
      'frame:pay.openheaders.com',
      'site:api.openheaders.io',
      'site:cdn.openheaders.io',
      'site:openheaders.io',
      'other:analytics.example.com',
      'other:tracker.example.com',
    ]);
  });

  it('reads the page and a frame through their own URL, a request host through its origin', () => {
    const roster = cookieHostRoster(
      [frame('https://app.openheaders.io/dashboard', true), frame('https://pay.openheaders.com/frame/1')],
      ['https://api.openheaders.io'],
    );
    expect(roster.map((entry) => entry.url)).toEqual([
      'https://app.openheaders.io/dashboard',
      'https://pay.openheaders.com/frame/1',
      'https://api.openheaders.io/',
    ]);
  });

  it('lists a host once whatever ports and schemes reached it, read through https when it was', () => {
    const roster = cookieHostRoster(
      [frame('http://app.openheaders.io:3000/', true)],
      [
        'http://api.openheaders.io:3000',
        'http://api.openheaders.io:3443',
        'https://api.openheaders.io:3443',
        'https://api.openheaders.io',
        'https://app.openheaders.io',
      ],
    );
    expect(roster).toEqual([
      {
        key: 'app.openheaders.io',
        label: 'app.openheaders.io',
        url: 'http://app.openheaders.io:3000/',
        relation: 'page',
      },
      {
        key: 'api.openheaders.io',
        label: 'api.openheaders.io',
        url: 'https://api.openheaders.io:3443/',
        relation: 'site',
      },
    ]);
  });

  it('keeps a frame a frame when a request reaches its host too', () => {
    const roster = cookieHostRoster(
      [frame('https://app.openheaders.io/', true), frame('https://api.openheaders.io/embed')],
      ['https://api.openheaders.io'],
    );
    expect(roster[1]).toEqual({
      key: 'api.openheaders.io',
      label: 'api.openheaders.io',
      url: 'https://api.openheaders.io/embed',
      relation: 'frame',
    });
  });

  it('skips frames with no http(s) address and has no hosts for a page without one', () => {
    expect(
      cookieHostRoster(
        [frame('https://app.openheaders.io/', true), { url: 'about:srcdoc', origin: 'null', isMainFrame: false }],
        [],
      ).map((entry) => entry.key),
    ).toEqual(['app.openheaders.io']);
    expect(
      cookieHostRoster(
        [{ url: 'chrome://settings/', origin: 'chrome://settings', isMainFrame: true }],
        ['https://api.openheaders.io'],
      ),
    ).toEqual([]);
    expect(cookieHostRoster([], ['https://api.openheaders.io'])).toEqual([]);
  });

  it('tells an address apart from a domain — no host is the sibling of an IP', () => {
    const roster = cookieHostRoster(
      [frame('http://127.0.0.1:3000/', true)],
      ['http://10.0.0.1:8080', 'http://localhost:3000'],
    );
    expect(roster.map((entry) => `${entry.relation}:${entry.key}`)).toEqual([
      'page:127.0.0.1',
      'other:10.0.0.1',
      'other:localhost',
    ]);
  });
});
