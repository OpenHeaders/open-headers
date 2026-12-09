/**
 * Where a workspace's rules file would stand for a spec file: beside
 * the first `workspace.yaml` met walking up from the file's own folder,
 * wherever `oh` is run from; nowhere for a file in no workspace; the
 * walk ended at a drive's root and at a share's on Windows; and whether
 * the rules file is there never asked.
 */

import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { workspaceRulesFilePlace } from '../../../src/spec-lint/rules-file-place';

/** A disk on which only `standing` stand, and every path the walk asked of it. */
function disk(...standing: string[]) {
  const asked: string[] = [];
  return {
    asked,
    stands: async (at: string): Promise<boolean> => {
      asked.push(at);
      return standing.includes(at);
    },
  };
}

describe('workspaceRulesFilePlace', () => {
  it("walks up from the file's own folder to the first workspace, and names the rules file beside it", async () => {
    const { stands, asked } = disk('/work/notes/workspace.yaml');
    const place = await workspaceRulesFilePlace('/work/notes/specs/api/openapi.yaml', { stands, paths: path.posix });
    expect(place).toBe('/work/notes/.spectral.yaml');
    expect(asked).toEqual([
      '/work/notes/specs/api/workspace.yaml',
      '/work/notes/specs/workspace.yaml',
      '/work/notes/workspace.yaml',
    ]);
  });

  it('stops at the nearest workspace, though one above it stands too', async () => {
    const { stands } = disk('/work/notes/workspace.yaml', '/work/notes/inner/workspace.yaml');
    expect(await workspaceRulesFilePlace('/work/notes/inner/a.yaml', { stands, paths: path.posix })).toBe(
      '/work/notes/inner/.spectral.yaml',
    );
  });

  it('finds none for a file in no workspace, and ends at the root', async () => {
    const { stands, asked } = disk('/work/notes/workspace.yaml');
    expect(await workspaceRulesFilePlace('/work/other/api.yaml', { stands, paths: path.posix })).toBeNull();
    expect(asked).toEqual(['/work/other/workspace.yaml', '/work/workspace.yaml', '/workspace.yaml']);
  });

  it('never asks whether the rules file stands: its read says so', async () => {
    const { stands, asked } = disk('/work/notes/workspace.yaml');
    await workspaceRulesFilePlace('/work/notes/api.yaml', { stands, paths: path.posix });
    expect(asked.filter((at) => at.endsWith('.spectral.yaml'))).toEqual([]);
  });

  it('reads a relative name from the folder oh is run in', async () => {
    const { stands } = disk(path.join(process.cwd(), 'workspace.yaml'));
    expect(await workspaceRulesFilePlace(path.join('specs', 'openapi.yaml'), { stands })).toBe(
      path.join(process.cwd(), '.spectral.yaml'),
    );
  });

  it("ends at a drive's root and at a share's on Windows", async () => {
    const onDrive = disk();
    expect(
      await workspaceRulesFilePlace('C:\\work\\notes\\api.yaml', { stands: onDrive.stands, paths: path.win32 }),
    ).toBeNull();
    expect(onDrive.asked).toEqual([
      'C:\\work\\notes\\workspace.yaml',
      'C:\\work\\workspace.yaml',
      'C:\\workspace.yaml',
    ]);

    const onShare = disk('\\\\server\\share\\workspace.yaml');
    expect(
      await workspaceRulesFilePlace('\\\\server\\share\\specs\\api.yaml', {
        stands: onShare.stands,
        paths: path.win32,
      }),
    ).toBe('\\\\server\\share\\.spectral.yaml');
    const noWorkspace = disk();
    expect(
      await workspaceRulesFilePlace('\\\\server\\share\\specs\\api.yaml', {
        stands: noWorkspace.stands,
        paths: path.win32,
      }),
    ).toBeNull();
    expect(noWorkspace.asked.at(-1)).toBe('\\\\server\\share\\workspace.yaml');
  });

  it('asks the disk itself where it is handed none', async () => {
    const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-rules-file-place-'));
    try {
      await fs.mkdir(path.join(folder, 'notes', 'specs'), { recursive: true });
      await fs.writeFile(path.join(folder, 'notes', 'workspace.yaml'), 'uid: abcd1234\n');
      expect(await workspaceRulesFilePlace(path.join(folder, 'notes', 'specs', 'openapi.yaml'))).toBe(
        path.join(folder, 'notes', '.spectral.yaml'),
      );
    } finally {
      await fs.rm(folder, { recursive: true, force: true });
    }
  });
});
