/**
 * The `User-Agent` every request to the server carries: that this is
 * the command-line tool, its version and the operating system it runs
 * on. The server keeps them beside the token, for its device list.
 */

import { readFileSync } from 'node:fs';
import { formatCliUserAgent } from '@openheaders/core/identity';
import { detectNodePlatform } from '@openheaders/core/utils';
import { CLI_VERSION } from './version';

function readOsRelease(): string | undefined {
  if (process.platform !== 'linux') return undefined;
  try {
    return readFileSync('/etc/os-release', 'utf8');
  } catch {
    return undefined;
  }
}

let userAgent: string | null = null;

export function cliUserAgent(): string {
  if (userAgent === null) {
    const osRelease = readOsRelease();
    const platform = detectNodePlatform({
      platform: process.platform,
      ...(osRelease !== undefined ? { osRelease } : {}),
    });
    userAgent = formatCliUserAgent({ version: CLI_VERSION, ...(platform !== undefined ? { platform } : {}) });
  }
  return userAgent;
}
