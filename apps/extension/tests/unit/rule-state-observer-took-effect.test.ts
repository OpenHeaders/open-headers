/**
 * Rule-state observer — which rules it tells of as coming into force: the
 * ones a copy kept by a site's service worker may be from before.
 */
import type { Rule } from '@openheaders/core/types';
import type { PausedUids } from '@openheaders/core/utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@utils/logger', () => ({
  logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const { tookEffectSpy } = vi.hoisted(() => ({ tookEffectSpy: vi.fn() }));
vi.mock('@/background/modules/net/cache-invalidator', () => ({ enqueueInvalidation: vi.fn() }));
vi.mock('@/background/modules/net/site-worker-copies', () => ({ noteRulesTakingEffect: tookEffectSpy }));

import {
  __resetSnapshotForTests,
  observeRuleState,
  seedFromWorkspaceSwitch,
} from '@/background/modules/rules/rule-state-observer';

function rule(uid: string, opts: { domain?: string; enabled?: boolean } = {}): Rule {
  return {
    uid,
    path: `rules/${uid}`,
    name: uid,
    type: 'block',
    enabled: opts.enabled ?? true,
    published: true,
    conditions: [{ uid: 'tcd00055', type: 'request-domains', values: [opts.domain ?? 'api.openheaders.io'] }],
    action: {},
  } as Rule;
}

const NO_MARKERS: PausedUids = new Set();
const told = (): string[][] => tookEffectSpy.mock.calls.map(([uids]) => uids);

beforeEach(() => {
  tookEffectSpy.mockReset();
  __resetSnapshotForTests();
  observeRuleState([rule('r1'), rule('off', { enabled: false })], NO_MARKERS, false);
});

describe('the rules told of as coming into force', () => {
  it('none at the first look after a start: nothing was seen to change', () => {
    expect(told()).toEqual([]);
  });

  it('a rule that is added, and not one added switched off', () => {
    observeRuleState(
      [rule('r1'), rule('off', { enabled: false }), rule('r2'), rule('r3', { enabled: false })],
      NO_MARKERS,
      false,
    );
    expect(told()).toEqual([['r2']]);
  });

  it('a rule switched on, by itself or by its folder’s pause lifted, or by the engine’s', () => {
    observeRuleState([rule('r1'), rule('off')], NO_MARKERS, false);
    observeRuleState([rule('r1'), rule('off')], new Set(['r1']), false);
    observeRuleState([rule('r1'), rule('off')], NO_MARKERS, false);
    observeRuleState([rule('r1'), rule('off')], NO_MARKERS, true);
    observeRuleState([rule('r1'), rule('off')], NO_MARKERS, false);
    expect(told()).toEqual([['off'], ['r1'], ['r1', 'off']]);
  });

  it('a rule in force that is given other sites', () => {
    observeRuleState(
      [rule('r1', { domain: 'cdn.openheaders.io' }), rule('off', { enabled: false })],
      NO_MARKERS,
      false,
    );
    expect(told()).toEqual([['r1']]);
  });

  it('not a rule that goes out of force, is deleted, or stays as it was', () => {
    observeRuleState([rule('r1'), rule('off', { enabled: false })], NO_MARKERS, false);
    observeRuleState([rule('r1', { enabled: false }), rule('off', { enabled: false })], NO_MARKERS, false);
    observeRuleState([], NO_MARKERS, false);
    expect(told()).toEqual([]);
  });

  it('every rule in force of a workspace that is switched to', () => {
    seedFromWorkspaceSwitch([rule('w1'), rule('w2', { enabled: false }), rule('w3')], NO_MARKERS, false);
    expect(told()).toEqual([['w1', 'w3']]);
  });
});
