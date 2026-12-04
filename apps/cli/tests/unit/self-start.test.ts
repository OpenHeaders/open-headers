/**
 * How `oh` starts itself with a word of its own: one executable with
 * the word alone, a script handed back to its Node with the word after
 * it; an unbundled run is a script.
 */

import { describe, expect, it } from 'vitest';
import { CLI_BUILD_KIND } from '../../src/build-kind';
import { selfStart } from '../../src/self-start';

describe('selfStart', () => {
  it('starts one executable with the word alone', () => {
    expect(
      selfStart('__word', { buildKind: 'binary', execPath: '/usr/local/bin/oh', scriptPath: '/$bunfs/root/oh' }),
    ).toEqual({ command: '/usr/local/bin/oh', args: ['__word'] });
  });

  it('hands a script back to its Node, the script first and the word after', () => {
    expect(
      selfStart('__word', {
        buildKind: 'script',
        execPath: '/usr/local/bin/node',
        scriptPath: '/usr/local/lib/node_modules/@openheaders/cli/dist/cli.js',
      }),
    ).toEqual({
      command: '/usr/local/bin/node',
      args: ['/usr/local/lib/node_modules/@openheaders/cli/dist/cli.js', '__word'],
    });
  });

  it('reads an unbundled run as a script, started as this process was', () => {
    expect(CLI_BUILD_KIND).toBe('script');
    expect(selfStart('__word')).toEqual({ command: process.execPath, args: [process.argv[1], '__word'] });
  });
});
