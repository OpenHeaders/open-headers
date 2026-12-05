/**
 * The pipeline files the Lint panel's "CI" tab offers, one a provider:
 * a whole small file that has the repository checked out, installs the
 * command and runs the Command tab's own line (`spec-lint-command`) on
 * the spec's file. The job ends as the command's exit code says.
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
  /** The file's whole text around the line that checks the spec. */
  text: (lintLine: string) => string;
}

/** One file under both of its provider's names: where the provider runs changes nothing in it. */
const gitlabFile = (lintLine: string): string => `# .gitlab-ci.yml
spec-lint:
  script:
${listed([...SHELL_SETUP, lintLine], 4)}`;

const FILES: Record<SpecLintCiProviderId, SpecLintCiFile> = {
  'github-actions': {
    name: 'GitHub Actions',
    text: (lintLine) => `# .github/workflows/spec-lint.yml
on: pull_request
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
    text: (lintLine) => `// Jenkinsfile
pipeline {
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
    text: (lintLine) => `# bitbucket-pipelines.yml
image: atlassian/default-image:5
pipelines:
  pull-requests:
    '**':
      - step:
          script:
${listed([...SHELL_SETUP, lintLine], 12)}`,
  },
  circleci: {
    name: 'CircleCI',
    text: (lintLine) => `# .circleci/config.yml
version: 2.1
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
  gitlab: { name: 'GitLab', text: gitlabFile },
  'gitlab-self-managed': { name: 'GitLab self-managed', text: gitlabFile },
  'azure-pipelines': {
    name: 'Azure Pipelines',
    text: (lintLine) => `# azure-pipelines.yml
pool:
  vmImage: ubuntu-latest
steps:
  - script: |
${indented([...SHELL_SETUP, lintLine], 6)}`,
  },
  'travis-ci': {
    name: 'Travis CI',
    text: (lintLine) => `# .travis.yml
language: minimal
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
