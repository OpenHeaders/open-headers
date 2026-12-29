/**
 * The rules file a check is made with: the one a person names, read as
 * typed and the workspace's never looked for; else the workspace's,
 * named from the folder `oh` is run in; else none. A named file that
 * cannot be read, and a found one that stands and cannot be or is a
 * link, are usage errors with the file's name in their sentence.
 */

import * as path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { exitCodeFor, UsageError } from '../../../src/exit-codes';
import { type RulesFileDeps, rulesFileOfCheck } from '../../../src/spec-lint/rules-file';
import type { FoundRulesFileRead, NamedRulesFileRead } from '../../../src/spec-lint/rules-file-text';

const HOUSE_RULES = 'extends: spectral:oas\n';

/** A run from `/work/notes/specs`, in a workspace whose rules file reads as `found`. */
function inAWorkspace(found: FoundRulesFileRead) {
  return {
    place: vi.fn<(file: string) => Promise<string | null>>(async () => '/work/notes/.spectral.yaml'),
    readFound: vi.fn<(file: string) => Promise<FoundRulesFileRead>>(async () => found),
    readNamed: vi.fn<(file: string) => Promise<NamedRulesFileRead>>(async () => ({ kind: 'text', text: HOUSE_RULES })),
    cwd: '/work/notes/specs',
    paths: path.posix,
  } satisfies RulesFileDeps;
}

async function failureOf(run: Promise<unknown>): Promise<unknown> {
  return run.then(
    () => null,
    (failure: unknown) => failure,
  );
}

describe('rulesFileOfCheck', () => {
  it("takes the named file as typed, and never looks for the workspace's", async () => {
    const deps = inAWorkspace({ kind: 'text', text: 'rules: {}\n' });
    expect(await rulesFileOfCheck('api.yaml', '../house/rules.yaml', deps)).toEqual({
      path: '../house/rules.yaml',
      text: HOUSE_RULES,
    });
    expect(deps.readNamed).toHaveBeenCalledExactlyOnceWith('../house/rules.yaml');
    expect(deps.place).not.toHaveBeenCalled();
    expect(deps.readFound).not.toHaveBeenCalled();
  });

  it("takes the workspace's rules file where none is named, named from the folder oh is run in", async () => {
    const deps = inAWorkspace({ kind: 'text', text: HOUSE_RULES });
    expect(await rulesFileOfCheck('api.yaml', undefined, deps)).toEqual({
      path: '../.spectral.yaml',
      text: HOUSE_RULES,
    });
    expect(deps.place).toHaveBeenCalledExactlyOnceWith('api.yaml');
    expect(deps.readFound).toHaveBeenCalledExactlyOnceWith('/work/notes/.spectral.yaml');

    expect(await rulesFileOfCheck('api.yaml', undefined, { ...deps, cwd: '/work/notes' })).toMatchObject({
      path: '.spectral.yaml',
    });
    expect(await rulesFileOfCheck('api.yaml', undefined, { ...deps, cwd: '/elsewhere' })).toMatchObject({
      path: '../work/notes/.spectral.yaml',
    });
  });

  it('names a found file on another drive whole', async () => {
    const deps: RulesFileDeps = {
      place: async () => 'D:\\notes\\.spectral.yaml',
      readFound: async () => ({ kind: 'text', text: HOUSE_RULES }),
      cwd: 'C:\\run',
      paths: path.win32,
    };
    expect(await rulesFileOfCheck('D:\\notes\\api.yaml', undefined, deps)).toMatchObject({
      path: 'D:\\notes\\.spectral.yaml',
    });
  });

  it('has none for a file in no workspace, and for a workspace with no rules file', async () => {
    const outside = { ...inAWorkspace({ kind: 'text', text: HOUSE_RULES }), place: async () => null };
    expect(await rulesFileOfCheck('api.yaml', undefined, outside)).toBeNull();
    expect(outside.readFound).not.toHaveBeenCalled();

    const noRulesFile = inAWorkspace({ kind: 'absent', why: 'ENOENT: no such file or directory' });
    expect(await rulesFileOfCheck('api.yaml', undefined, noRulesFile)).toBeNull();
  });

  it('takes a named file that is not there or cannot be read as a usage error', async () => {
    const reads: Exclude<NamedRulesFileRead, { kind: 'text' }>[] = [
      { kind: 'absent', why: "ENOENT: no such file or directory, open 'house.yaml'" },
      { kind: 'unread', why: 'larger than 16 MB' },
    ];
    for (const read of reads) {
      const deps = { ...inAWorkspace({ kind: 'text', text: HOUSE_RULES }), readNamed: async () => read };
      const failure = await failureOf(rulesFileOfCheck('api.yaml', 'house.yaml', deps));
      expect(failure).toBeInstanceOf(UsageError);
      expect(failure).toMatchObject({ message: `cannot read the spec rules house.yaml: ${read.why}` });
      expect(exitCodeFor(failure)).toBe(2);
    }
  });

  it('takes a found file that stands and cannot be read as a usage error, never as no rules file', async () => {
    const deps = inAWorkspace({ kind: 'unread', why: 'EACCES: permission denied', code: 'EACCES' });
    const failure = await failureOf(rulesFileOfCheck('api.yaml', undefined, deps));
    expect(failure).toBeInstanceOf(UsageError);
    expect(failure).toMatchObject({
      message: 'cannot read the spec rules ../.spectral.yaml: EACCES: permission denied',
    });
  });

  it('does not read a found file that is a link, and says the way to name it', async () => {
    const failure = await failureOf(rulesFileOfCheck('api.yaml', undefined, inAWorkspace({ kind: 'link' })));
    expect(failure).toBeInstanceOf(UsageError);
    expect(failure).toMatchObject({
      message: 'the spec rules ../.spectral.yaml are a link and are not read: name them with --ruleset',
    });
    expect(exitCodeFor(failure)).toBe(2);
  });
});
