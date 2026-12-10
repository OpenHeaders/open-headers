/**
 * The kinds whose editor takes a handed version, held against the
 * editors themselves: every kind the table says holds a draft is named
 * by a reader at a call site of the reprime hook, and no other kind is.
 *
 * The call sites are read as source, as the editor-shell lint reads
 * them: an editor that stops naming its kind, or a new kind nobody
 * reads, goes red here.
 */

import { readdirSync, readFileSync, statSync } from 'node:fs';
import * as path from 'node:path';
import { isNotAcceptedVersionKind, type NotAcceptedVersionKind } from '@openheaders/core/protocol';
import * as sync from '@openheaders/core/sync';
import { editorHoldsDraftOf } from '@openheaders/ui/shared/editor-shell/handed-draft-kinds';
import { describe, expect, it } from 'vitest';

const EDITORS_DIR = path.resolve(__dirname, '../../../../../packages/ui/src/workbench/components');

const READER_CALL = /handedItemOf\(([^)]*)\)/g;

function listSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) out.push(...listSourceFiles(full));
    else if (name.endsWith('.ts') || name.endsWith('.tsx')) out.push(full);
  }
  return out;
}

/** The kind each `…_ENTITY_TYPE` constant of the sync module names, for the kinds with a version. */
function versionKindsByConstant(): Map<string, NotAcceptedVersionKind> {
  const kinds = new Map<string, NotAcceptedVersionKind>();
  for (const [name, value] of Object.entries(sync)) {
    if (!name.endsWith('_ENTITY_TYPE') || typeof value !== 'string') continue;
    if (isNotAcceptedVersionKind(value)) kinds.set(name, value);
  }
  return kinds;
}

interface ReaderSite {
  file: string;
  source: string;
  constants: string[];
}

function readerSites(): ReaderSite[] {
  const sites: ReaderSite[] = [];
  for (const file of listSourceFiles(EDITORS_DIR)) {
    const source = readFileSync(file, 'utf8');
    const constants = [...source.matchAll(READER_CALL)].flatMap((match) =>
      match[1]
        .split(',')
        .map((name) => name.trim())
        .filter((name) => name !== ''),
    );
    if (constants.length > 0) sites.push({ file: path.relative(EDITORS_DIR, file), source, constants });
  }
  return sites;
}

describe('the kinds whose editor takes a handed version', () => {
  const byConstant = versionKindsByConstant();
  const kinds = [...byConstant.values()];
  const sites = readerSites();

  it('are the kinds with a version but a rule folder and a template folder', () => {
    const withoutDraft = kinds.filter((kind) => !editorHoldsDraftOf(kind)).sort();
    expect(withoutDraft).toEqual([sync.FOLDER_ENTITY_TYPE, sync.TEMPLATE_FOLDER_ENTITY_TYPE].sort());
  });

  it('are each named by a reader at a call site, and no other kind is', () => {
    const named = sites.flatMap((site) => site.constants);
    const unknown = named.filter((name) => !byConstant.has(name));
    expect(unknown).toEqual([]);

    const namedKinds = new Set(named.map((name) => byConstant.get(name)));
    const holding = kinds.filter((kind) => editorHoldsDraftOf(kind)).sort();
    expect([...namedKinds].sort()).toEqual(holding);
  });

  it('are named once each: one editor shows a kind', () => {
    const named = sites.flatMap((site) => site.constants);
    expect(named.length).toBe(new Set(named).size);
  });

  for (const site of sites) {
    it(`${site.file} hands its reader to the reprime hook`, () => {
      expect(site.source).toMatch(/\buseReprime\b/);
      expect(site.source).toMatch(/^\s*handed[:,]/m);
    });
  }
});
