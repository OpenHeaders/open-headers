/**
 * The line that checks a spec's file outside the app. A spec's path and
 * its file's name are free text and the line is pasted into a shell, so:
 *   - the line names the file for every path the app makes, and for a
 *     file renamed with plain characters;
 *   - a path with any other character is held back, and so is one a
 *     command reads as an option, one that starts at the disk's root and
 *     one with a `..` part;
 *   - a held line carries the command's own word for a file and nothing
 *     of the path;
 *   - what follows `oh` on the line is told apart, for a host that types
 *     the line itself under its own name for the executable.
 */

import { toFolderName } from '@openheaders/core/utils';
import {
  SPEC_LINT_FILE_PLACEHOLDER,
  specLintCommandLine,
} from '@openheaders/ui/workbench/components/specs/lint/spec-lint-command';
import { describe, expect, it } from 'vitest';

const UID = 'x7k2abcd';
const HELD = { line: 'oh spec lint <file>', args: 'spec lint <file>', namesFile: false };

describe('specLintCommandLine — a path the line names', () => {
  it('names the file a new spec is saved in, whatever script its name is written in', () => {
    const names = [
      'Notes API',
      'Café Müller — v2',
      'Платежи',
      '支付服务',
      'واجهة الدفع',
      '🚀',
      '   ',
      '$(touch PWNED)',
      '--json',
    ];
    for (const name of names) {
      const specPath = `specs/${toFolderName(name, UID)}`;
      expect(specLintCommandLine(specPath, 'index.yaml')).toEqual({
        line: `oh spec lint ${specPath}/index.yaml`,
        args: `spec lint ${specPath}/index.yaml`,
        namesFile: true,
      });
    }
    expect(specLintCommandLine(`specs/${toFolderName('Notes API', UID)}`, 'index.yaml').line).toBe(
      'oh spec lint specs/notes-api-x7k2abcd/index.yaml',
    );
  });

  it('names a root file renamed with plain characters, a folder of its own and a leading dot or dash among them', () => {
    const fileNames = [
      'index.json',
      'openapi.v3.yml',
      'My_API.JSON',
      'api/v1/service.proto',
      '.hidden.yaml',
      '-o.yaml',
    ];
    for (const fileName of fileNames) {
      expect(specLintCommandLine('specs/notes-api-x7k2abcd', fileName)).toEqual({
        line: `oh spec lint specs/notes-api-x7k2abcd/${fileName}`,
        args: `spec lint specs/notes-api-x7k2abcd/${fileName}`,
        namesFile: true,
      });
    }
  });

  it('names a path whose part only holds two dots', () => {
    expect(specLintCommandLine('specs/notes..v2', 'a..b.yaml').namesFile).toBe(true);
  });
});

describe('specLintCommandLine — a path held back', () => {
  const OTHER_CHARACTERS = [...' \t\n$`\'"\\;&|<>()*?[]{}~#!=%^,:@+éя文'];

  it('holds back a file name with any character but a letter, a digit, a dot, an underscore, a dash or a slash', () => {
    for (const character of OTHER_CHARACTERS) {
      expect(specLintCommandLine('specs/notes-api-x7k2abcd', `a${character}b.yaml`)).toEqual(HELD);
    }
  });

  it('holds back a spec’s folder with any such character', () => {
    for (const character of OTHER_CHARACTERS) {
      expect(specLintCommandLine(`specs/a${character}b`, 'index.yaml')).toEqual(HELD);
    }
  });

  it('holds back a path a command reads as an option', () => {
    for (const specPath of ['-x', '--json', '--output', '-']) {
      expect(specLintCommandLine(specPath, 'index.yaml')).toEqual(HELD);
    }
  });

  it('holds back a path that starts at the disk’s root', () => {
    expect(specLintCommandLine('/etc', 'index.yaml')).toEqual(HELD);
    expect(specLintCommandLine('', 'index.yaml')).toEqual(HELD);
  });

  it('holds back a path with a part that leads out of its folder', () => {
    for (const specPath of ['..', '../specs', 'specs/..', 'specs/../../etc']) {
      expect(specLintCommandLine(specPath, 'index.yaml')).toEqual(HELD);
    }
  });

  it('puts the command’s own word for a file in a held line, and nothing of the path', () => {
    const held = specLintCommandLine('specs/notes', '$(touch PWNED).yaml');
    expect(held.line).toBe(`oh spec lint ${SPEC_LINT_FILE_PLACEHOLDER}`);
    expect(held.line).not.toContain('PWNED');
    expect(held.line).not.toContain('specs');
  });
});
