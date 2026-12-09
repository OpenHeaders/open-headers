/**
 * The egress rule as a value — what it refuses of a written address,
 * what the administrator's list lets through, its mark — and the one
 * error a refused dial is known by.
 */

import { describe, expect, it, vi } from 'vitest';
import { type AddressBytes, parseAddress } from '../../src/live/egress-rule/ip-range';
import {
  EMPTY_PRIVATE_ALLOW_LIST,
  type PrivateAllowList,
  parsePrivateAllowList,
} from '../../src/live/egress-rule/private-allow-list';
import { EGRESS_REFUSED_CODE, EgressRefusedError, egressRefusalOf } from '../../src/live/egress-rule/refusal';
import { createEgressRule } from '../../src/live/egress-rule/rule';

function address(text: string): AddressBytes {
  const parsed = parseAddress(text);
  if (parsed === undefined) throw new Error(`not an address: ${text}`);
  return parsed;
}

function listOf(...entries: string[]): PrivateAllowList {
  const parsed = parsePrivateAllowList(entries);
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed.list;
}

const OWN = [address('192.168.7.20'), address('5.6.7.8'), address('fd26:7584:fd45::2')];
const ownAddresses = (): readonly AddressBytes[] => OWN;

describe('createEgressRule — an empty list', () => {
  const rule = createEgressRule(EMPTY_PRIVATE_ALLOW_LIST, ownAddresses);

  it.each([
    ['127.0.0.1', 'own-machine'],
    ['127.9.9.9', 'own-machine'],
    ['0.0.0.0', 'own-machine'],
    ['::1', 'own-machine'],
    ['::', 'own-machine'],
    ['::ffff:127.0.0.1', 'own-machine'],
    ['64:ff9b::7f00:1', 'own-machine'],
    ['192.168.7.20', 'own-machine'],
    ['5.6.7.8', 'own-machine'],
    ['fd26:7584:fd45::2', 'own-machine'],
    ['169.254.169.254', 'metadata'],
    ['fe80::1', 'metadata'],
    ['fe80::1%en0', 'metadata'],
    ['100.100.100.200', 'metadata'],
    ['fd00:ec2::254', 'metadata'],
    ['10.1.2.3', 'private'],
    ['172.16.0.1', 'private'],
    ['192.168.7.21', 'private'],
    ['100.64.0.1', 'private'],
    ['fc00::1', 'private'],
    ['::ffff:10.1.2.3', 'private'],
    ['64:ff9b::a01:203', 'private'],
  ] as const)('refuses %s as %s', (written, kind) => {
    expect(rule.refusalFor(written)).toBe(kind);
  });

  it.each(['5.6.7.9', '2600::1', '64:ff9b::506:709', '172.32.0.1'])('lets the public address %s through', (written) => {
    expect(rule.refusalFor(written)).toBeUndefined();
  });

  it.each(['api.openheaders.io', 'localhost', '', '[::1]', '127.0.0.1:80', '0x7f000001'])(
    'does not answer for %j, a text that is no address',
    (written) => {
      expect(rule.refusalFor(written)).toBeUndefined();
    },
  );
});

describe('createEgressRule — the administrator’s list', () => {
  const rule = createEgressRule(listOf('10.0.0.0/8', '192.168.0.0/16', 'fc00::/7', '100.64.0.0/10'), ownAddresses);

  it('lets a listed private address through, and its mapped and translated forms', () => {
    expect(rule.refusalFor('10.1.2.3')).toBeUndefined();
    expect(rule.refusalFor('::ffff:10.1.2.3')).toBeUndefined();
    expect(rule.refusalFor('64:ff9b::a01:203')).toBeUndefined();
    expect(rule.refusalFor('192.168.7.21')).toBeUndefined();
    expect(rule.refusalFor('fc00::1')).toBeUndefined();
  });

  it('still refuses a private address the list does not hold', () => {
    expect(rule.refusalFor('172.16.0.1')).toBe('private');
  });

  it('still refuses this machine’s own address inside a listed range', () => {
    expect(rule.refusalFor('192.168.7.20')).toBe('own-machine');
    expect(rule.refusalFor('fd26:7584:fd45::2')).toBe('own-machine');
  });

  it('still refuses a metadata address inside a listed range', () => {
    expect(rule.refusalFor('fd00:ec2::254')).toBe('metadata');
    expect(rule.refusalFor('fd00:ec2::23')).toBe('metadata');
    expect(rule.refusalFor('100.100.100.200')).toBe('metadata');
  });
});

