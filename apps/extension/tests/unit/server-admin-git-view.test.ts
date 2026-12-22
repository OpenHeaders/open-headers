/**
 * How the Administration Git list is read: what a line says of its
 * repository, what the search finds, the order each column's head puts
 * the lines in, and what each column filters by.
 */

import type { WorkspaceTreeGitStatusWire, WorkspaceTreeLogEntryWire } from '@openheaders/core/bridge';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import { gitFilters } from '@openheaders/ui/workbench/components/server-admin/git/git-filters';
import {
  type GitFolder,
  type GitRow,
  lastCommitAt,
  remoteStateOf,
  repoOf,
} from '@openheaders/ui/workbench/components/server-admin/git/git-row';
import {
  compareBranch,
  compareChanges,
  compareLastCommit,
  compareRemote,
  searchRows,
} from '@openheaders/ui/workbench/components/server-admin/git/git-view';
import { describe, expect, it } from 'vitest';

const NOW = Date.UTC(2026, 11, 22, 12);
const HOUR = 3_600_000;
const t: Translate = (key) => key;

function makeStatus(overrides: Partial<WorkspaceTreeGitStatusWire> = {}): WorkspaceTreeGitStatusWire {
  return {
    bound: true,
    git: { available: true, version: '2.54.0' },
    repo: true,
    branch: 'main',
    headSha: 'a'.repeat(40),
    branches: ['main'],
    tags: [],
    dirtyFiles: 0,
    userIndexBusy: false,
    suggestedMessage: '',
    cadence: 'off',
    bypassHooks: false,
    upstream: 'origin/main',
    ahead: 0,
    behind: 0,
    autoPushOnCommit: false,
    forcePush: null,
    shallow: false,
    ...overrides,
  };
}

function makeCommit(ago: number): WorkspaceTreeLogEntryWire {
  return {
    sha: 'b'.repeat(40),
    parents: [],
    authorName: 'John Doe',
    authorEmail: 'john.doe@openheaders.io',
    authoredAt: new Date(NOW - ago).toISOString(),
    subject: 'Add the staging auth header rule',
    coAuthors: [],
    files: [],
  };
}

function makeRow(name: string, folder: Partial<GitFolder> | null = {}): GitRow {
  const id = name.toLowerCase().replace(/\s+/g, '-');
  return {
    workspace: { id, name },
    folder:
      folder === null
        ? null
        : {
            rootDir: `/srv/openheaders/${id}`,
            issues: [],
            status: makeStatus(),
            commits: [makeCommit(HOUR)],
            ...folder,
          },
  };
}

const names = (rows: readonly GitRow[]): string[] => rows.map((row) => row.workspace.name);

describe('what a line says of its repository', () => {
  it('has a repository only where git was found and one is there', () => {
    expect(repoOf(makeRow('Sandbox', null))).toBeNull();
    expect(repoOf(makeRow('Storefront', { status: null }))).toBeNull();
    expect(repoOf(makeRow('Storefront', { status: makeStatus({ repo: false }) }))).toBeNull();
    expect(
      repoOf(makeRow('Storefront', { status: makeStatus({ git: { available: false, reason: 'missing' } }) })),
    ).toBeNull();
    expect(repoOf(makeRow('Storefront'))?.branch).toBe('main');
  });

  it('stands against its remote branch in one of five ways', () => {
    expect(remoteStateOf(makeStatus({ upstream: null, ahead: null, behind: null }))).toBe('none');
    expect(remoteStateOf(makeStatus())).toBe('sync');
    expect(remoteStateOf(makeStatus({ ahead: 2 }))).toBe('ahead');
    expect(remoteStateOf(makeStatus({ behind: 3 }))).toBe('behind');
    expect(remoteStateOf(makeStatus({ ahead: 2, behind: 3 }))).toBe('diverged');
  });

  it('dates its newest commit, says none where it holds none, and nothing where there is no repository', () => {
    expect(lastCommitAt(makeRow('Storefront'))).toBe(NOW - HOUR);
    expect(lastCommitAt(makeRow('Storefront', { commits: [] }))).toBeNull();
    expect(lastCommitAt(makeRow('Storefront', { commits: null }))).toBeUndefined();
    expect(lastCommitAt(makeRow('Sandbox', null))).toBeUndefined();
  });
});

