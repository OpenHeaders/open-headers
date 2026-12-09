/**
 * The reader that reads nothing — a reference in a spec's text never
 * makes the host that checks it call out or read its own disk: a web
 * address, a `file:` address, an absolute path and a path beside the
 * text are all left alone, while a reference inside the document
 * resolves as ever. The engine's own reader, handed the same text, does
 * call the address — which is what makes the silence a check.
 */

import fs from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { Document, Spectral } from '@stoplight/spectral-core';
import { Yaml } from '@stoplight/spectral-parsers';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { lintSpecText } from '../../src/engine/lint';
import { builtInRuleset } from '../../src/engine/rulesets';

let server: Server;
let webAddress: string;
let asked: string[];
let folder: string;
let secretFile: string;

beforeAll(async () => {
  asked = [];
  server = createServer((request, response) => {
    asked.push(request.url ?? '');
    response.writeHead(200, { 'Content-Type': 'application/yaml' });
    response.end('Note:\n  type: object\n');
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  webAddress = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  folder = fs.mkdtempSync(path.join(os.tmpdir(), 'oh-spec-rules-'));
  secretFile = path.join(folder, 'secret.yaml');
  fs.writeFileSync(secretFile, 'Note:\n  type: object\n');
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
  fs.rmSync(folder, { recursive: true, force: true });
});

afterEach(() => {
  vi.restoreAllMocks();
});

function textWith(reference: string): string {
  return `openapi: 3.1.0
info:
  title: Notes API
  version: 1.0.0
paths:
  /notes:
    get:
      responses:
        '200':
          description: The notes
          content:
            application/json:
              schema:
                $ref: '${reference}'
`;
}

/** Every file a read was asked for, by the three ways a module reads one. */
function watchFileReads(): () => string[] {
  const spies = [vi.spyOn(fs, 'readFile'), vi.spyOn(fs, 'readFileSync'), vi.spyOn(fs.promises, 'readFile')] as const;
  return () => spies.flatMap((spy) => spy.mock.calls.map((call) => String(call[0])));
}

describe('the reader that reads nothing', () => {
  it('leaves a web address in a reference alone', async () => {
    asked.length = 0;
    await lintSpecText(textWith(`${webAddress}/schemas.yaml#/Note`), 'openapi', null);
    expect(asked).toEqual([]);
  });

  it("the engine's own reader calls that address — the silence above is the closed reader's", async () => {
    asked.length = 0;
    const engine = new Spectral();
    engine.setRuleset(builtInRuleset('openapi'));
    await engine.run(new Document(textWith(`${webAddress}/schemas.yaml#/Note`), Yaml));
    expect(asked).toEqual(['/schemas.yaml']);
  });

  it.each([
    ['a file address', () => `file://${secretFile}#/Note`],
    ['an absolute path', () => `${secretFile}#/Note`],
    ['a path beside the text', () => './secret.yaml#/Note'],
    ['a path above the text', () => '../../../../etc/hosts#/Note'],
  ])('opens no file for %s in a reference', async (_name, reference) => {
    const fileReads = watchFileReads();
    await lintSpecText(textWith(reference()), 'openapi', null);
    expect(fileReads().filter((file) => file.includes('secret.yaml') || file.includes('etc/hosts'))).toEqual([]);
  });

  it('still resolves a reference inside the document', async () => {
    const text = `openapi: 3.1.0
info:
  title: Notes API
  version: 1.0.0
paths:
  /notes:
    get:
      responses:
        '200':
          description: The notes
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Note'
              example:
                id: 7
components:
  schemas:
    Note:
      type: object
      properties:
        id:
          type: string
`;
    const { findings } = await lintSpecText(text, 'openapi', null);
    expect(findings.find((finding) => finding.rule === 'oas3-valid-media-example')).toMatchObject({ grade: 'error' });
  });
});
