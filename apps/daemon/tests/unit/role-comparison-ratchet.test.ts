/**
 * The role-comparison ratchet (the Permissions plan, section 2): what a
 * person may do is asked of the resolver — `hasCapability` in
 * `packages/core/src/identity/resolver.ts` — and of nothing else. The
 * files in `ALLOWED` compared a role on their own when the ratchet
 * landed; each number is how many comparisons the file may still hold.
 * The list may only shrink: a new file or a count that rises fails, and
 * a count that falls fails until its number is lowered.
 *
 * A text-level sweep over the four source roots a server ships — this
 * app and the three packages it depends on.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');

const ROOTS = ['packages/core/src', 'packages/oracle/src', 'packages/oracle-host-node/src', 'apps/daemon/src'];

const RESOLVER = 'packages/core/src/identity/resolver.ts';

const TIER = "'(?:owner|editor|viewer|admin|member|guest)'";

const COMPARISONS: readonly RegExp[] = [
  // A role against a tier's name, either order.
  new RegExp(`\\w*[Rr]ole\\s*[!=]==?\\s*${TIER}|${TIER}\\s*[!=]==?\\s*[\\w.?]*[Rr]ole\\b`, 'g'),
  // A functional role looked up by hand.
  /functionalRoles\??\.includes\(|\.includes\(\s*\w*_FUNCTIONAL_ROLE\b/g,
  // "Is this the operator", read off the snapshot.
  /\.localAdmin\b/g,
  // A grant row taken out of the snapshot.
  /wraByWorkspaceId\??\.get\(/g,
  // A call of the owner gate written by hand.
  /(?<!function )ownerGateDecision\(/g,
];

const ALLOWED: Readonly<Record<string, number>> = {
  'apps/daemon/src/cli/users.ts': 1,
  'apps/daemon/src/config.ts': 6,
  'packages/core/src/identity/daemon-users.ts': 3,
  'packages/core/src/identity/registry.ts': 1,
  'packages/core/src/telemetry/install-state.ts': 3,
  'packages/oracle-host-node/src/daemon/admin-channels.ts': 8,
  'packages/oracle-host-node/src/daemon/peer-workspace-members.ts': 9,
  'packages/oracle-host-node/src/daemon/peer-workspace-public.ts': 1,
  'packages/oracle/src/rpc/handshake-dispatch.ts': 2,
  'packages/oracle/src/rpc/sync-rpc.ts': 1,
  'packages/oracle/src/sync/mutation-stream-bridge.ts': 4,
};

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return entry.name.endsWith('.ts') || entry.name.endsWith('.tsx') ? [full] : [];
  });
}

function countComparisons(file: string): number {
  const code = fs
    .readFileSync(file, 'utf8')
    .split('\n')
    .filter((line) => !/^\s*(\*|\/\/|\/\*)/.test(line))
    .join('\n');
  return COMPARISONS.reduce((total, pattern) => total + (code.match(pattern)?.length ?? 0), 0);
}

function foundComparisons(): Map<string, number> {
  const found = new Map<string, number>();
  for (const root of ROOTS) {
    for (const file of sourceFiles(path.join(repoRoot, root))) {
      const relative = path.relative(repoRoot, file).split(path.sep).join('/');
      if (relative === RESOLVER) continue;
      const count = countComparisons(file);
      if (count > 0) found.set(relative, count);
    }
  }
  return found;
}

describe('role comparisons outside the resolver', () => {
  const found = foundComparisons();

  it('appear in no new file and grow in no listed one', () => {
    const grown = [...found]
      .filter(([file, count]) => count > (ALLOWED[file] ?? 0))
      .map(
        ([file, count]) =>
          `${file} compares a role outside the resolver (${count} found, ${ALLOWED[file] ?? 0} allowed). ` +
          'Ask `hasCapability` in packages/core/src/identity/resolver.ts instead; a role string from a caller ' +
          'is checked against `WorkspaceRoleSchema`. An act the resolver cannot say yet is the Permissions ' +
          "epic's to add (ops docs/PERMISSIONS_PLAN.md, section 2): tell the user, and do not raise this list.",
      );
    expect(grown).toEqual([]);
  });

  it('leave no entry above what its file holds', () => {
    const shrunk = Object.entries(ALLOWED)
      .filter(([file, allowed]) => (found.get(file) ?? 0) < allowed)
      .map(
        ([file, allowed]) =>
          `${file} holds fewer role comparisons than its entry (${found.get(file) ?? 0} found, ${allowed} allowed): ` +
          'lower the number, or remove the entry at zero.',
      );
    expect(shrunk).toEqual([]);
  });
});
