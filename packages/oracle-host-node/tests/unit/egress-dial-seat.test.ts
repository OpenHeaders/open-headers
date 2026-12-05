/**
 * The egress rule at the dial policy's seat: the lookup a dial must
 * use, the answer for a host as written, and the address for a dial
 * that takes no lookup — each over a resolver the case hands in, and
 * once over the runtime's own.
 */

import { isIP, type LookupFunction } from 'node:net';
import { describe, expect, it, vi } from 'vitest';
import {
  checkedDialAddress,
  dialLookupOptionsFor,
  localSocketRefusal,
  proxyLegLookupOptionsFor,
  writtenHostRefusal,
} from '../../src/live/dial-policy';
import {
  EMPTY_PRIVATE_ALLOW_LIST,
  type PrivateAllowList,
  parsePrivateAllowList,
} from '../../src/live/egress-rule/private-allow-list';
import { EgressRefusedError } from '../../src/live/egress-rule/refusal';
import { createEgressRule } from '../../src/live/egress-rule/rule';

function listOf(...entries: string[]): PrivateAllowList {
  const parsed = parsePrivateAllowList(entries);
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed.list;
}

const rule = createEgressRule(listOf('10.0.0.0/8'), () => []);

/** A resolver over a fixed table, in both of the runtime's callback
 *  shapes; a name outside the table fails as the runtime's does. */
function resolverOf(table: Record<string, string[]>) {
  return vi.fn<LookupFunction>((hostname, options, callback) => {
    const answers = table[hostname];
    if (answers === undefined) {
      callback(Object.assign(new Error(`getaddrinfo ENOTFOUND ${hostname}`), { code: 'ENOTFOUND' }), '');
      return;
    }
    if (options.all === true) {
      callback(
        null,
        answers.map((address) => ({ address, family: isIP(address) })),
      );
      return;
    }
    callback(null, answers[0] ?? '', isIP(answers[0] ?? ''));
  });
}

type Answer = [NodeJS.ErrnoException | null, ...unknown[]];

function ask(lookup: LookupFunction | undefined, hostname: string, all: boolean): Promise<Answer> {
  if (lookup === undefined) throw new Error('the seat handed no lookup');
  return new Promise((resolve) => {
    lookup(hostname, { all }, (...args) => resolve(args));
  });
}

function refusalOf(answer: Answer): EgressRefusedError {
  const [err] = answer;
  if (!(err instanceof EgressRefusedError)) throw new Error(`not a refusal: ${String(err)}`);
  return err;
}

describe('dialLookupOptionsFor — no rule', () => {
  it('is the pin’s bag, as ever: empty without a pin, the pinned lookup with one', async () => {
    expect(dialLookupOptionsFor({}, null)).toEqual({});
    const { lookup } = dialLookupOptionsFor({ resolveToAddress: '127.0.0.1' }, null);
    expect(await ask(lookup, 'api.openheaders.io', false)).toEqual([null, '127.0.0.1', 4]);
    expect(await ask(lookup, 'api.openheaders.io', true)).toEqual([null, [{ address: '127.0.0.1', family: 4 }]]);
  });
});

