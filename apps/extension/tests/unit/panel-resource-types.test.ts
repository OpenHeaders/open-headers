/**
 * The Network list's type chips: which request types each one lists.
 */

import { matchesResourceType } from '@openheaders/ui/panel/components/traffic/resource-types';
import { describe, expect, it } from 'vitest';

const only = (...chips: string[]): ReadonlySet<string> => new Set(chips);

describe('matchesResourceType', () => {
  it('lists every type where no chip is on', () => {
    for (const type of ['fetch', 'preflight', 'image', undefined]) {
      expect(matchesResourceType(type, only())).toBe(true);
    }
  });

  it.each(['xmlhttprequest', 'xhr', 'fetch', 'eventsource', 'XHR', 'Fetch'])(
    'Fetch/XHR lists a page’s own call of type %s',
    (type) => {
      expect(matchesResourceType(type, only('xhr'))).toBe(true);
    },
  );

  it.each(['preflight', 'Preflight'])('Fetch/XHR lists the question the browser asks before one: %s', (type) => {
    expect(matchesResourceType(type, only('xhr'))).toBe(true);
  });

  it('Other lists a preflight too, as it did', () => {
    expect(matchesResourceType('preflight', only('other'))).toBe(true);
  });

  it.each(['doc', 'js', 'css', 'img', 'media', 'font', 'ws', 'manifest', 'wasm'])(
    'the %s chip lists no preflight',
    (chip) => {
      expect(matchesResourceType('preflight', only(chip))).toBe(false);
    },
  );

  it.each(['script', 'image', 'main_frame', 'websocket', 'ping'])('Fetch/XHR lists no %s', (type) => {
    expect(matchesResourceType(type, only('xhr'))).toBe(false);
  });

  it('lists a type any one of the chips that are on lists', () => {
    expect(matchesResourceType('preflight', only('img', 'xhr'))).toBe(true);
    expect(matchesResourceType('script', only('img', 'xhr'))).toBe(false);
  });
});
