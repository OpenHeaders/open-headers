/**
 * host-os — classify the Node host's own operating system as a core
 * {@link PlatformKind}, distro-aware on Linux via `/etc/os-release`.
 * Stamped onto the home Org row at boot so joiners can render the OS
 * identity mark for a server they never touch.
 */

import { readFileSync } from 'node:fs';
import os from 'node:os';
import { detectNodePlatform, type PlatformKind } from '@openheaders/core/utils';

function readOsRelease(): string | undefined {
  if (process.platform !== 'linux') return undefined;
  try {
    return readFileSync('/etc/os-release', 'utf8');
  } catch {
    return undefined;
  }
}

/**
 * The running Node process's platform. `undefined` for platforms
 * without a mark of their own (the BSDs, illumos) — the Org row then
 * carries no `hostOs` and consumers keep the generic glyph.
 */
export function detectNodeHostOs(): PlatformKind | undefined {
  const osRelease = readOsRelease();
  return detectNodePlatform({ platform: process.platform, ...(osRelease !== undefined ? { osRelease } : {}) });
}

/**
 * The machine's hostname, first label, lower-cased — how this host is
 * named when it answers work on a peer's behalf (the executed-run
 * `executedOn` attribution). Mirrors the mDNS instance label so the
 * name a user discovers the host by is the name their runs credit.
 */
export function hostDisplayLabel(): string {
  let raw: string;
  try {
    raw = os.hostname();
  } catch {
    raw = '';
  }
  const label = raw.split('.')[0]?.trim().toLowerCase() ?? '';
  return label !== '' ? label : 'openheaders-daemon';
}
