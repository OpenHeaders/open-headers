/**
 * Where a workspace's rules file would stand for a spec file — beside
 * the first `workspace.yaml` met walking up from the folder the file is
 * in (the specs UX plan, the ruling of S5d4). The same file is so
 * checked against the same rules wherever `oh` is run from.
 *
 * The walk goes by the name the person typed: a link on the way is not
 * resolved, so a file named outside a workspace is outside it, whatever
 * it points at. It stops at the first workspace it meets — one with no
 * rules file is checked against the built-in rules, and a workspace
 * that holds it is not asked — and at the root of the file's drive or
 * share, where a folder is its own parent.
 *
 * Whether the rules file is there is not asked here: its read says so
 * (`./rules-file-text`), once.
 */

import { lstat } from 'node:fs/promises';
import * as nodePath from 'node:path';
import { SPEC_RULES_FILE, WORKSPACE_MANIFEST_FILE } from '@openheaders/core/workspace-tree/layout';

export interface RulesFilePlaceDeps {
  /** Whether anything stands at a path. */
  stands?: (path: string) => Promise<boolean>;
  /** The platform's path functions. */
  paths?: nodePath.PlatformPath;
}

function standsOnDisk(path: string): Promise<boolean> {
  return lstat(path).then(
    () => true,
    () => false,
  );
}

/** The path a rules file would have beside the workspace `file` is in; `null` where the file is in none. */
export async function workspaceRulesFilePlace(file: string, deps: RulesFilePlaceDeps = {}): Promise<string | null> {
  const paths = deps.paths ?? nodePath;
  const stands = deps.stands ?? standsOnDisk;
  let folder = paths.dirname(paths.resolve(file));
  while (!(await stands(paths.join(folder, WORKSPACE_MANIFEST_FILE)))) {
    const above = paths.dirname(folder);
    if (above === folder) return null;
    folder = above;
  }
  return paths.join(folder, SPEC_RULES_FILE);
}
