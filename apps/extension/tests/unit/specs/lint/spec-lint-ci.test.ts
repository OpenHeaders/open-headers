/**
 * The pipeline files the Lint panel's CI tab offers. Pins:
 *   - the providers offered, in the order told, each under a name of its
 *     own, two of them over one file;
 *   - every file has the name its provider reads it under, apart from
 *     its text, which starts at the file's own first line; it carries the
 *     line it is handed once and unchanged, and reads as its provider's
 *     format with that line where the provider runs a shell;
 *   - a job's shell switches the usage count off, installs by the feed's
 *     script, puts its folder on the path and only then runs the line;
 *     the first file hands the install to the setup action;
 *   - no file asks for a login or a key;
 *   - a held line is carried as it is, and its file still reads.
 */

import {
  OH_INSTALL_COMMAND_POSIX,
  OH_INSTALL_DIR_POSIX,
} from '@openheaders/ui/workbench/components/shared/oh-install-command';
import {
  SPEC_LINT_CI_PROVIDER_IDS,
  SPEC_LINT_CI_PROVIDERS,
  type SpecLintCiProviderId,
  specLintCiFileName,
  specLintCiSnippet,
} from '@openheaders/ui/workbench/components/specs/lint/spec-lint-ci';
import { specLintCommandLine } from '@openheaders/ui/workbench/components/specs/lint/spec-lint-command';
import { convertSpecText } from '@openheaders/ui/workbench/components/specs/spec-syntax-convert';
import { describe, expect, it } from 'vitest';

const LINE = specLintCommandLine('specs/notes-api-x7k2abcd', 'index.yaml').line;
const HELD_LINE = specLintCommandLine('specs/notes-api-x7k2abcd', '$(touch PWNED).yaml').line;
const LINES = [LINE, HELD_LINE];

const SETUP = ['export OH_TELEMETRY=0', OH_INSTALL_COMMAND_POSIX, `export PATH="${OH_INSTALL_DIR_POSIX}:$PATH"`];

const FIRST = SPEC_LINT_CI_PROVIDER_IDS[0];
const SCRIPTED = SPEC_LINT_CI_PROVIDER_IDS.filter((id) => id !== FIRST);
const NOT_YAML: SpecLintCiProviderId = 'jenkins';

/** A file's text read as YAML, as the app's own converter reads one. */
function read(text: string): unknown {
  const converted = convertSpecText(text, 'json', { tabSize: 2, insertSpaces: true });
  if (!converted.ok) throw new Error(converted.message);
  return JSON.parse(converted.text);
}

function at(value: unknown, ...keys: Array<string | number>): unknown {
  let here = value;
  for (const key of keys) {
    if (typeof here !== 'object' || here === null) return undefined;
    here = Reflect.get(here, key);
  }
  return here;
}

const lines = (value: unknown): string[] => (typeof value === 'string' ? value.trimEnd().split('\n') : []);
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

/** The lines a provider's shell is handed, as the file's own format carries them. */
const SHELL_OF: Record<SpecLintCiProviderId, (text: string) => unknown[]> = {
  'github-actions': (text) => lines(at(read(text), 'jobs', 'spec-lint', 'steps', 2, 'run')),
  jenkins: (text) => (/sh '''\n([\s\S]*?)\n\s*'''/.exec(text)?.[1] ?? '').split('\n').map((line) => line.trim()),
  'bitbucket-pipelines': (text) => list(at(read(text), 'pipelines', 'pull-requests', '**', 0, 'step', 'script')),
  circleci: (text) => lines(at(read(text), 'jobs', 'spec-lint', 'steps', 1, 'run')),
  gitlab: (text) => list(at(read(text), 'spec-lint', 'script')),
  'gitlab-self-managed': (text) => list(at(read(text), 'spec-lint', 'script')),
  'azure-pipelines': (text) => lines(at(read(text), 'steps', 0, 'script')),
  'travis-ci': (text) => [...list(at(read(text), 'install')), ...list(at(read(text), 'script'))],
};

describe('the CI tab’s providers', () => {
  it('offers the providers told, in their order, each under its own name', () => {
    expect(SPEC_LINT_CI_PROVIDERS.map((provider) => provider.name)).toEqual([
      'GitHub Actions',
      'Jenkins',
      'Bitbucket Pipelines',
      'CircleCI',
      'GitLab',
      'GitLab self-managed',
      'Azure Pipelines',
      'Travis CI',
    ]);
    expect(SPEC_LINT_CI_PROVIDERS.map((provider) => provider.id)).toEqual([...SPEC_LINT_CI_PROVIDER_IDS]);
    expect(new Set(SPEC_LINT_CI_PROVIDER_IDS).size).toBe(SPEC_LINT_CI_PROVIDER_IDS.length);
  });

  it('gives the two names of one provider the same file, and every other provider a file of its own', () => {
    expect(specLintCiSnippet('gitlab-self-managed', LINE)).toBe(specLintCiSnippet('gitlab', LINE));
    const files = new Set(SPEC_LINT_CI_PROVIDER_IDS.map((id) => specLintCiSnippet(id, LINE)));
    expect(files.size).toBe(SPEC_LINT_CI_PROVIDER_IDS.length - 1);
  });
});

