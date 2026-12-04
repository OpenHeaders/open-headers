/**
 * A rules file read from a disk, on a real folder: the text; nothing
 * there; a file larger than the read takes, a folder and a file nobody
 * may read said as why they were not read; and a link at the found
 * file's own name told apart and never read through, by the open that
 * follows none and by the way of a platform that has no such open — a
 * named file is read through its link, as typed.
 */

import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  RULES_FILE_IS_NO_FILE,
  readFoundRulesFile,
  readNamedRulesFile,
  readRulesFileAtItsOwnName,
  rulesFileTooLargeSentence,
} from '../../../src/spec-lint/rules-file-text';

const HOUSE_RULES = 'extends: spectral:oas\nrules:\n  info-contact: off\n';

const posixOnly = it.skipIf(process.platform === 'win32');

let folder = '';

const at = (name: string): string => path.join(folder, name);

beforeEach(async () => {
  folder = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-rules-file-text-'));
});

afterEach(async () => {
  await fs.rm(folder, { recursive: true, force: true });
});

describe('readNamedRulesFile', () => {
  it('reads the text as it is written, a byte-order mark and its line ends kept', async () => {
    const written = `﻿${HOUSE_RULES.replaceAll('\n', '\r\n')}`;
    await fs.writeFile(at('house.yaml'), written);
    expect(await readNamedRulesFile(at('house.yaml'))).toEqual({ kind: 'text', text: written });
  });

  it("answers absent with the system's sentence for a file that is not there, and for a path through a file", async () => {
    await fs.writeFile(at('house.yaml'), HOUSE_RULES);
    expect(await readNamedRulesFile(at('gone.yaml'))).toEqual({
      kind: 'absent',
      why: expect.stringContaining('ENOENT'),
    });
    expect(await readNamedRulesFile(at('house.yaml/inside.yaml'))).toMatchObject({ kind: 'absent' });
  });

  it('reads a file of the size it takes and not one a byte over it', async () => {
    await fs.writeFile(at('at-the-limit.yaml'), '#'.repeat(64));
    await fs.writeFile(at('over-the-limit.yaml'), '#'.repeat(65));
    expect(await readNamedRulesFile(at('at-the-limit.yaml'), 64)).toEqual({ kind: 'text', text: '#'.repeat(64) });
    expect(await readNamedRulesFile(at('over-the-limit.yaml'), 64)).toEqual({
      kind: 'unread',
      why: rulesFileTooLargeSentence(64),
    });
  });

  it('says the most it takes in megabytes', () => {
    expect(rulesFileTooLargeSentence(16 * 1024 * 1024)).toBe('larger than 16 MB');
  });

  it('answers unread for a folder standing where the file is named', async () => {
    await fs.mkdir(at('house.yaml'));
    expect(await readNamedRulesFile(at('house.yaml'))).toMatchObject({ kind: 'unread' });
  });

  posixOnly('says a folder that opens is no file', async () => {
    await fs.mkdir(at('house.yaml'));
    expect(await readNamedRulesFile(at('house.yaml'))).toEqual({ kind: 'unread', why: RULES_FILE_IS_NO_FILE });
  });

  posixOnly("answers unread with the system's code for a file whose mode lets nobody read it", async () => {
    await fs.writeFile(at('house.yaml'), HOUSE_RULES);
    await fs.chmod(at('house.yaml'), 0o000);
    expect(await readNamedRulesFile(at('house.yaml'))).toEqual({
      kind: 'unread',
      why: expect.stringContaining('EACCES'),
      code: 'EACCES',
    });
  });

  posixOnly('reads through a link, as the person typed it', async () => {
    await fs.writeFile(at('target.yaml'), HOUSE_RULES);
    await fs.symlink(at('target.yaml'), at('house.yaml'));
    expect(await readNamedRulesFile(at('house.yaml'))).toEqual({ kind: 'text', text: HOUSE_RULES });
  });
});

describe('readFoundRulesFile', () => {
  it('reads a file at its own name, by the open that follows no link and by the way of a platform with none', async () => {
    await fs.writeFile(at('.spectral.yaml'), HOUSE_RULES);
    expect(await readFoundRulesFile(at('.spectral.yaml'))).toEqual({ kind: 'text', text: HOUSE_RULES });
    expect(await readRulesFileAtItsOwnName(at('.spectral.yaml'), undefined, 1024)).toEqual({
      kind: 'text',
      text: HOUSE_RULES,
    });
  });

  it('answers absent where the workspace has no rules file, either way', async () => {
    expect(await readFoundRulesFile(at('.spectral.yaml'))).toMatchObject({ kind: 'absent' });
    expect(await readRulesFileAtItsOwnName(at('.spectral.yaml'), undefined, 1024)).toMatchObject({ kind: 'absent' });
  });

  posixOnly('tells a link at the name apart and never reads through it, whatever it points at', async () => {
    await fs.writeFile(at('credentials'), 'token: tok_john_doe_0000\n');
    await fs.symlink(at('credentials'), at('.spectral.yaml'));
    await fs.mkdir(at('inner'));
    await fs.symlink(at('nowhere.yaml'), path.join(at('inner'), '.spectral.yaml'));

    for (const file of [at('.spectral.yaml'), path.join(at('inner'), '.spectral.yaml')]) {
      expect(await readFoundRulesFile(file)).toEqual({ kind: 'link' });
      // Windows has no such open: the name is asked first.
      expect(await readRulesFileAtItsOwnName(file, undefined, 1024)).toEqual({ kind: 'link' });
    }
  });

  it('holds a found file to the size the read takes and to being a file, either way', async () => {
    await fs.writeFile(at('.spectral.yaml'), '#'.repeat(65));
    const tooLarge = { kind: 'unread', why: rulesFileTooLargeSentence(64) };
    expect(await readFoundRulesFile(at('.spectral.yaml'), 64)).toEqual(tooLarge);
    expect(await readRulesFileAtItsOwnName(at('.spectral.yaml'), undefined, 64)).toEqual(tooLarge);

    await fs.mkdir(at('folder'));
    await fs.mkdir(path.join(at('folder'), '.spectral.yaml'));
    expect(await readFoundRulesFile(path.join(at('folder'), '.spectral.yaml'))).toMatchObject({ kind: 'unread' });
  });
});
