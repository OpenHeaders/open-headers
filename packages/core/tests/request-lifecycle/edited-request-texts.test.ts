import { describe, expect, it } from 'vitest';

import { type EditedRequest, editedRequestTexts, fillEditedRequestTexts } from '../../src/request-lifecycle';

const edited = (overrides: Partial<EditedRequest> = {}): EditedRequest => ({
  url: 'https://{{HOST}}/v2/orders?state={{STATE}}',
  method: 'POST',
  headers: [
    ['X-App', '{{APP}}'],
    ['{{HEADER}}', 'web'],
  ],
  body: { content: '{"customer":"{{CUSTOMER}}"}', encoding: '' },
  ...overrides,
});

const upper = (text: string): string => text.toUpperCase();

describe('the texts of a changed request that may hold a reference', () => {
  it('are its address, the names and values of its headers and its text body, in that order', () => {
    expect(editedRequestTexts(edited())).toEqual([
      'https://{{HOST}}/v2/orders?state={{STATE}}',
      'X-App',
      '{{APP}}',
      '{{HEADER}}',
      'web',
      '{"customer":"{{CUSTOMER}}"}',
    ]);
  });

  it('leave out a body of bytes, and have none where there is no body', () => {
    const bytes = { content: 'e3tDVVNUT01FUn19', encoding: 'base64' } as const;
    expect(editedRequestTexts(edited({ headers: [], body: bytes }))).toEqual([
      'https://{{HOST}}/v2/orders?state={{STATE}}',
    ]);
    expect(editedRequestTexts(edited({ headers: [], body: null }))).toEqual([
      'https://{{HOST}}/v2/orders?state={{STATE}}',
    ]);
  });
});

describe('filling a changed request', () => {
  it('passes each such text through, and leaves the method as it is', () => {
    expect(fillEditedRequestTexts(edited({ method: 'post' }), upper)).toEqual({
      url: 'HTTPS://{{HOST}}/V2/ORDERS?STATE={{STATE}}',
      method: 'post',
      headers: [
        ['X-APP', '{{APP}}'],
        ['{{HEADER}}', 'WEB'],
      ],
      body: { content: '{"CUSTOMER":"{{CUSTOMER}}"}', encoding: '' },
    });
  });

  it('hands a body of bytes back as it was read', () => {
    const bytes = { content: 'e3tDVVNUT01FUn19', encoding: 'base64' } as const;
    expect(fillEditedRequestTexts(edited({ body: bytes }), upper).body).toBe(bytes);
    expect(fillEditedRequestTexts(edited({ body: null }), upper).body).toBeNull();
  });

  it('fills exactly the texts that are read for references', () => {
    const read = editedRequestTexts(edited());
    const filled: string[] = [];
    fillEditedRequestTexts(edited(), (text) => {
      filled.push(text);
      return text;
    });
    expect(filled).toEqual(read);
  });
});
