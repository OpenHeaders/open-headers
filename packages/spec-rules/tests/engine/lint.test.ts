/**
 * The rules engine over one text — the built-in sets run with nothing
 * set up: a finding names its rule, its grade and its place; a rule
 * that checks an example against the document's own schema speaks; a
 * text that does not read gives no finding (the app's readers say that
 * fault); a clean text gives none; a text whose aliases unfold past the
 * bound never reaches the engine and fails with that sentence. With a
 * workspace's rules file the text is checked against that file's rules;
 * a file that is refused is said, and the built-in rules check the text
 * in its place.
 */

import { describe, expect, it } from 'vitest';
import { lintSpecText } from '../../src/engine/lint';
import { SPEC_UNFOLDS_TOO_FAR_MESSAGE } from '../../src/engine/spec-text-size';
import type { RuledFormat, RuleFinding } from '../../src/finding';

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

/** The contact named once and standing in two places. */
const OPENAPI_WITH_AN_ALIAS = `openapi: 3.1.0
info:
  title: Notes API
  version: 1.0.0
  contact: &owner
    name: John Doe
    url: https://openheaders.io
x-owner: *owner
paths: {}
`;

/** Twelve parts, each naming the part above six times: over two billion values in under 800 characters. */
const OPENAPI_OF_BILLIONS = `openapi: 3.1.0
info:
  title: Notes API
  version: 1.0.0
paths: {}
x-notes:
${Array.from({ length: 12 }, (_, level) => {
  const inner = level === 0 ? Array(6).fill('x') : Array(6).fill(`*l${level - 1}`);
  return `  l${level}: &l${level} [${inner.join(', ')}]`;
}).join('\n')}
`;

/** The built-in set switched on with one rule off, and a house rule of the workspace's own. */
const HOUSE_RULES = `extends: spectral:oas
rules:
  info-contact: off
  house-owner:
    description: A spec names its owner
    given: $.info
    severity: error
    then:
      field: x-owner
      function: truthy
`;

function rules(findings: readonly RuleFinding[]): string[] {
  return [...new Set(findings.map((finding) => finding.rule))].sort();
}

/** The findings of a text in a workspace with no rules file. */
async function builtInFindings(text: string, format: RuledFormat): Promise<RuleFinding[]> {
  return (await lintSpecText(text, format, null)).findings;
}

describe('lintSpecText — the built-in OpenAPI set', () => {
  it('names the rule, the grade and the place of a finding', async () => {
    const findings = await builtInFindings(OPENAPI_WITH_FINDINGS, 'openapi');
    expect(rules(findings)).toEqual(
      expect.arrayContaining(['info-contact', 'operation-description', 'operation-operationId', 'operation-tags']),
    );
    const noOperationId = findings.find((finding) => finding.rule === 'operation-operationId');
    expect(noOperationId).toMatchObject({ grade: 'warning', span: { start: { line: 8 } } });
    expect(noOperationId?.message).toBe('Operation must have "operationId".');
  });

  it("checks an example against the document's own schema", async () => {
    const findings = await builtInFindings(OPENAPI_WITH_FINDINGS, 'openapi');
    const badExample = findings.find((finding) => finding.rule === 'oas3-valid-media-example');
    expect(badExample).toMatchObject({ grade: 'error', span: { start: { line: 23 } } });
  });

  it('finds nothing in a text that keeps every rule', async () => {
    expect(await lintSpecText(OPENAPI_CLEAN, 'openapi', null)).toEqual({ findings: [], rulesFile: { kind: 'none' } });
  });

  it('gives no finding for a text that does not read', async () => {
    expect(await builtInFindings('openapi: 3.1.0\ninfo: [unclosed\n', 'openapi')).toEqual([]);
  });

  it('checks a 2.0 text by the rules of its own version', async () => {
    const text = `swagger: '2.0'
info:
  title: Notes API
  version: 1.0.0
paths:
  /notes:
    get:
      summary: List notes
      produces:
        - application/json
      responses:
        '200':
          description: The notes
          schema:
            type: object
            required:
              - id
            properties:
              id:
                type: string
          examples:
            application/json:
              id: 7
`;
    const findings = await builtInFindings(text, 'openapi');
    const found = rules(findings);
    expect(found).toEqual(expect.arrayContaining(['oas2-api-host', 'oas2-api-schemes', 'oas2-valid-media-example']));
    expect(found.filter((rule) => rule.startsWith('oas3'))).toEqual([]);
    expect(findings.find((finding) => finding.rule === 'oas2-valid-media-example')).toMatchObject({
      grade: 'error',
      span: { start: { line: 22 } },
    });
  });

  it('reads a text written in JSON with the same rules', async () => {
    const text = JSON.stringify(
      { openapi: '3.1.0', info: { title: 'Notes API', version: '1.0.0' }, paths: {} },
      null,
      2,
    );
    expect(rules(await builtInFindings(text, 'openapi'))).toContain('info-contact');
  });
});