describe('dialLookupOptionsFor — under a rule', () => {
  it('hands on what the resolver answered when the rule lets every address through', async () => {
    const resolve = resolverOf({ 'api.openheaders.io': ['5.6.7.9', '2600::1'], 'lan.openheaders.io': ['10.1.2.3'] });
    const { lookup } = dialLookupOptionsFor({}, rule, resolve);
    expect(await ask(lookup, 'api.openheaders.io', true)).toEqual([
      null,
      [
        { address: '5.6.7.9', family: 4 },
        { address: '2600::1', family: 6 },
      ],
      undefined,
    ]);
    expect(await ask(lookup, 'api.openheaders.io', false)).toEqual([null, '5.6.7.9', 4]);
    expect(await ask(lookup, 'lan.openheaders.io', false)).toEqual([null, '10.1.2.3', 4]);
  });

  it('refuses a name when ANY of its addresses is refused, naming that address', async () => {
    const resolve = resolverOf({ 'mixed.openheaders.io': ['5.6.7.9', '169.254.169.254', '2600::1'] });
    const { lookup } = dialLookupOptionsFor({}, rule, resolve);
    const answer = await ask(lookup, 'mixed.openheaders.io', true);
    expect(refusalOf(answer).kind).toBe('metadata');
    expect(refusalOf(answer).address).toBe('169.254.169.254');
    expect(answer[1]).toBe('');
  });

  it.each([
    ['home.openheaders.io', '127.0.0.1', 'own-machine'],
    ['six.openheaders.io', '::1', 'own-machine'],
    ['mapped.openheaders.io', '::ffff:127.0.0.1', 'own-machine'],
    ['meta.openheaders.io', 'fd00:ec2::254', 'metadata'],
    ['lan.openheaders.io', '192.168.7.21', 'private'],
  ] as const)('refuses %s, which resolves to %s, as %s', async (hostname, resolved, kind) => {
    const { lookup } = dialLookupOptionsFor({}, rule, resolverOf({ [hostname]: [resolved] }));
    const refusal = refusalOf(await ask(lookup, hostname, false));
    expect(refusal.kind).toBe(kind);
    expect(refusal.address).toBe(resolved);
  });

  it('hands on the resolver’s own failure', async () => {
    const { lookup } = dialLookupOptionsFor({}, rule, resolverOf({}));
    const [err] = await ask(lookup, 'nowhere.openheaders.io', true);
    expect(err?.code).toBe('ENOTFOUND');
  });

  it('answers a pin the rule lets through, and never asks the resolver', async () => {
    const resolve = resolverOf({ 'api.openheaders.io': ['127.0.0.1'] });
    const { lookup } = dialLookupOptionsFor({ resolveToAddress: '10.1.2.3' }, rule, resolve);
    expect(await ask(lookup, 'api.openheaders.io', false)).toEqual([null, '10.1.2.3', 4]);
    expect(await ask(lookup, 'api.openheaders.io', true)).toEqual([null, [{ address: '10.1.2.3', family: 4 }]]);
    expect(resolve).not.toHaveBeenCalled();
  });

  it('refuses a pin the rule refuses, whatever the name resolves to', async () => {
    const resolve = resolverOf({ 'api.openheaders.io': ['5.6.7.9'] });
    const { lookup } = dialLookupOptionsFor({ resolveToAddress: '127.0.0.1' }, rule, resolve);
    const refusal = refusalOf(await ask(lookup, 'api.openheaders.io', true));
    expect(refusal.kind).toBe('own-machine');
    expect(refusal.address).toBe('127.0.0.1');
    expect(resolve).not.toHaveBeenCalled();
  });

  it('checks what the runtime’s own resolver answers when handed none', async () => {
    const { lookup } = dialLookupOptionsFor({}, createEgressRule(EMPTY_PRIVATE_ALLOW_LIST));
    const refusal = refusalOf(await ask(lookup, 'localhost', true));
    expect(refusal.kind).toBe('own-machine');
    expect(['127.0.0.1', '::1']).toContain(refusal.address);
  });
});

describe('proxyLegLookupOptionsFor', () => {
  const resolve = resolverOf({ 'proxy.openheaders.io': ['192.168.7.21'], 'edge.openheaders.io': ['5.6.7.9'] });

  it('hands no lookup under no rule, and none for the operator’s own proxy', () => {
    expect(proxyLegLookupOptionsFor(null, resolve)).toEqual({});
    expect(proxyLegLookupOptionsFor({ rule, proxyNamedByRequest: false }, resolve)).toEqual({});
  });

  it('checks the leg of a proxy the request named', async () => {
    const { lookup } = proxyLegLookupOptionsFor({ rule, proxyNamedByRequest: true }, resolve);
    expect(refusalOf(await ask(lookup, 'proxy.openheaders.io', true)).kind).toBe('private');
    expect(await ask(lookup, 'edge.openheaders.io', false)).toEqual([null, '5.6.7.9', 4]);
  });
});

