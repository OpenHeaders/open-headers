/**
 * A rule whose host lets it reach its own machine: that machine's
 * addresses and a local socket go through, and nothing else does — a
 * metadata address is refused as ever, a private address still needs
 * the list, and a rule made without the switch refuses what it always
 * refused.
 */

import { isIP, type LookupFunction } from 'node:net';
import { describe, expect, it } from 'vitest';
import {
  checkedDialAddress,
  dialLookupOptionsFor,
  proxyLegLookupOptionsFor,
  type WrittenDial,
  writtenDialRefusal,
  writtenHostRefusal,
} from '../../src/live/dial-policy';
import { type AddressBytes, parseAddress } from '../../src/live/egress-rule/ip-range';
import { type PrivateAllowList, parsePrivateAllowList } from '../../src/live/egress-rule/private-allow-list';
import { EgressRefusedError } from '../../src/live/egress-rule/refusal';
import { createEgressRule } from '../../src/live/egress-rule/rule';

function listOf(...entries: string[]): PrivateAllowList {
  const parsed = parsePrivateAllowList(entries);
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed.list;
}

/** This machine's interfaces, for the cases: one private address and
 *  one public one. */
function ownAddresses(): AddressBytes[] {
  return ['192.168.7.7', '5.6.7.9'].map((text) => {
    const bytes = parseAddress(text);
    if (bytes === undefined) throw new Error(`not an address: ${text}`);
    return bytes;
  });
}

const list = listOf('10.0.0.0/8');
const closed = createEgressRule(list, ownAddresses);
const reaching = createEgressRule(list, ownAddresses, true);

const OWN_MACHINE = ['127.0.0.1', '127.9.9.9', '::1', '0.0.0.0', '::', '::ffff:127.0.0.1', '192.168.7.7', '5.6.7.9'];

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

describe('the rule, its own machine let through', () => {
  it.each(OWN_MACHINE)('%s may go, where the rule without the switch refuses it as its own machine', (address) => {
    expect(closed.refusalFor(address)).toBe('own-machine');
    expect(reaching.refusalFor(address)).toBeUndefined();
  });

  it.each([
    ['169.254.169.254', 'metadata'],
    ['fe80::1', 'metadata'],
    ['100.100.100.200', 'metadata'],
    ['fd00:ec2::254', 'metadata'],
    ['192.168.7.8', 'private'],
    ['172.16.5.5', 'private'],
    ['fd12:3456::1', 'private'],
  ] as const)('%s is refused as %s all the same', (address, kind) => {
    expect(reaching.refusalFor(address)).toBe(kind);
    expect(closed.refusalFor(address)).toBe(kind);
  });

  it('a listed private address and a public one go as under any rule', () => {
    expect(reaching.refusalFor('10.1.2.3')).toBeUndefined();
    expect(reaching.refusalFor('8.8.4.4')).toBeUndefined();
  });

  it('says of itself that it reaches its machine; a rule without the switch says nothing', () => {
    expect(reaching.reachesOwnMachine).toBe(true);
    expect('reachesOwnMachine' in closed).toBe(false);
    expect('reachesOwnMachine' in createEgressRule(list, ownAddresses, false)).toBe(false);
  });

  it('is marked apart from the same list without the switch, so no kept connection is shared between them', () => {
    expect(reaching.mark).not.toBe(closed.mark);
    expect(createEgressRule(list, ownAddresses, true).mark).toBe(reaching.mark);
    expect(createEgressRule(listOf(), ownAddresses, true).mark).not.toBe(reaching.mark);
    expect(createEgressRule(list, ownAddresses, false).mark).toBe(closed.mark);
  });
});

describe('the seat, under a rule that reaches its own machine', () => {
  const egress = { rule: reaching, proxyNamedByRequest: true };

  it('a local socket is dialed, where the rule without the switch refuses it', () => {
    const socket = dial({ unixSocketPath: '/var/run/service.sock', hostname: 'localhost' });
    expect(writtenDialRefusal(egress, socket)).toBeUndefined();
    expect(writtenDialRefusal({ rule: closed, proxyNamedByRequest: true }, socket)?.kind).toBe('own-machine');
  });

  it('a local socket does not carry a refused host or proxy past the written check', () => {
    expect(
      writtenDialRefusal(egress, dial({ unixSocketPath: '/var/run/service.sock', hostname: '169.254.169.254' })),
    ).toMatchObject({ kind: 'metadata', address: '169.254.169.254' });
    expect(
      writtenDialRefusal(
        egress,
        dial({ unixSocketPath: '/var/run/service.sock', hostname: 'localhost', proxyUrl: 'http://172.16.5.5:3128' }),
      ),
    ).toMatchObject({ kind: 'private', address: '172.16.5.5' });
  });

  it('a host and a proxy written as this machine go; a metadata host and a private proxy do not', () => {
    expect(writtenHostRefusal(reaching, '127.0.0.1')).toBeUndefined();
    expect(writtenHostRefusal(reaching, '[::1]')).toBeUndefined();
    expect(
      writtenDialRefusal(egress, dial({ hostname: 'api.openheaders.io', proxyUrl: 'http://127.0.0.1:3128' })),
    ).toBeUndefined();
    expect(writtenHostRefusal(reaching, '169.254.169.254')?.kind).toBe('metadata');
    expect(writtenDialRefusal(egress, dial({ hostname: '127.0.0.1', proxyUrl: 'http://192.168.7.8:3128' }))?.kind).toBe(
      'private',
    );
  });

  it('a name that resolves to this machine is dialed; one that carries a metadata address beside it is not', async () => {
    const resolve = resolverOf({
      'home.openheaders.io': ['127.0.0.1', '::1'],
      'mixed.openheaders.io': ['127.0.0.1', '169.254.169.254'],
    });
    const { lookup } = dialLookupOptionsFor({}, reaching, resolve);
    expect(await ask(lookup, 'home.openheaders.io')).toBeNull();
    const refused = await ask(lookup, 'mixed.openheaders.io');
    expect(refused).toBeInstanceOf(EgressRefusedError);
    expect(refused).toMatchObject({ kind: 'metadata', address: '169.254.169.254' });
  });

  it('a pin, a proxy leg and the address for a dial with no lookup follow the same rule', async () => {
    const resolve = resolverOf({ 'home.openheaders.io': ['127.0.0.1'] });
    expect(await ask(dialLookupOptionsFor({ resolveToAddress: '127.0.0.1' }, reaching).lookup, 'x')).toBeNull();
    expect(
      await ask(dialLookupOptionsFor({ resolveToAddress: '169.254.169.254' }, reaching).lookup, 'x'),
    ).toBeInstanceOf(EgressRefusedError);
    expect(await ask(proxyLegLookupOptionsFor(egress, resolve).lookup, 'home.openheaders.io')).toBeNull();
    await expect(checkedDialAddress(reaching, '[::1]', undefined)).resolves.toBeUndefined();
    await expect(checkedDialAddress(reaching, 'home.openheaders.io', undefined, resolve)).resolves.toBe('127.0.0.1');
    await expect(checkedDialAddress(reaching, '169.254.169.254', undefined)).rejects.toBeInstanceOf(EgressRefusedError);
  });
});
