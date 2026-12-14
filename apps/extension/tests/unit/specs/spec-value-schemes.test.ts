/**
 * Which schemes a way to sign in of a spec's text can be given, asked
 * by where the way, or a list of ways, is written.
 *
 * Pins the contract: the format says what the place is and which of the
 * schemes the text defines it lacks — a way those it does not name, a
 * list those that are no way of it by themselves — and the door says
 * each by its name, with its type as the quiet text beside it. None at
 * a place that is neither, at one a page writes no scheme at by itself,
 * where none is left to give, in a text written in JSON, in a format
 * that says no such list and in a text no reader reads.
 */

import type { SpecFormat } from '@openheaders/core/types';
import { readSpecCardSource } from '@openheaders/ui/workbench/components/specs/spec-card';
import { convertSpecText } from '@openheaders/ui/workbench/components/specs/spec-syntax-convert';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { specValueSchemes } from '@openheaders/ui/workbench/components/specs/spec-value-schemes';
import { describe, expect, it } from 'vitest';
import { NOTE_TOPICS } from '../../__fixtures__/asyncapi-note-topics';
import { NOTES_HTTP } from '../../__fixtures__/openapi-notes';

function schemesAt(text: string, format: SpecFormat, ...at: string[]) {
  const groups = buildSpecOutlineGroups(text, format);
  if (groups === null) throw new Error('the text has no outline');
  return specValueSchemes(readSpecCardSource(text, format, groups), at);
}

const CREATE_LIST = ['paths', '/notes', 'post', 'security'];

describe('the schemes a way to sign in can be given', () => {
  it('are those the text defines that the way does not name, each by its name with its type beside it', () => {
    expect(schemesAt(NOTES_HTTP, 'openapi-3.1', ...CREATE_LIST, '0')).toEqual([{ name: 'bearerAuth', detail: 'http' }]);
    expect(schemesAt(NOTES_HTTP, 'openapi-3.1', 'security', '0')).toEqual([{ name: 'oauth2', detail: 'oauth2' }]);
  });

  it('are, for a list of ways, those that are no way of it by themselves', () => {
    expect(schemesAt(NOTES_HTTP, 'openapi-3.1', ...CREATE_LIST)).toEqual([
      { name: 'bearerAuth', detail: 'http' },
      { name: 'oauth2', detail: 'oauth2' },
    ]);
    expect(schemesAt(NOTES_HTTP, 'openapi-3.1', 'security')).toEqual([{ name: 'oauth2', detail: 'oauth2' }]);
  });

  it('say no quiet text for a scheme that writes no type', () => {
    const text = NOTES_HTTP.replace('    bearerAuth:\n      type: http\n', '    bearerAuth:\n');
    expect(text).not.toBe(NOTES_HTTP);
    expect(schemesAt(text, 'openapi-3.1', ...CREATE_LIST, '0')).toEqual([{ name: 'bearerAuth' }]);
  });

  it('are none where no scheme is left to give, and for a list that holds no way', () => {
    const both = NOTES_HTTP.replace(
      "        - oauth2: ['notes:write']\n",
      '        - oauth2: []\n          bearerAuth: []\n',
    );
    expect(both).not.toBe(NOTES_HTTP);
    expect(schemesAt(both, 'openapi-3.1', ...CREATE_LIST, '0')).toBeNull();
    expect(schemesAt(NOTES_HTTP, 'openapi-3.1', 'paths', '/notes', 'get', 'security')).toBeNull();
    expect(schemesAt(NOTES_HTTP, 'openapi-3.1', 'paths', '/notes/{noteId}', 'delete', 'security')).toBeNull();
  });

  it('are none at a place that is neither a way nor a list of ways', () => {
    expect(schemesAt(NOTES_HTTP, 'openapi-3.1', 'paths', '/notes', 'post', 'tags')).toBeNull();
    expect(schemesAt(NOTES_HTTP, 'openapi-3.1', 'security', '0', 'bearerAuth')).toBeNull();
    expect(schemesAt(NOTES_HTTP, 'openapi-3.1', 'components', 'securitySchemes')).toBeNull();
  });

  it('are none in a text written in JSON: a page writes none there', () => {
    const converted = convertSpecText(NOTES_HTTP, 'json', { tabSize: 2, insertSpaces: true });
    if (!converted.ok) throw new Error('the text did not convert');
    expect(schemesAt(converted.text, 'openapi-3.1', ...CREATE_LIST, '0')).toBeNull();
    expect(schemesAt(converted.text, 'openapi-3.1', 'security')).toBeNull();
  });

  it('are none in a format that says no such list, and in a text no reader reads', () => {
    expect(schemesAt(NOTE_TOPICS, 'asyncapi', 'security')).toBeNull();
    expect(schemesAt(NOTE_TOPICS, 'asyncapi', 'security', '0')).toBeNull();
    expect(
      specValueSchemes({ format: 'openapi-3.1', label: 'OpenAPI 3.1', groups: [], document: null }, ['security']),
    ).toBeNull();
  });
});
