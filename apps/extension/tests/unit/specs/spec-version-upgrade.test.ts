/**
 * A spec's text upgraded to the version a newer text declares: which
 * texts are offered it, what the text is written as in the syntax it is
 * in, what is said to be left out, and what is refused with a sentence.
 */

import type { OpenApiUpgradeLeft } from '@openheaders/core/openapi-upgrade';
import {
  type SpecUpgrade,
  specUpgradeLabel,
  specUpgradeLeftLine,
  upgradeSpecText,
} from '@openheaders/ui/workbench/components/specs/spec-version-upgrade';
import { describe, expect, it } from 'vitest';
import { NOTES_20 } from '../../__fixtures__/openapi-notes-20';

const SPACES = { tabSize: 2, insertSpaces: true };

function upgraded(result: SpecUpgrade | null): Extract<SpecUpgrade, { ok: true }> {
  if (result === null) throw new Error('no upgrade offered');
  if (!result.ok) throw new Error(`refused: ${result.message}`);
  return result;
}

/** The keys a YAML text writes at one indent, in the order it writes them. */
function keysAt(text: string, indent: string): string[] {
  const key = new RegExp(`^${indent}(\\S[^:]*):`);
  return text.split('\n').flatMap((line) => key.exec(line)?.[1] ?? []);
}

/** The words a line is said in, with what it is said of: the key, then each value by its name. */
const said = (key: string, values?: Record<string, unknown>) => `${key} ${JSON.stringify(values ?? {})}`;

describe('the format a text can be upgraded to', () => {
  it('is OpenAPI 3.1 for a 2.0 text, whatever the spec was made as', () => {
    const v2 = { major: 2, minor: 0, edition: false };
    expect(specUpgradeLabel('openapi-3.0', v2)).toBe('OpenAPI 3.1');
    expect(specUpgradeLabel('openapi-3.1', v2)).toBe('OpenAPI 3.1');
  });

  it('is none for a 3.x text, a text that declares no version, and another family’s', () => {
    expect(specUpgradeLabel('openapi-3.1', { major: 3, minor: 0, edition: false })).toBeNull();
    expect(specUpgradeLabel('openapi-3.1', { major: 3, minor: 2, edition: false })).toBeNull();
    expect(specUpgradeLabel('openapi-3.1', null)).toBeNull();
    expect(specUpgradeLabel('asyncapi', { major: 2, minor: 6, edition: false })).toBeNull();
    expect(specUpgradeLabel('protobuf', { major: 2, minor: null, edition: false })).toBeNull();
  });
});

