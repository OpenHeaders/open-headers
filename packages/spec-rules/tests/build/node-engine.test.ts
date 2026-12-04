/**
 * The rules engine as one file for Node, held to what it is for: it is
 * one file, it asks its host for the disk and for nothing else, and in
 * a Node process started where no package is installed it answers as
 * the unit's own sources do — a text of either format, a rule that
 * compiles the document's own schema among the findings, a workspace's
 * rules file read and refused, and a rules file read by itself. The
 * process says nothing beside its answer.
 */

import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildNodeEngine, NODE_ENGINE_FILE } from '../../build/node-engine.mjs';
import { lintSpecText } from '../../src/engine/lint';
import { rulesFileStanding } from '../../src/engine/rules-file-standing';
import type { RuledFormat } from '../../src/finding';

/** Its example is a number where its own schema says a string. */
const OPENAPI_TEXT = `openapi: 3.1.0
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

const ASYNCAPI_TEXT = `asyncapi: 3.0.0
info:
  title: Note Events API
  version: 1.0.0
channels:
  noteEvents:
    address: /notes/events
`;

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

const REFUSED_RULES = HOUSE_RULES.replace('function: truthy', 'function: checkOwner');

/** What the process is asked: a text to check, or a rules file to read by itself. */
type Ask = { text: string; format: RuledFormat; rules: string | null } | { rulesAlone: string };

/** Loads the file it is told of and answers the one ask on its input. */
const ASKER = `
import { readFileSync } from 'node:fs';
const { engine, ask } = JSON.parse(readFileSync(0, 'utf8'));
const { lintSpecText, rulesFileStanding } = await import(engine);
const answer = 'rulesAlone' in ask ? rulesFileStanding(ask.rulesAlone) : await lintSpecText(ask.text, ask.format, ask.rules);
process.stdout.write(JSON.stringify(answer));
`;

describe('the rules engine as one file for Node', () => {
  let folder = '';
  let asksItsHostFor: string[] = [];

  beforeAll(async () => {
    folder = mkdtempSync(join(tmpdir(), 'oh-rules-engine-'));
    asksItsHostFor = await buildNodeEngine(folder);
  }, 120_000);

  afterAll(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  /** The built file's answer, from a Node process of its own whose folder holds the file alone. */
  function askTheFile(ask: Ask): unknown {
    const ran = spawnSync(process.execPath, ['--input-type=module', '--eval', ASKER], {
      cwd: folder,
      input: JSON.stringify({ engine: pathToFileURL(join(folder, NODE_ENGINE_FILE)).href, ask }),
      encoding: 'utf8',
    });
    expect(ran.stderr).toBe('');
    expect(ran.status).toBe(0);
    return JSON.parse(ran.stdout);
  }

  it('is one file, and nothing beside it', () => {
    expect(readdirSync(folder)).toEqual([NODE_ENGINE_FILE]);
  });

  it('asks its host for the disk and for nothing else', () => {
    expect(asksItsHostFor).toEqual(['fs']);
  });

  it("answers an OpenAPI text as the sources do, a rule that compiles the document's own schema among them", async () => {
    const fromTheSources = await lintSpecText(OPENAPI_TEXT, 'openapi', null);
    expect(fromTheSources.findings.map((finding) => finding.rule)).toContain('oas3-valid-media-example');
    expect(askTheFile({ text: OPENAPI_TEXT, format: 'openapi', rules: null })).toEqual(fromTheSources);
  });

  it('answers an AsyncAPI text as the sources do', async () => {
    const fromTheSources = await lintSpecText(ASYNCAPI_TEXT, 'asyncapi', null);
    expect(fromTheSources.findings).not.toEqual([]);
    expect(askTheFile({ text: ASYNCAPI_TEXT, format: 'asyncapi', rules: null })).toEqual(fromTheSources);
  });

  it("checks a text against a workspace's rules file as the sources do", async () => {
    const fromTheSources = await lintSpecText(OPENAPI_TEXT, 'openapi', HOUSE_RULES);
    expect(fromTheSources.rulesFile).toEqual({ kind: 'read' });
    expect(askTheFile({ text: OPENAPI_TEXT, format: 'openapi', rules: HOUSE_RULES })).toEqual(fromTheSources);
  });

  it('says a refused rules file beside the built-in findings as the sources do', async () => {
    const fromTheSources = await lintSpecText(OPENAPI_TEXT, 'openapi', REFUSED_RULES);
    expect(fromTheSources.rulesFile.kind).toBe('refused');
    expect(askTheFile({ text: OPENAPI_TEXT, format: 'openapi', rules: REFUSED_RULES })).toEqual(fromTheSources);
  });

  it('reads a rules file by itself as the sources do', () => {
    expect(askTheFile({ rulesAlone: HOUSE_RULES })).toEqual(rulesFileStanding(HOUSE_RULES));
    expect(askTheFile({ rulesAlone: REFUSED_RULES })).toEqual(rulesFileStanding(REFUSED_RULES));
  });
});
