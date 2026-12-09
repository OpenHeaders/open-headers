/**
 * The pipeline files the Lint panel's "CI" view offers, one a provider:
 * a whole small file that has the repository checked out, installs the
 * command and runs the Command view's own line (`spec-lint-command`) on
 * the spec's file, and the name the provider reads it under. The job
 * ends as the command's exit code says.
 *
 * A step is one shell on every provider and the next step is another,
 * so each file runs its shell lines in one step: the usage count
 * switched off (a pipeline's run is not a person), the feed's install
 * script, its folder put on the path, the line. The first file hands
 * the install to the product's own setup action instead.
 *
 * No file asks for a login or a key. A provider's name and its file's
 * name ride raw in every language; this module is the one place that
 * holds them.
 */

import { OH_INSTALL_COMMAND_POSIX, OH_INSTALL_DIR_POSIX } from '../../shared/oh-install-command';

/** What a job's shell runs before the line: the usage count off, the install, its folder on the path. */
const SHELL_SETUP: readonly string[] = [
  'export OH_TELEMETRY=0',
  OH_INSTALL_COMMAND_POSIX,
  `export PATH="${OH_INSTALL_DIR_POSIX}:$PATH"`,
];

const indented = (lines: readonly string[], by: number): string =>
  lines.map((line) => `${' '.repeat(by)}${line}`).join('\n');

/** Each line as an item of a YAML list. */
const listed = (lines: readonly string[], by: number): string =>
  indented(
    lines.map((line) => `- ${line}`),
    by,
  );

export const SPEC_LINT_CI_PROVIDER_IDS = [
  'github-actions',
  'jenkins',
  'bitbucket-pipelines',
  'circleci',
  'gitlab',
  'gitlab-self-managed',
  'azure-pipelines',
  'travis-ci',
] as const;

export type SpecLintCiProviderId = (typeof SPEC_LINT_CI_PROVIDER_IDS)[number];

interface SpecLintCiFile {
  /** The provider, as it writes its own name. */
  name: string;
  /** Where the provider reads the file, from the repository's root. */
  fileName: string;
  /** The file's whole text around the line that checks the spec. */
  text: (lintLine: string) => string;
}

/** One file under both of its provider's names: where the provider runs changes nothing in it. */
const GITLAB_FILE_NAME = '.gitlab-ci.yml';

const gitlabFile = (lintLine: string): string => `spec-lint:
  script:
${listed([...SHELL_SETUP, lintLine], 4)}`;

const FILES: Record<SpecLintCiProviderId, SpecLintCiFile> = {
  'github-actions': {
    name: 'GitHub Actions',
    fileName: '.github/workflows/spec-lint.yml',
    text: (lintLine) => `on: pull_request
jobs:
  spec-lint:
    runs-on: ubuntu-latest
    env:
      OH_TELEMETRY: '0'
    steps:
      - uses: actions/checkout@v6
      - uses: OpenHeaders/setup-oh@v1
      - run: ${lintLine}`,
  },
  jenkins: {
    name: 'Jenkins',
    fileName: 'Jenkinsfile',
    text: (lintLine) => `pipeline {
  agent any
  stages {
    stage('spec-lint') {
      steps {
        sh '''
${indented([...SHELL_SETUP, lintLine], 10)}
        '''
      }
    }
  }
}`,
  },
  'bitbucket-pipelines': {
    name: 'Bitbucket Pipelines',
    fileName: 'bitbucket-pipelines.yml',
    text: (lintLine) => `image: atlassian/default-image:5
pipelines:
  pull-requests:
    '**':
      - step:
          script:
${listed([...SHELL_SETUP, lintLine], 12)}`,
  },
  circleci: {
    name: 'CircleCI',
    fileName: '.circleci/config.yml',
    text: (lintLine) => `version: 2.1
jobs:
  spec-lint:
    docker:
      - image: cimg/base:current
    steps:
      - checkout
      - run: |
${indented([...SHELL_SETUP, lintLine], 10)}
workflows:
  spec-lint:
    jobs:
      - spec-lint`,
  },
  gitlab: { name: 'GitLab', fileName: GITLAB_FILE_NAME, text: gitlabFile },
  'gitlab-self-managed': { name: 'GitLab self-managed', fileName: GITLAB_FILE_NAME, text: gitlabFile },
  'azure-pipelines': {
    name: 'Azure Pipelines',
    fileName: 'azure-pipelines.yml',
    text: (lintLine) => `pool:
  vmImage: ubuntu-latest
steps:
  - script: |
${indented([...SHELL_SETUP, lintLine], 6)}`,
  },
  'travis-ci': {
    name: 'Travis CI',
    fileName: '.travis.yml',
    text: (lintLine) => `language: minimal
install:
${listed(SHELL_SETUP, 2)}
script:
${listed([lintLine], 2)}`,
  },
};

export interface SpecLintCiProvider {
  id: SpecLintCiProviderId;
  name: string;
}

/** The providers in the order the tab offers them. */
export const SPEC_LINT_CI_PROVIDERS: readonly SpecLintCiProvider[] = SPEC_LINT_CI_PROVIDER_IDS.map((id) => ({
  id,
  name: FILES[id].name,
}));

/**
 * @param lintLine the line that checks the spec's file, as `specLintCommandLine` builds it
 */
export function specLintCiSnippet(provider: SpecLintCiProviderId, lintLine: string): string {
  return FILES[provider].text(lintLine);
}

/** The name a provider reads its file under, from the repository's root. */
export function specLintCiFileName(provider: SpecLintCiProviderId): string {
  return FILES[provider].fileName;
}
