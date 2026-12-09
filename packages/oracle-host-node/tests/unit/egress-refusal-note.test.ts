/**
 * A refused dial, told: a rule that carries a listener hears each
 * refusal once, where the seat makes it, and a server's install turns
 * each into one line of the host's log — the address and why, nothing
 * of the request.
 */

import { isIP, type LookupFunction } from 'node:net';
import { type HostLogger, setHostLogger } from '@openheaders/core/logger';
import { afterEach, describe, expect, it } from 'vitest';
import {
  checkedDialAddress,
  dialLookupOptionsFor,
  proxyLegLookupOptionsFor,
  type WrittenDial,
  writtenDialRefusal,
  writtenHostRefusal,
} from '../../src/live/dial-policy';
import { installEgressRule, parsePrivateAllowList } from '../../src/live/egress-rule';
import { refusedDialLogLine } from '../../src/live/egress-rule/install';
import { EMPTY_PRIVATE_ALLOW_LIST, type PrivateAllowList } from '../../src/live/egress-rule/private-allow-list';
import { EgressRefusedError } from '../../src/live/egress-rule/refusal';
import { egressRule, registerEgressRule } from '../../src/live/egress-rule/registry';
import { createEgressRule, type EgressRule } from '../../src/live/egress-rule/rule';

function listOf(...entries: string[]): PrivateAllowList {
  const parsed = parsePrivateAllowList(entries);
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed.list;
}

/** A rule over `10.0.0.0/8` that keeps what it was told. */
function toldRule(): { rule: EgressRule; told: EgressRefusedError[] } {
  const told: EgressRefusedError[] = [];
  return {
    rule: { ...createEgressRule(listOf('10.0.0.0/8'), () => []), onRefused: (refusal) => told.push(refusal) },
    told,
  };
}

function resolverOf(table: Record<string, string[]>): LookupFunction {
  return (hostname, options, callback) => {
    const answers = table[hostname] ?? [];
    if (options.all === true) {
      callback(
        null,
        answers.map((address) => ({ address, family: isIP(address) })),
      );
      return;
    }
    callback(null, answers[0] ?? '', isIP(answers[0] ?? ''));
  };
}

function ask(lookup: LookupFunction | undefined, hostname: string): Promise<NodeJS.ErrnoException | null> {
  if (lookup === undefined) throw new Error('the seat handed no lookup');
  return new Promise((resolve) => {
    lookup(hostname, { all: true }, (err) => resolve(err));
  });
}

const dial = (fields: Partial<WrittenDial>): WrittenDial => ({
  unixSocketPath: undefined,
  hostname: undefined,
  proxyUrl: undefined,
  ...fields,
});

