/**
 * The administrator's list of private addresses a server may send to —
 * `egress.allowPrivate` in daemon.json, its environment variable and
 * its start flag: empty by default, argv → env → file with a whole list
 * replacing the one below it, and a list that cannot mean what it says
 * refusing the boot in the list reader's own sentence.
 */

import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { CONFIG_OPTIONS, INSTALL_OPTIONS } from '../../src/cli/config-flags';
import { resolveDaemonConfig, updateDaemonConfigFile } from '../../src/config';

const HOME = '/home/oh';

const tempDirs: string[] = [];

/** A real on-disk daemon.json; config reading is deliberately not mocked. */
function writeConfigFile(contents: unknown): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'oh-daemon-config-egress-'));
  tempDirs.push(dir);
  const file = path.join(dir, 'daemon.json');
  fs.writeFileSync(file, JSON.stringify(contents));
  return file;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

function resolve(argv: string[] = [], env: Record<string, string | undefined> = {}) {
  return resolveDaemonConfig({ argv, env, platform: 'linux', homedir: HOME });
}

const allowed = (argv: string[] = [], env: Record<string, string | undefined> = {}): readonly string[] =>
  resolve(argv, env).egress.allowPrivate.entries;

const ownMachine = (argv: string[] = [], env: Record<string, string | undefined> = {}): boolean =>
  resolve(argv, env).egress.allowOwnMachine;

describe('resolveDaemonConfig — the private addresses a server may send to', () => {
  it('is empty by default: no private address is allowed until one is listed', () => {
    expect(allowed()).toEqual([]);
    expect(allowed(['--config', writeConfigFile({})])).toEqual([]);
    expect(allowed(['--config', writeConfigFile({ egress: {} })])).toEqual([]);
  });

  it('reads egress.allowPrivate from the file, in the order written', () => {
    const file = writeConfigFile({ egress: { allowPrivate: ['192.168.0.0/16', '10.0.0.0/8', 'fd12:3456::/32'] } });
    expect(allowed(['--config', file])).toEqual(['192.168.0.0/16', '10.0.0.0/8', 'fd12:3456::/32']);
  });

  it('takes a lone address as well as a range', () => {
    const [entry] = allowed([], { OH_DAEMON_EGRESS_ALLOW_PRIVATE: '10.1.2.3' });
    expect(entry).toMatch(/^10\.1\.2\.3(\/32)?$/);
  });

  it('lets the environment replace the file’s list whole, and the start flag the environment’s', () => {
    const file = writeConfigFile({ egress: { allowPrivate: ['10.0.0.0/8'] } });
    expect(allowed(['--config', file], { OH_DAEMON_EGRESS_ALLOW_PRIVATE: '172.16.0.0/12, 192.168.0.0/16' })).toEqual([
      '172.16.0.0/12',
      '192.168.0.0/16',
    ]);
    expect(
      allowed(['--config', file, '--egress-allow-private', '100.64.0.0/10', '--egress-allow-private', '10.9.0.0/16'], {
        OH_DAEMON_EGRESS_ALLOW_PRIVATE: '172.16.0.0/12',
      }),
    ).toEqual(['100.64.0.0/10', '10.9.0.0/16']);
  });

  it('an environment variable set to nothing is an empty list, over the file’s', () => {
    const file = writeConfigFile({ egress: { allowPrivate: ['10.0.0.0/8'] } });
    expect(allowed(['--config', file], { OH_DAEMON_EGRESS_ALLOW_PRIVATE: '' })).toEqual([]);
    expect(allowed(['--config', file], { OH_DAEMON_EGRESS_ALLOW_PRIVATE: ' , ' })).toEqual([]);
  });

  it('ignores a key it does not know under egress, as under the other objects', () => {
    const file = writeConfigFile({ egress: { allowPrivate: ['10.0.0.0/8'], allowPrivat: ['192.168.0.0/16'] } });
    expect(allowed(['--config', file])).toEqual(['10.0.0.0/8']);
  });
});