describe('lintSpecText — a text of aliases', () => {
  it('checks a text whose aliases stay under the bound, each alias as what it stands for', async () => {
    const found = rules(await builtInFindings(OPENAPI_WITH_AN_ALIAS, 'openapi'));
    expect(found).toContain('info-description');
    expect(found).not.toContain('info-contact');
  });

  it('fails a text whose aliases unfold past the bound, at once', async () => {
    expect(OPENAPI_OF_BILLIONS.length).toBeLessThan(800);
    const started = performance.now();
    await expect(lintSpecText(OPENAPI_OF_BILLIONS, 'openapi', null)).rejects.toThrow(SPEC_UNFOLDS_TOO_FAR_MESSAGE);
    expect(performance.now() - started).toBeLessThan(1000);
  });
});

describe('lintSpecText — the built-in AsyncAPI set', () => {
  it('speaks of an AsyncAPI document in its own rules', async () => {
    const findings = await builtInFindings(ASYNCAPI_WITH_FINDINGS, 'asyncapi');
    expect(rules(findings)).toEqual(expect.arrayContaining(['asyncapi-info-contact']));
    expect(findings.every((finding) => finding.rule.startsWith('asyncapi'))).toBe(true);
  });
});

describe("lintSpecText — a workspace's rules file", () => {
  it("checks a text against the file's rules: a rule switched off is silent, a house rule speaks", async () => {
    const { findings, rulesFile } = await lintSpecText(OPENAPI_WITH_FINDINGS, 'openapi', HOUSE_RULES);
    expect(rulesFile).toEqual({ kind: 'read' });
    expect(rules(findings)).toEqual(expect.arrayContaining(['house-owner', 'operation-operationId']));
    expect(rules(findings)).not.toContain('info-contact');
    expect(findings.find((finding) => finding.rule === 'house-owner')).toMatchObject({
      grade: 'error',
      message: 'A spec names its owner',
      span: { start: { line: 1 } },
    });
  });

  it('runs the rules of a file that extends no set and no other', async () => {
    const own = HOUSE_RULES.replace('extends: spectral:oas\n', '').replace('  info-contact: off\n', '');
    const { findings, rulesFile } = await lintSpecText(OPENAPI_WITH_FINDINGS, 'openapi', own);
    expect(rulesFile).toEqual({ kind: 'read' });
    expect(rules(findings)).toEqual(['house-owner']);
  });

  it('checks a text of either format against the one rules file', async () => {
    const { findings } = await lintSpecText(ASYNCAPI_WITH_FINDINGS, 'asyncapi', HOUSE_RULES);
    expect(rules(findings)).toEqual(['house-owner']);
  });

  it('says a refused file and checks the text against the built-in rules in its place', async () => {
    const refused = HOUSE_RULES.replace('function: truthy', 'function: checkOwner');
    const { findings, rulesFile } = await lintSpecText(OPENAPI_WITH_FINDINGS, 'openapi', refused);
    expect(rulesFile).toEqual({
      kind: 'refused',
      refusals: [{ reason: 'unknown-function', about: 'checkOwner', line: 9 }],
    });
    expect(findings).toEqual(await builtInFindings(OPENAPI_WITH_FINDINGS, 'openapi'));
  });

  it('goes back to the built-in rules once the workspace has no rules file', async () => {
    await lintSpecText(OPENAPI_WITH_FINDINGS, 'openapi', HOUSE_RULES);
    const { findings, rulesFile } = await lintSpecText(OPENAPI_WITH_FINDINGS, 'openapi', null);
    expect(rulesFile).toEqual({ kind: 'none' });
    expect(rules(findings)).toContain('info-contact');
    expect(rules(findings)).not.toContain('house-owner');
  });
});