describe('a rule that listens — the seat tells it of each refusal it makes', () => {
  it('a host written as a refused number: told once, the very refusal the dial gets', () => {
    const { rule, told } = toldRule();
    const refusal = writtenHostRefusal(rule, '[::1]');
    expect(told).toEqual([refusal]);
    expect(told[0]).toMatchObject({ kind: 'own-machine', address: '::1' });
  });

  it('a host that may go, and a name, tell nothing', () => {
    const { rule, told } = toldRule();
    expect(writtenHostRefusal(rule, '5.6.7.9')).toBeUndefined();
    expect(writtenHostRefusal(rule, '10.1.2.3')).toBeUndefined();
    expect(writtenHostRefusal(rule, 'api.openheaders.io')).toBeUndefined();
    expect(told).toEqual([]);
  });

  it('a dial as written: a local socket, a target and a proxy the request named are each told once', () => {
    const { rule, told } = toldRule();
    const egress = { rule, proxyNamedByRequest: true };
    const socket = writtenDialRefusal(egress, dial({ unixSocketPath: '/var/run/service.sock', hostname: '127.0.0.1' }));
    const target = writtenDialRefusal(egress, dial({ hostname: '169.254.169.254', proxyUrl: 'http://127.0.0.1:3128' }));
    const proxy = writtenDialRefusal(
      egress,
      dial({ hostname: 'api.openheaders.io', proxyUrl: 'http://192.168.7.7:3128' }),
    );
    expect(told).toEqual([socket, target, proxy]);
    expect(told.map((refusal) => [refusal.kind, refusal.address])).toEqual([
      ['own-machine', '/var/run/service.sock'],
      ['metadata', '169.254.169.254'],
      ['private', '192.168.7.7'],
    ]);
  });

  it('the operator’s own proxy is not asked about, so nothing is told of it', () => {
    const { rule, told } = toldRule();
    const refusal = writtenDialRefusal(
      { rule, proxyNamedByRequest: false },
      dial({ hostname: 'api.openheaders.io', proxyUrl: 'http://127.0.0.1:3128' }),
    );
    expect(refusal).toBeUndefined();
    expect(told).toEqual([]);
  });

  it('a pin the rule refuses is told once at each dial that asks the lookup', async () => {
    const { rule, told } = toldRule();
    const { lookup } = dialLookupOptionsFor({ resolveToAddress: '127.0.0.1' }, rule);
    const first = await ask(lookup, 'api.openheaders.io');
    expect(told).toEqual([first]);
    await ask(lookup, 'api.openheaders.io');
    expect(told).toHaveLength(2);
  });

  it('a name: told of the first refused answer alone, and of nothing when every answer may go', async () => {
    const { rule, told } = toldRule();
    const resolve = resolverOf({
      'mixed.openheaders.io': ['5.6.7.9', '192.168.7.7', '127.0.0.1'],
      'api.openheaders.io': ['5.6.7.9', '10.1.2.3'],
    });
    const { lookup } = dialLookupOptionsFor({}, rule, resolve);
    expect(await ask(lookup, 'api.openheaders.io')).toBeNull();
    expect(told).toEqual([]);
    const refused = await ask(lookup, 'mixed.openheaders.io');
    expect(told).toEqual([refused]);
    expect(told[0]).toMatchObject({ kind: 'private', address: '192.168.7.7' });
  });

  it('a proxy leg’s lookup and the address for a dial with no lookup tell the same way', async () => {
    const { rule, told } = toldRule();
    const resolve = resolverOf({ 'proxy.openheaders.io': ['127.0.0.1'] });
    const leg = proxyLegLookupOptionsFor({ rule, proxyNamedByRequest: true }, resolve);
    const legRefusal = await ask(leg.lookup, 'proxy.openheaders.io');
    await expect(checkedDialAddress(rule, '[::1]', undefined)).rejects.toBeInstanceOf(EgressRefusedError);
    await expect(checkedDialAddress(rule, 'proxy.openheaders.io', undefined, resolve)).rejects.toBeInstanceOf(
      EgressRefusedError,
    );
    expect(told).toHaveLength(3);
    expect(told[0]).toBe(legRefusal);
    expect(told.map((refusal) => refusal.address)).toEqual(['127.0.0.1', '::1', '127.0.0.1']);
  });

  it('a listener that throws is the caller’s own fault to see: the seat hides nothing', () => {
    const rule: EgressRule = {
      ...createEgressRule(EMPTY_PRIVATE_ALLOW_LIST, () => []),
      onRefused: () => {
        throw new Error('the log is gone');
      },
    };
    expect(() => writtenHostRefusal(rule, '127.0.0.1')).toThrow('the log is gone');
  });
});

describe('refusedDialLogLine', () => {
  it.each([
    ['own-machine', '127.0.0.1', "refused a dial to 127.0.0.1 — this server's own machine"],
    ['own-machine', '::ffff:7f00:1', "refused a dial to ::ffff:7f00:1 — this server's own machine"],
    ['metadata', '169.254.169.254', 'refused a dial to 169.254.169.254 — a link-local or cloud metadata address'],
    ['private', '192.168.7.7', 'refused a dial to 192.168.7.7 — a private address egress.allowPrivate does not list'],
  ] as const)('%s %s', (kind, address, line) => {
    expect(refusedDialLogLine(new EgressRefusedError(kind, address))).toBe(line);
  });

  it('writes a local socket’s path quoted, so a path with a line break or an escape stays one plain line', () => {
    expect(refusedDialLogLine(new EgressRefusedError('own-machine', '/var/run/docker.sock'))).toBe(
      'refused a dial to "/var/run/docker.sock" — this server\'s own machine',
    );
    const line = refusedDialLogLine(new EgressRefusedError('own-machine', '/tmp/a\nWARN [egress] forged\u001b[2K'));
    expect(line.includes('\n')).toBe(false);
    expect(line.includes('\u001b')).toBe(false);
    expect(line).toContain('\\n');
  });
});