describe('the search', () => {
  const rows = [
    makeRow('Storefront'),
    makeRow('Partner API', { status: makeStatus({ branch: 'release/2026-12' }) }),
    makeRow('Sandbox', null),
  ];

  it('finds a line by its workspace, its folder or its branch, whatever the capitals', () => {
    expect(names(searchRows(rows, 'store'))).toEqual(['Storefront']);
    expect(names(searchRows(rows, '/SRV/openheaders/partner'))).toEqual(['Partner API']);
    expect(names(searchRows(rows, 'release/'))).toEqual(['Partner API']);
    expect(names(searchRows(rows, 'sand'))).toEqual(['Sandbox']);
  });

  it('leaves the list as it is while nothing is typed', () => {
    expect(searchRows(rows, '  ')).toBe(rows);
  });
});

describe('the order a column puts the lines in', () => {
  const clean = makeRow('Clean');
  const dirty = makeRow('Dirty', { status: makeStatus({ dirtyFiles: 4 }) });
  const none = makeRow('Sandbox', null);

  it('lists the most uncommitted work first and a line with no repository last', () => {
    expect(names([none, clean, dirty].sort(compareChanges))).toEqual(['Dirty', 'Clean', 'Sandbox']);
  });

  it('lists the furthest from its remote first, then those in step, then those that track none', () => {
    const behind = makeRow('Behind', { status: makeStatus({ behind: 3 }) });
    const untracked = makeRow('Untracked', { status: makeStatus({ upstream: null, ahead: null, behind: null }) });
    expect(names([none, untracked, clean, behind].sort(compareRemote))).toEqual([
      'Behind',
      'Clean',
      'Untracked',
      'Sandbox',
    ]);
  });

  it('lists the oldest newest-commit first, after the lines with none to date', () => {
    const old = makeRow('Old', { commits: [makeCommit(40 * 24 * HOUR)] });
    expect(names([clean, old, none].sort(compareLastCommit))).toEqual(['Sandbox', 'Old', 'Clean']);
  });

  it('lists the branches by name and a line with no branch after them', () => {
    const release = makeRow('Release', { status: makeStatus({ branch: 'release/2026-12' }) });
    expect(names([none, release, clean].sort((a, b) => compareBranch(a, b, 'en')))).toEqual([
      'Clean',
      'Release',
      'Sandbox',
    ]);
  });
});

describe('what the columns filter by', () => {
  const rows = [
    makeRow('Storefront', { status: makeStatus({ dirtyFiles: 4, ahead: 2 }) }),
    makeRow('Partner API', { status: makeStatus({ branch: 'release/2026-12' }) }),
    makeRow('Mobile app', { status: makeStatus({ ahead: 1, behind: 3 }), commits: [] }),
    makeRow('Docs preview', { status: makeStatus({ upstream: null, ahead: null, behind: null }) }),
    makeRow('Sandbox', null),
  ];
  const filters = gitFilters(rows, NOW, t);
  const held = (column: string, value: string): string[] =>
    names(rows.filter((row) => filters[column].has(row, value)));

  it('tells the workspaces with a folder from those with none', () => {
    expect(held('workspace', 'unbound')).toEqual(['Sandbox']);
    expect(held('workspace', 'bound')).toHaveLength(4);
  });

  it('offers each branch a line is on, once, by name', () => {
    expect(filters.branch.values.map(({ value }) => value)).toEqual(['main', 'release/2026-12']);
    expect(held('branch', 'release/2026-12')).toEqual(['Partner API']);
  });

  it('tells uncommitted work from a clean tree, and holds a line with no repository in neither', () => {
    expect(held('changes', 'dirty')).toEqual(['Storefront']);
    expect(held('changes', 'clean')).toEqual(['Partner API', 'Mobile app', 'Docs preview']);
  });

  it('lists a branch both ahead and behind under each', () => {
    expect(held('remote', 'ahead')).toEqual(['Storefront', 'Mobile app']);
    expect(held('remote', 'behind')).toEqual(['Mobile app']);
    expect(held('remote', 'sync')).toEqual(['Partner API']);
    expect(held('remote', 'none')).toEqual(['Docs preview']);
  });

  it('holds a repository with no commit under "never", and a line with no repository under no span', () => {
    expect(held('lastCommit', 'never')).toEqual(['Mobile app']);
    expect(held('lastCommit', 'day')).toEqual(['Storefront', 'Partner API', 'Docs preview']);
  });
});
