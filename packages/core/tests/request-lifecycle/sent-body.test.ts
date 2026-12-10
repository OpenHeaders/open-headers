import { describe, expect, it } from 'vitest';

import { declaredSentBodyBytes, sentBodyStanding } from '../../src/request-lifecycle';
import type { InspectorHarEntry } from '../../src/types/har-source';

type HarRequest = NonNullable<InspectorHarEntry['request']>;

function makeEntry(request: Partial<HarRequest> = {}, marks: Partial<InspectorHarEntry> = {}): InspectorHarEntry {
  return {
    startedDateTime: '2026-12-10T10:00:00.000Z',
    request: {
      method: 'POST',
      url: 'https://api.openheaders.io/v2/orders',
      headers: [],
      queryString: [],
      ...request,
    },
    _ohEntrySource: 'cdp',
    ...marks,
  };
}

describe('sentBodyStanding', () => {
  it('reads a body the record holds as recorded, whatever else the entry says', () => {
    const postData = { mimeType: 'application/json', text: '{"buyer":"John Doe"}' };
    expect(sentBodyStanding(makeEntry({ postData }))).toBe('recorded');
    expect(sentBodyStanding(makeEntry({ postData }, { _ohRequestHasBody: true }))).toBe('recorded');
    expect(sentBodyStanding(makeEntry({ postData }, { _ohEntrySource: 'webrequest-partial' }))).toBe('recorded');
  });

  it('reads a body its request event announced and left out as one with the debugger', () => {
    expect(sentBodyStanding(makeEntry({}, { _ohRequestHasBody: true }))).toBe('with-debugger');
  });

  it('reads an announced body with an empty text beside it as one with the debugger', () => {
    const postData = { mimeType: 'multipart/form-data', text: '' };
    expect(sentBodyStanding(makeEntry({ postData }, { _ohRequestHasBody: true }))).toBe('with-debugger');
  });

  it.each(['POST', 'PUT', 'PATCH', 'DELETE', 'post'])(
    'reads a %s the capture with no feed built as one whose body was never kept',
    (method) => {
      expect(sentBodyStanding(makeEntry({ method }, { _ohEntrySource: 'webrequest-partial' }))).toBe('never-kept');
    },
  );

  it.each(['GET', 'HEAD', 'get'])('knows of no body for a %s the capture with no feed built', (method) => {
    expect(sentBodyStanding(makeEntry({ method }, { _ohEntrySource: 'webrequest-partial' }))).toBe('none');
  });

  it('knows of no body where the debugger announced none', () => {
    expect(sentBodyStanding(makeEntry())).toBe('none');
  });

  it('knows of no body for an entry with no request, and for none at all', () => {
    expect(sentBodyStanding({ startedDateTime: '2026-12-10T10:00:00.000Z', _ohRequestHasBody: true })).toBe('none');
    expect(sentBodyStanding(null)).toBe('none');
    expect(sentBodyStanding(undefined)).toBe('none');
  });
});

describe('declaredSentBodyBytes', () => {
  const withLength = (value: string) => makeEntry({ headers: [{ name: 'Content-Length', value }] });

  it('reads the length the wire declared, by any casing of the header', () => {
    expect(declaredSentBodyBytes(withLength('100029'))).toBe(100029);
    expect(declaredSentBodyBytes(makeEntry({ headers: [{ name: 'content-length', value: '0' }] }))).toBe(0);
  });

  it.each(['', 'many', '-1', '1.5'])('reads %j as no length', (value) => {
    expect(declaredSentBodyBytes(withLength(value))).toBeUndefined();
  });

  it('reads none where the headers declare none', () => {
    expect(declaredSentBodyBytes(makeEntry())).toBeUndefined();
  });
});