describe('createEgressRule — the machine’s own addresses', () => {
  it('asks its reader at every question, so an interface that came up is this machine at once', () => {
    let own: AddressBytes[] = [];
    const reader = vi.fn(() => own);
    const rule = createEgressRule(listOf('192.168.0.0/16'), reader);
    expect(rule.refusalFor('192.168.7.20')).toBeUndefined();
    own = [address('192.168.7.20')];
    expect(rule.refusalFor('192.168.7.20')).toBe('own-machine');
    expect(reader).toHaveBeenCalledTimes(2);
  });

  it('reads the machine it runs on when handed no reader', () => {
    const rule = createEgressRule(EMPTY_PRIVATE_ALLOW_LIST);
    expect(rule.refusalFor('127.0.0.1')).toBe('own-machine');
    expect(rule.refusalFor('5.6.7.9')).toBeUndefined();
  });
});

describe('createEgressRule — the mark', () => {
  it('is the same for two rules made from the same ranges, however they were written', () => {
    const one = createEgressRule(listOf('10.0.0.0/8', '192.168.0.0/16'), ownAddresses);
    const other = createEgressRule(listOf(' 10.0.0.0/8', '192.168.0.0/16 '), () => []);
    expect(one.mark).toBe(other.mark);
  });

  it('differs between two lists, and is a mark for the empty list too', () => {
    const empty = createEgressRule(EMPTY_PRIVATE_ALLOW_LIST, ownAddresses);
    const ten = createEgressRule(listOf('10.0.0.0/8'), ownAddresses);
    const wider = createEgressRule(listOf('10.0.0.0/8', '172.16.0.0/12'), ownAddresses);
    expect(empty.mark).toMatch(/^[0-9a-f]{16}$/);
    expect(new Set([empty.mark, ten.mark, wider.mark]).size).toBe(3);
  });
});

describe('EgressRefusedError', () => {
  it('carries the code, the kind and the address, and one sentence a kind naming the address', () => {
    const sentences = (['own-machine', 'metadata', 'private'] as const).map((kind) => {
      const refusal = new EgressRefusedError(kind, '10.1.2.3');
      expect(refusal.code).toBe(EGRESS_REFUSED_CODE);
      expect(refusal.kind).toBe(kind);
      expect(refusal.address).toBe('10.1.2.3');
      expect(refusal.name).toBe('EgressRefusedError');
      expect(refusal.message).toContain('10.1.2.3');
      return refusal.message;
    });
    expect(new Set(sentences).size).toBe(3);
  });

  it('is found anywhere on a cause chain, and nothing else is taken for one', () => {
    const refusal = new EgressRefusedError('metadata', '169.254.169.254');
    const wrapped = new TypeError('fetch failed', { cause: new Error('connect', { cause: refusal }) });
    expect(egressRefusalOf(refusal)).toBe(refusal);
    expect(egressRefusalOf(wrapped)).toBe(refusal);
    expect(egressRefusalOf(new Error('refused'))).toBeUndefined();
    expect(egressRefusalOf(Object.assign(new Error('lookalike'), { code: EGRESS_REFUSED_CODE }))).toBeUndefined();
    expect(egressRefusalOf(undefined)).toBeUndefined();
    expect(egressRefusalOf('OH_ERR_EGRESS_REFUSED')).toBeUndefined();
  });
});
