/**
 * The rules engine over one text — the built-in sets run with nothing
 * set up: a finding names its rule, its grade and its place; a rule
 * that checks an example against the document's own schema speaks; a
 * text that does not read gives no finding (the app's readers say that
 * fault); a clean text gives none.
 */

import { describe, expect, it } from 'vitest';
import { lintSpecText } from '../../src/engine/lint';
import type { RuleFinding } from '../../src/finding';

const OPENAPI_WITH_FINDINGS = `openapi: 3.1.0
info:
  title: Notes API
  version: 1.0.0
servers:
  - url: https://api.openheaders.io/v1
paths:
  /notes:
    get:
      summary: List notes
      responses:
        '200':
          description: The notes
          content:
            application/json:
              schema:
                type: object
                required:
                  - id
                properties:
                  id:
                    type: string
              example:
                id: 7
`;

const OPENAPI_CLEAN = `openapi: 3.1.0
info:
  title: Notes API
  version: 1.0.0
  description: Write and find notes
  contact:
    name: John Doe
    url: https://openheaders.io
servers:
  - url: https://api.openheaders.io/v1
tags:
  - name: notes
    description: Notes
paths:
  /notes:
    get:
      operationId: listNotes
      summary: List notes
      description: Every note, newest first
      tags:
        - notes
      responses:
        '200':
          description: The notes
`;

const ASYNCAPI_WITH_FINDINGS = `asyncapi: 3.0.0
info:
  title: Note Events API
  version: 1.0.0
channels:
  noteEvents:
    address: /notes/events
`;

function rules(findings: readonly RuleFinding[]): string[] {
  return [...new Set(findings.map((finding) => finding.rule))].sort();
}

describe('lintSpecText — the built-in OpenAPI set', () => {
  it('names the rule, the grade and the place of a finding', async () => {
    const findings = await lintSpecText(OPENAPI_WITH_FINDINGS, 'openapi');
    expect(rules(findings)).toEqual(
      expect.arrayContaining(['info-contact', 'operation-description', 'operation-operationId', 'operation-tags']),
    );
    const noOperationId = findings.find((finding) => finding.rule === 'operation-operationId');
    expect(noOperationId).toMatchObject({ grade: 'warning', span: { start: { line: 8 } } });
    expect(noOperationId?.message).toBe('Operation must have "operationId".');
  });

  it("checks an example against the document's own schema", async () => {
    const findings = await lintSpecText(OPENAPI_WITH_FINDINGS, 'openapi');
    const badExample = findings.find((finding) => finding.rule === 'oas3-valid-media-example');
    expect(badExample).toMatchObject({ grade: 'error', span: { start: { line: 23 } } });
  });

  it('finds nothing in a text that keeps every rule', async () => {
    expect(await lintSpecText(OPENAPI_CLEAN, 'openapi')).toEqual([]);
  });

  it('gives no finding for a text that does not read', async () => {
    expect(await lintSpecText('openapi: 3.1.0\ninfo: [unclosed\n', 'openapi')).toEqual([]);
  });

  it('reads a text written in JSON with the same rules', async () => {
    const text = JSON.stringify(
      { openapi: '3.1.0', info: { title: 'Notes API', version: '1.0.0' }, paths: {} },
      null,
      2,
    );
    expect(rules(await lintSpecText(text, 'openapi'))).toContain('info-contact');
  });
});

describe('lintSpecText — the built-in AsyncAPI set', () => {
  it('speaks of an AsyncAPI document in its own rules', async () => {
    const findings = await lintSpecText(ASYNCAPI_WITH_FINDINGS, 'asyncapi');
    expect(rules(findings)).toEqual(expect.arrayContaining(['asyncapi-info-contact']));
    expect(findings.every((finding) => finding.rule.startsWith('asyncapi'))).toBe(true);
  });
});
