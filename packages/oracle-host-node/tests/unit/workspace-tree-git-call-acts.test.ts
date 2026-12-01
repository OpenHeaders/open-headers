/**
 * Git-call tripwire — every call the workspace-tree dispatch serves
 * must have a row in core's mapping from a git call to its act (the
 * Permissions plan, section 5).
 *
 * The dispatch exports no list of what it serves, so its calls are read
 * from its source. A call it gains with no row in core fails here: add
 * the row — one of git's four acts, or declared to carry none.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gitCallsWithARow, isGitCall } from '@openheaders/core/identity';
import { describe, expect, it } from 'vitest';

const DISPATCH = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  'src',
  'workspace-tree',
  'rpc-dispatch.ts',
);

/** Answered by the desktop app's own shell, never by this dispatch. */
const SERVED_ELSEWHERE = ['oh.workspaceTree.pickFolder'];

describe('the mapping from a git call to its act', () => {
  const served = [
    ...new Set(
      (fs.readFileSync(DISPATCH, 'utf8').match(/'oh\.workspaceTree\.[A-Za-z]+'/g) ?? []).map((quoted) =>
        quoted.slice(1, -1),
      ),
    ),
  ].sort();

  it('holds a row for every call the dispatch serves', () => {
    expect(served.length).toBeGreaterThan(0);
    expect(served.filter((call) => !isGitCall(call))).toEqual([]);
  });

  it('holds no row for a call nothing serves', () => {
    const unserved = gitCallsWithARow().filter((call) => !served.includes(call));
    expect(unserved.sort()).toEqual(SERVED_ELSEWHERE);
  });
});