describe('writtenHostRefusal', () => {
  it.each([
    ['127.0.0.1', 'own-machine', '127.0.0.1'],
    ['[::1]', 'own-machine', '::1'],
    ['[::ffff:7f00:1]', 'own-machine', '::ffff:7f00:1'],
    ['169.254.169.254', 'metadata', '169.254.169.254'],
    ['[fd00:ec2::254]', 'metadata', 'fd00:ec2::254'],
    ['192.168.7.21', 'private', '192.168.7.21'],
  ] as const)('refuses the host %s as %s', (hostname, kind, address) => {
    const refusal = writtenHostRefusal(rule, hostname);
    expect(refusal?.kind).toBe(kind);
    expect(refusal?.address).toBe(address);
  });

  it.each(['5.6.7.9', '[2600::1]', '10.1.2.3', 'api.openheaders.io', 'localhost'])(
    'has no refusal for the host %s: let through, or a name the lookup checks',
    (hostname) => {
      expect(writtenHostRefusal(rule, hostname)).toBeUndefined();
    },
  );
});

describe('localSocketRefusal', () => {
  it('is this machine, whatever the path', () => {
    const refusal = localSocketRefusal('/var/run/service.sock');
    expect(refusal.kind).toBe('own-machine');
    expect(refusal.address).toBe('/var/run/service.sock');
  });
});

describe('checkedDialAddress', () => {
  it('resolves a name here and hands over the first address, every answer checked', async () => {
    const resolve = resolverOf({ 'api.openheaders.io': ['2600::1', '5.6.7.9'] });
    expect(await checkedDialAddress(rule, 'api.openheaders.io', undefined, resolve)).toBe('2600::1');
    expect(resolve).toHaveBeenCalledWith('api.openheaders.io', { all: true }, expect.any(Function));
  });

  it('rejects with the refusal when any answer is refused', async () => {
    const resolve = resolverOf({ 'mixed.openheaders.io': ['5.6.7.9', '127.0.0.1'] });
    await expect(checkedDialAddress(rule, 'mixed.openheaders.io', undefined, resolve)).rejects.toMatchObject({
      kind: 'own-machine',
      address: '127.0.0.1',
    });
  });

  it('hands over a pin the rule lets through and rejects one it refuses, the resolver not asked', async () => {
    const resolve = resolverOf({});
    expect(await checkedDialAddress(rule, 'api.openheaders.io', '10.1.2.3', resolve)).toBe('10.1.2.3');
    expect(await checkedDialAddress(rule, '5.6.7.9', '10.1.2.3', resolve)).toBe('10.1.2.3');
    await expect(checkedDialAddress(rule, 'api.openheaders.io', '169.254.169.254', resolve)).rejects.toMatchObject({
      kind: 'metadata',
    });
    expect(resolve).not.toHaveBeenCalled();
  });

  it('hands over nothing for a host written as a number the rule lets through, and rejects one it refuses', async () => {
    const resolve = resolverOf({});
    expect(await checkedDialAddress(rule, '5.6.7.9', undefined, resolve)).toBeUndefined();
    expect(await checkedDialAddress(rule, '[2600::1]', undefined, resolve)).toBeUndefined();
    await expect(checkedDialAddress(rule, '[::1]', undefined, resolve)).rejects.toMatchObject({
      kind: 'own-machine',
      address: '::1',
    });
    expect(resolve).not.toHaveBeenCalled();
  });

  it('rejects with the resolver’s failure, and with a not-found for a name that resolved to nothing', async () => {
    await expect(checkedDialAddress(rule, 'nowhere.openheaders.io', undefined, resolverOf({}))).rejects.toMatchObject({
      code: 'ENOTFOUND',
    });
    const empty = resolverOf({ 'empty.openheaders.io': [] });
    await expect(checkedDialAddress(rule, 'empty.openheaders.io', undefined, empty)).rejects.toMatchObject({
      code: 'ENOTFOUND',
    });
  });
});