describe('a text upgraded', () => {
  it('is a 3.1 text of the same service, in YAML where the text is YAML', () => {
    const result = upgraded(upgradeSpecText(NOTES_20, 'yaml', SPACES));
    expect(result.text.startsWith('openapi: 3.1.0\n')).toBe(true);
    expect(keysAt(result.text, '')).toEqual(['openapi', 'info', 'servers', 'tags', 'security', 'paths', 'components']);
    expect(result.text).toContain(
      'servers:\n  - url: https://api.openheaders.io/v1\n  - url: http://api.openheaders.io/v1\n',
    );
    expect(result.text).toContain(
      '          application/xml:\n            schema:\n              $ref: "#/components/schemas/NewNote"\n',
    );
    const components = result.text.slice(result.text.indexOf('\ncomponents:\n'));
    expect(keysAt(components, '  ')).toEqual(['schemas', 'parameters', 'responses', 'securitySchemes']);
    expect(result.text).not.toContain('swagger');
    expect(result.text).not.toContain('#/definitions/');
  });

  it('says what the new text has no place for, and no comment where the text holds none', () => {
    const result = upgraded(upgradeSpecText(NOTES_20, 'yaml', SPACES));
    expect(result.left).toEqual([
      { kind: 'body-name', at: ['paths', '/notes', 'post', 'parameters', '0', 'name'], name: 'note' },
    ]);
    expect(result.commentsLost).toBe(0);
  });

  it('counts the comments a text written anew cannot keep', () => {
    const text = `# The notes service\n${NOTES_20.replace('paths:\n', '# Every call\npaths: # all of them\n')}`;
    expect(upgraded(upgradeSpecText(text, 'yaml', SPACES)).commentsLost).toBe(3);
  });

  it('stays JSON where the text is JSON, indented as the editor indents, a long number whole', () => {
    const text = JSON.stringify({
      swagger: '2.0',
      info: { title: 'Notes', version: '1' },
      host: 'api.openheaders.io',
      paths: {},
      definitions: { Big: { type: 'integer', maximum: 0 } },
    }).replace('"maximum":0', '"maximum":9007199254740993');
    const result = upgraded(upgradeSpecText(text, 'json', { tabSize: 4, insertSpaces: true }));
    expect(result.text).toBe(
      [
        '{',
        '    "openapi": "3.1.0",',
        '    "info": {',
        '        "title": "Notes",',
        '        "version": "1"',
        '    },',
        '    "servers": [',
        '        {',
        '            "url": "https://api.openheaders.io"',
        '        }',
        '    ],',
        '    "paths": {},',
        '    "components": {',
        '        "schemas": {',
        '            "Big": {',
        '                "type": "integer",',
        '                "maximum": 9007199254740993',
        '            }',
        '        }',
        '    }',
        '}',
        '',
      ].join('\n'),
    );
  });

  it('is offered to no 3.x text, and to no text that declares no version', () => {
    expect(upgradeSpecText('openapi: 3.0.3\ninfo:\n  title: Notes\npaths: {}\n', 'yaml', SPACES)).toBeNull();
    expect(upgradeSpecText('info:\n  title: Notes\n', 'yaml', SPACES)).toBeNull();
  });

  it('refuses a text that does not parse, with the parser’s sentence', () => {
    const result = upgradeSpecText("swagger: '2.0'\ninfo: [\n", 'yaml', SPACES);
    expect(result).not.toBeNull();
    expect(result?.ok).toBe(false);
    if (result !== null && !result.ok) expect(result.message).not.toContain('\n');
  });
});

describe('a thing left out, as a line', () => {
  const line = (left: OpenApiUpgradeLeft) => specUpgradeLeftLine(left, said);

  it('says an operation by its method and path', () => {
    expect(line({ kind: 'body-name', at: ['paths', '/notes', 'post', 'parameters', '0', 'name'], name: 'note' })).toBe(
      said('workbench.editors.spec.upgrade.left.bodyName', { name: 'note', place: 'POST /notes' }),
    );
    expect(line({ kind: 'content-types', at: ['paths', '/notes', 'get', 'consumes'], keyword: 'consumes' })).toBe(
      said('workbench.editors.spec.upgrade.left.contentTypes', { keyword: 'consumes', place: 'GET /notes' }),
    );
  });

  it('says a path’s own by the path, and a reusable part by the names that lead to it', () => {
    expect(line({ kind: 'empty-value', at: ['paths', '/notes', 'parameters', '0', 'allowEmptyValue'] })).toBe(
      said('workbench.editors.spec.upgrade.left.emptyValue', { place: '/notes' }),
    );
    expect(line({ kind: 'unused-body', at: ['parameters', 'spare'] })).toBe(
      said('workbench.editors.spec.upgrade.left.unusedBody', { place: 'parameters › spare' }),
    );
    expect(line({ kind: 'list-format', at: ['parameters', 'ids', 'collectionFormat'], format: 'tsv' })).toBe(
      said('workbench.editors.spec.upgrade.left.listFormat', {
        format: 'tsv',
        place: 'parameters › ids › collectionFormat',
      }),
    );
  });

  it('lists the schemes no request is sent over', () => {
    expect(line({ kind: 'socket-schemes', at: ['schemes'], schemes: ['ws', 'wss'] })).toBe(
      said('workbench.editors.spec.upgrade.left.socketSchemes', { schemes: 'ws, wss' }),
    );
  });
});