describe('specLintCiSnippet — every file', () => {
  it('has the name its provider reads it under, the two names of one provider sharing one', () => {
    expect(SPEC_LINT_CI_PROVIDER_IDS.map(specLintCiFileName)).toEqual([
      '.github/workflows/spec-lint.yml',
      'Jenkinsfile',
      'bitbucket-pipelines.yml',
      '.circleci/config.yml',
      '.gitlab-ci.yml',
      '.gitlab-ci.yml',
      'azure-pipelines.yml',
      '.travis.yml',
    ]);
  });

  it('starts at the file’s own first line: its name is no part of its text', () => {
    for (const id of SPEC_LINT_CI_PROVIDER_IDS) {
      const text = specLintCiSnippet(id, LINE);
      expect(text).not.toContain(specLintCiFileName(id));
      expect(text.split('\n')[0]).toMatch(id === NOT_YAML ? /^pipeline \{$/ : /^[a-z-]+:/);
    }
  });

  it('carries the line it is handed once and unchanged, a held line too', () => {
    for (const id of SPEC_LINT_CI_PROVIDER_IDS) {
      for (const line of LINES) {
        expect(specLintCiSnippet(id, line).split(line)).toHaveLength(2);
      }
    }
    expect(HELD_LINE).toBe('oh spec lint <file>');
    expect(specLintCiSnippet(FIRST, HELD_LINE)).not.toContain('PWNED');
  });

  it('reads as its provider’s format, and hands the provider’s shell the line last', () => {
    for (const id of SPEC_LINT_CI_PROVIDER_IDS) {
      for (const line of LINES) {
        expect(SHELL_OF[id](specLintCiSnippet(id, line)).at(-1)).toBe(line);
      }
    }
  });

  it('switches the usage count off for the job', () => {
    expect(at(read(specLintCiSnippet(FIRST, LINE)), 'jobs', 'spec-lint', 'env', 'OH_TELEMETRY')).toBe('0');
    for (const id of SCRIPTED) {
      expect(SHELL_OF[id](specLintCiSnippet(id, LINE))[0]).toBe('export OH_TELEMETRY=0');
    }
  });

  it('asks for no login and no key', () => {
    for (const id of SPEC_LINT_CI_PROVIDER_IDS) {
      expect(specLintCiSnippet(id, LINE)).not.toMatch(/secret|token|login|password|credential|api[_-]?key/i);
    }
  });

  it('ends without a blank line', () => {
    for (const id of SPEC_LINT_CI_PROVIDER_IDS) {
      expect(specLintCiSnippet(id, LINE)).toMatch(/\S$/);
    }
  });
});

describe('specLintCiSnippet — where a job runs', () => {
  it('names a machine that holds what the install needs, where its provider has one named', () => {
    const file = (id: SpecLintCiProviderId) => read(specLintCiSnippet(id, LINE));
    expect(at(file('github-actions'), 'jobs', 'spec-lint', 'runs-on')).toBe('ubuntu-latest');
    expect(at(file('bitbucket-pipelines'), 'image')).toBe('atlassian/default-image:5');
    expect(at(file('circleci'), 'jobs', 'spec-lint', 'docker', 0, 'image')).toBe('cimg/base:current');
    expect(at(file('azure-pipelines'), 'pool', 'vmImage')).toBe('ubuntu-latest');
    expect(at(file('travis-ci'), 'language')).toBe('minimal');
    expect(at(file('gitlab'), 'image')).toBeUndefined();
  });

  it('runs on pull requests where the provider’s file says when', () => {
    expect(at(read(specLintCiSnippet('github-actions', LINE)), 'on')).toBe('pull_request');
    const onPullRequests = at(read(specLintCiSnippet('bitbucket-pipelines', LINE)), 'pipelines', 'pull-requests');
    expect(Object.keys(Object(onPullRequests))).toEqual(['**']);
  });
});

describe('specLintCiSnippet — how a job gets the command', () => {
  it('installs by the line the docs give, into the folder its script uses', () => {
    expect(OH_INSTALL_COMMAND_POSIX).toBe('curl -fsSL https://updates.openheaders.com/install.sh | sh');
    expect(OH_INSTALL_DIR_POSIX).toBe('$HOME/.local/bin');
  });

  it('runs one shell that installs by the feed’s script, puts its folder on the path, then runs the line', () => {
    for (const id of SCRIPTED) {
      expect(SHELL_OF[id](specLintCiSnippet(id, LINE))).toEqual([...SETUP, LINE]);
    }
  });

  it('hands the install to the setup action in the first file, whose step is the line alone', () => {
    const file = read(specLintCiSnippet(FIRST, LINE));
    expect(at(file, 'jobs', 'spec-lint', 'steps', 0, 'uses')).toBe('actions/checkout@v6');
    expect(at(file, 'jobs', 'spec-lint', 'steps', 1, 'uses')).toBe('OpenHeaders/setup-oh@v1');
    expect(SHELL_OF[FIRST](specLintCiSnippet(FIRST, LINE))).toEqual([LINE]);
    expect(specLintCiSnippet(FIRST, LINE)).not.toContain(OH_INSTALL_COMMAND_POSIX);
  });

  it('leaves the shell’s own words to the shell in the one file that is no YAML', () => {
    const file = specLintCiSnippet(NOT_YAML, LINE);
    expect(file).toContain("sh '''");
    expect(file).not.toContain('"""');
  });
});