describe('installEgressRule — a server’s start', () => {
  const lines: Array<{ level: string; scope: string; args: unknown[] }> = [];
  const capture: HostLogger = {
    error: (scope, ...args) => lines.push({ level: 'error', scope, args }),
    warn: (scope, ...args) => lines.push({ level: 'warn', scope, args }),
    info: (scope, ...args) => lines.push({ level: 'info', scope, args }),
    debug: (scope, ...args) => lines.push({ level: 'debug', scope, args }),
  };

  afterEach(() => {
    registerEgressRule(null);
    lines.length = 0;
  });

  it('registers the rule of the list it was handed', () => {
    expect(egressRule()).toBeNull();
    installEgressRule({ allowPrivate: listOf('10.0.0.0/8'), allowOwnMachine: false });
    const installed = egressRule();
    expect(installed?.mark).toBe(createEgressRule(listOf('10.0.0.0/8')).mark);
    expect(installed?.reachesOwnMachine).toBeUndefined();
    expect(installed?.refusalFor('10.1.2.3')).toBeUndefined();
    expect(installed?.refusalFor('192.168.7.7')).toBe('private');
    expect(installed?.refusalFor('127.0.0.1')).toBe('own-machine');
    expect(installed?.refusalFor('169.254.169.254')).toBe('metadata');
  });

  it('with its own machine allowed, registers a rule that lets that machine through and nothing more', () => {
    setHostLogger(capture);
    installEgressRule({ allowPrivate: listOf('10.0.0.0/8'), allowOwnMachine: true });
    const installed = egressRule();
    if (installed === null) throw new Error('no rule was registered');
    expect(installed.reachesOwnMachine).toBe(true);
    expect(installed.mark).not.toBe(createEgressRule(listOf('10.0.0.0/8')).mark);
    expect(writtenHostRefusal(installed, '127.0.0.1')).toBeUndefined();
    expect(writtenHostRefusal(installed, '[::1]')).toBeUndefined();
    expect(
      writtenDialRefusal(
        { rule: installed, proxyNamedByRequest: false },
        dial({ unixSocketPath: '/var/run/service.sock', hostname: 'localhost' }),
      ),
    ).toBeUndefined();
    expect(lines).toEqual([]);
    expect(writtenHostRefusal(installed, '169.254.169.254')?.kind).toBe('metadata');
    expect(writtenHostRefusal(installed, '192.168.7.7')?.kind).toBe('private');
    expect(lines).toHaveLength(2);
  });

  it('each dial refused under it is one warning in the host’s log, under its own scope', () => {
    setHostLogger(capture);
    installEgressRule({ allowPrivate: EMPTY_PRIVATE_ALLOW_LIST, allowOwnMachine: false });
    const installed = egressRule();
    if (installed === null) throw new Error('no rule was registered');
    writtenHostRefusal(installed, '127.0.0.1');
    writtenHostRefusal(installed, '10.1.2.3');
    writtenHostRefusal(installed, '5.6.7.9');
    writtenDialRefusal(
      { rule: installed, proxyNamedByRequest: false },
      dial({ unixSocketPath: '/var/run/service.sock' }),
    );
    expect(lines).toEqual([
      { level: 'warn', scope: 'egress', args: ["refused a dial to 127.0.0.1 — this server's own machine"] },
      {
        level: 'warn',
        scope: 'egress',
        args: ['refused a dial to 10.1.2.3 — a private address egress.allowPrivate does not list'],
      },
      {
        level: 'warn',
        scope: 'egress',
        args: ['refused a dial to "/var/run/service.sock" — this server\'s own machine'],
      },
    ]);
  });

  it('a dial that may go leaves no line', () => {
    setHostLogger(capture);
    installEgressRule({ allowPrivate: listOf('10.0.0.0/8'), allowOwnMachine: false });
    const installed = egressRule();
    if (installed === null) throw new Error('no rule was registered');
    expect(writtenHostRefusal(installed, '10.1.2.3')).toBeUndefined();
    expect(writtenHostRefusal(installed, 'api.openheaders.io')).toBeUndefined();
    expect(lines).toEqual([]);
  });
});
