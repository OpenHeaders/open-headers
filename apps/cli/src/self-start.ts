/**
 * How `oh` starts itself with a word of its own — a second process of
 * the same build. What the build is decides it (`./build-kind`): one
 * executable is started with the word alone, since it holds its own
 * entry; a script is handed back to the Node that runs it, the script
 * first and the word after.
 */

import { CLI_BUILD_KIND, type CliBuildKind } from './build-kind';

export interface SelfStart {
  command: string;
  args: string[];
}

export interface SelfStartDeps {
  buildKind?: CliBuildKind;
  execPath?: string;
  scriptPath?: string;
}

export function selfStart(word: string, deps: SelfStartDeps = {}): SelfStart {
  const command = deps.execPath ?? process.execPath;
  if ((deps.buildKind ?? CLI_BUILD_KIND) === 'binary') return { command, args: [word] };
  return { command, args: [deps.scriptPath ?? process.argv[1] ?? '', word] };
}
