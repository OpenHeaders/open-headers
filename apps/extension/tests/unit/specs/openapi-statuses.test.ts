/**
 * The statuses a response of an OpenAPI operation is written under.
 *
 * Pins the contract: a status is a code of three digits from 100 to
 * 599, a range of them by its first digit with two capital X, or
 * `default`, and no other text. The known ones are statuses all, each
 * once, with `default` among them; every code among them goes by what
 * HTTP calls it, and `default` and a code that is not known by none.
 */

import {
  isOpenApiStatus,
  OPENAPI_KNOWN_STATUSES,
  openApiStatusPhrase,
} from '@openheaders/ui/workbench/components/specs/openapi-statuses';
import { describe, expect, it } from 'vitest';

describe('a status a response is written under', () => {
  it('is a code of three digits, a range by its first digit, or default', () => {
    for (const status of ['100', '200', '204', '404', '418', '599', '1XX', '2XX', '5XX', 'default']) {
      expect(isOpenApiStatus(status), status).toBe(true);
    }
  });

  it('is no other text', () => {
    const none = [
      '',
      '20',
      '2000',
      '099',
      '600',
      '6XX',
      '0XX',
      '2xx',
      '2X0',
      '20X',
      'Default',
      'ok',
      ' 200',
      '200 ',
      '2.0',
    ];
    for (const text of none) expect(isOpenApiStatus(text), JSON.stringify(text)).toBe(false);
  });
});

describe('the statuses that are known', () => {
  it('are statuses all, each once, default among them', () => {
    for (const status of OPENAPI_KNOWN_STATUSES) expect(isOpenApiStatus(status), status).toBe(true);
    expect(new Set(OPENAPI_KNOWN_STATUSES).size).toBe(OPENAPI_KNOWN_STATUSES.length);
    expect(OPENAPI_KNOWN_STATUSES).toContain('default');
    expect(OPENAPI_KNOWN_STATUSES).toEqual(expect.arrayContaining(['200', '201', '204', '400', '401', '404', '500']));
  });

  it('go by what HTTP calls them, every code of them', () => {
    expect(openApiStatusPhrase('200')).toBe('OK');
    expect(openApiStatusPhrase('201')).toBe('Created');
    expect(openApiStatusPhrase('404')).toBe('Not Found');
    expect(openApiStatusPhrase('429')).toBe('Too Many Requests');
    for (const status of OPENAPI_KNOWN_STATUSES.filter((known) => known !== 'default')) {
      expect(openApiStatusPhrase(status), status).toMatch(/^[A-Z]/);
    }
  });

  it('have no name for default, a range, and a code that is not known', () => {
    expect(openApiStatusPhrase('default')).toBeUndefined();
    expect(openApiStatusPhrase('4XX')).toBeUndefined();
    expect(openApiStatusPhrase('418')).toBeUndefined();
  });
});
