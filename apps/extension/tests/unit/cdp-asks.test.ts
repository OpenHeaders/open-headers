/**
 * `cdp-asks` — who asks for a tab to be debugged and what the user
 * answered: the pure derivation under the attach reconciler.
 */

import type { CdpScopeMode } from '@openheaders/core/types';
import { describe, expect, it } from 'vitest';

import { asksFor, type CdpAskInputs, createMemoryCdpAnswers, isAsked } from '@/background/correlator-host/cdp-asks';

function inputs(over: Partial<CdpAskInputs> = {}): CdpAskInputs {
  return { scopeMode: 'devtools', sessions: new Map(), pinned: new Set(), activeTab: null, ...over };
}

describe('asksFor', () => {
  it('nobody asks for a tab no input names', () => {
    const answers = createMemoryCdpAnswers();
    expect(asksFor(5, inputs(), answers)).toEqual([]);
    expect(isAsked(5, inputs(), answers)).toBe(false);
  });

  it.each<[CdpScopeMode, boolean]>([
    ['devtools', true],
    ['both', true],
    ['active', false],
  ])('scope %s: an open DevTools session asks — %s', (scopeMode, asked) => {
    const given = inputs({ scopeMode, sessions: new Map([[5, ['first']]]) });
    const answers = createMemoryCdpAnswers();
    expect(asksFor(5, given, answers)).toEqual(asked ? [{ kind: 'devtools', sessions: ['first'] }] : []);
    expect(isAsked(5, given, answers)).toBe(asked);
  });

  it.each<[CdpScopeMode, boolean]>([
    ['active', true],
    ['both', true],
    ['devtools', false],
  ])('scope %s: the active tab is asked for — %s', (scopeMode, asked) => {
    const given = inputs({ scopeMode, activeTab: 5 });
    const answers = createMemoryCdpAnswers();
    expect(asksFor(5, given, answers)).toEqual(asked ? [{ kind: 'active', scopeMode }] : []);
    expect(isAsked(6, given, answers)).toBe(false);
  });

  it('a pin asks under every scope', () => {
    for (const scopeMode of ['devtools', 'active', 'both'] as const) {
      expect(asksFor(5, inputs({ scopeMode, pinned: new Set([5]) }), createMemoryCdpAnswers())).toEqual([
        { kind: 'pin' },
      ]);
    }
  });

  it('every ask standing for the tab is listed', () => {
    const given = inputs({
      scopeMode: 'both',
      sessions: new Map([[5, ['first']]]),
      pinned: new Set([5]),
      activeTab: 5,
    });
    expect(asksFor(5, given, createMemoryCdpAnswers())).toEqual([
      { kind: 'devtools', sessions: ['first'] },
      { kind: 'pin' },
      { kind: 'active', scopeMode: 'both' },
    ]);
  });

  it('a refused session no longer asks; a session not refused does, and names every live one', () => {
    const answers = createMemoryCdpAnswers();
    answers.refuseSessions(5, ['first']);
    expect(isAsked(5, inputs({ sessions: new Map([[5, ['first']]]) }), answers)).toBe(false);

    const reopened = inputs({ sessions: new Map([[5, ['first', 'second']]]) });
    expect(asksFor(5, reopened, answers)).toEqual([{ kind: 'devtools', sessions: ['first', 'second'] }]);
  });

  it('a refusal is the tab’s own: the same token on another tab still asks', () => {
    const answers = createMemoryCdpAnswers();
    answers.refuseSessions(5, ['first']);
    expect(isAsked(6, inputs({ sessions: new Map([[6, ['first']]]) }), answers)).toBe(true);
  });

  it('a paused scope silences the active ask for every tab, under that scope alone', () => {
    const answers = createMemoryCdpAnswers();
    answers.pauseScope('active');
    expect(isAsked(5, inputs({ scopeMode: 'active', activeTab: 5 }), answers)).toBe(false);
    expect(isAsked(6, inputs({ scopeMode: 'active', activeTab: 6 }), answers)).toBe(false);
    expect(isAsked(5, inputs({ scopeMode: 'both', activeTab: 5 }), answers)).toBe(true);
  });

  it('a pin is not silenced by any answer', () => {
    const answers = createMemoryCdpAnswers();
    answers.refuseSessions(5, ['first']);
    answers.pauseScope('both');
    const given = inputs({
      scopeMode: 'both',
      sessions: new Map([[5, ['first']]]),
      pinned: new Set([5]),
      activeTab: 5,
    });
    expect(asksFor(5, given, answers)).toEqual([{ kind: 'pin' }]);
  });
});

describe('createMemoryCdpAnswers', () => {
  it('refusals add up per tab, without repeats', () => {
    const answers = createMemoryCdpAnswers();
    answers.refuseSessions(5, ['a']);
    answers.refuseSessions(5, ['b']);
    expect(answers.refusedSessions(5)).toEqual(['a', 'b']);
    answers.refuseSessions(5, ['a', 'b']);
    expect(answers.refusedSessions(5)).toEqual(['a', 'b']);
    expect(answers.refusedSessions(6)).toEqual([]);
  });

  it('forgetTab drops one tab’s refusals; clear drops everything', () => {
    const answers = createMemoryCdpAnswers();
    answers.refuseSessions(5, ['a']);
    answers.refuseSessions(6, ['b']);
    answers.pauseScope('active');

    answers.forgetTab(5);
    expect(answers.refusedSessions(5)).toEqual([]);
    expect(answers.refusedSessions(6)).toEqual(['b']);
    expect(answers.pausedScope()).toBe('active');

    answers.clear();
    expect(answers.refusedSessions(6)).toEqual([]);
    expect(answers.pausedScope()).toBeUndefined();
  });

  it('resumeScope lifts the pause', () => {
    const answers = createMemoryCdpAnswers();
    answers.pauseScope('both');
    answers.resumeScope();
    expect(answers.pausedScope()).toBeUndefined();
  });
});