describe('resolveDaemonConfig — a list that cannot mean what it says refuses the boot', () => {
  const bad: ReadonlyArray<[string, string, RegExp]> = [
    ['a name', 'intranet.openheaders.io', /'intranet\.openheaders\.io' is not an IP address or a range/],
    [
      'a range with bits past its prefix',
      '10.0.0.1/8',
      /'10\.0\.0\.1\/8' is not a range — did you mean 10\.0\.0\.0\/8\?/,
    ],
    ['this machine’s own range', '127.0.0.0/8', /'127\.0\.0\.0\/8' is this machine's own address/],
    ['a metadata address', '169.254.169.254', /'169\.254\.169\.254' is a link-local or cloud metadata address/],
    ['an address written through the translation prefix', '64:ff9b::a00:1', /is a translated address/],
  ];

  it.each(bad)('%s, from the file', (_name, entry, sentence) => {
    const file = writeConfigFile({ egress: { allowPrivate: ['10.0.0.0/8', entry] } });
    expect(() => resolve(['--config', file])).toThrow(sentence);
    expect(() => resolve(['--config', file])).toThrow(/^egress allow private: /);
  });

  it.each(bad)('%s, from the environment', (_name, entry, sentence) => {
    expect(() => resolve([], { OH_DAEMON_EGRESS_ALLOW_PRIVATE: `10.0.0.0/8,${entry}` })).toThrow(sentence);
  });

  it.each(bad)('%s, from the start flag', (_name, entry, sentence) => {
    expect(() => resolve(['--egress-allow-private', entry])).toThrow(sentence);
  });

  it('a bad list in the file does not stop a start whose flag or environment replaces it', () => {
    const file = writeConfigFile({ egress: { allowPrivate: ['intranet.openheaders.io'] } });
    expect(allowed(['--config', file], { OH_DAEMON_EGRESS_ALLOW_PRIVATE: '10.0.0.0/8' })).toEqual(['10.0.0.0/8']);
    expect(allowed(['--config', file, '--egress-allow-private', '10.0.0.0/8'])).toEqual(['10.0.0.0/8']);
  });

  it('refuses a wrong shape in the file by naming the key', () => {
    expect(() => resolve(['--config', writeConfigFile({ egress: '10.0.0.0/8' })])).toThrow(
      /egress must be a JSON object/,
    );
    expect(() => resolve(['--config', writeConfigFile({ egress: ['10.0.0.0/8'] })])).toThrow(
      /egress must be a JSON object/,
    );
    expect(() => resolve(['--config', writeConfigFile({ egress: { allowPrivate: '10.0.0.0/8' } })])).toThrow(
      /egress\.allowPrivate must be an array of strings/,
    );
    expect(() => resolve(['--config', writeConfigFile({ egress: { allowPrivate: ['10.0.0.0/8', 10] } })])).toThrow(
      /egress\.allowPrivate must be an array of strings/,
    );
  });
});

describe('resolveDaemonConfig — whether a server may send to its own machine', () => {
  it('is off by default, and off where the file’s egress object does not say', () => {
    expect(ownMachine()).toBe(false);
    expect(ownMachine(['--config', writeConfigFile({ egress: { allowPrivate: ['10.0.0.0/8'] } })])).toBe(false);
  });

  it('reads egress.allowOwnMachine from the file, the environment over it, the start flag over both', () => {
    const on = writeConfigFile({ egress: { allowOwnMachine: true } });
    const off = writeConfigFile({ egress: { allowOwnMachine: false } });
    expect(ownMachine(['--config', on])).toBe(true);
    expect(ownMachine(['--config', on], { OH_DAEMON_EGRESS_ALLOW_OWN_MACHINE: '0' })).toBe(false);
    expect(ownMachine(['--config', off], { OH_DAEMON_EGRESS_ALLOW_OWN_MACHINE: 'true' })).toBe(true);
    expect(
      ownMachine(['--config', off, '--egress-allow-own-machine'], { OH_DAEMON_EGRESS_ALLOW_OWN_MACHINE: '0' }),
    ).toBe(true);
  });

  it('leaves the list as it is: the switch lists nothing, and the list still refuses this machine’s own address', () => {
    expect(allowed(['--egress-allow-own-machine'])).toEqual([]);
    expect(() => resolve(['--egress-allow-own-machine', '--egress-allow-private', '127.0.0.1'])).toThrow(
      /'127\.0\.0\.1' is this machine's own address/,
    );
  });

  it('refuses a value that is no yes or no', () => {
    expect(() => resolve(['--config', writeConfigFile({ egress: { allowOwnMachine: 'yes' } })])).toThrow(
      /egress\.allowOwnMachine must be a boolean/,
    );
    expect(() => resolve([], { OH_DAEMON_EGRESS_ALLOW_OWN_MACHINE: 'maybe' })).toThrow(
      /egress allow own machine: expected 1\/0\/true\/false/,
    );
  });
});

describe('the list and the commands beside the start', () => {
  it('both are flags of the start alone: no other command takes them, and an install persists neither', () => {
    for (const flag of ['egress-allow-private', 'egress-allow-own-machine']) {
      expect(Object.keys(CONFIG_OPTIONS)).not.toContain(flag);
      expect(Object.keys(INSTALL_OPTIONS)).not.toContain(flag);
    }
  });

  it('an install’s write leaves the file’s list as it was written', () => {
    const file = writeConfigFile({ egress: { allowPrivate: ['10.0.0.0/8'] }, logLevel: 'info' });
    updateDaemonConfigFile(file, { logLevel: 'debug' });
    const written: unknown = JSON.parse(fs.readFileSync(file, 'utf8'));
    expect(written).toEqual({ egress: { allowPrivate: ['10.0.0.0/8'] }, logLevel: 'debug' });
  });

  it('an install refuses to write over a file whose list would not boot, naming the key', () => {
    const file = writeConfigFile({ egress: { allowPrivate: ['127.0.0.1'] } });
    expect(() => updateDaemonConfigFile(file, { logLevel: 'debug' })).toThrow(
      /egress\.allowPrivate: '127\.0\.0\.1' is this machine's own address/,
    );
    expect(JSON.parse(fs.readFileSync(file, 'utf8'))).toEqual({ egress: { allowPrivate: ['127.0.0.1'] } });
  });
});
