/**
 * `cdp-asks` — who asks for a tab to be debugged and what the user
 * answered: the pure derivation under the attach reconciler.
 */

import type { CdpScopeMode } from '@openheaders/core/types';
import { describe, expect, it } from 'vitest';

import {
  asksFor,
  type CdpAskInputs,
  createMemoryCdpAnswers,
  isAsked,
  isPaused,
  pausedTabs,
} from '@/background/correlator-host/cdp-asks';

function inputs(over: Partial<CdpAskInputs> = {}): CdpAskInputs {
  return { scopeMode: 'devtools', sessions: new Map(), pinned: new Set(), activeTab: null, followed: null, ...over };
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

describe('isPaused', () => {
  it('a tab whose every DevTools session was refused is paused', () => {
    const answers = createMemoryCdpAnswers();
    answers.refuseSessions(5, ['first']);
    expect(isPaused(5, inputs({ sessions: new Map([[5, ['first']]]) }), answers)).toBe(true);
  });

  it('a tab with a session not refused is asked for, so it is not paused', () => {
    const answers = createMemoryCdpAnswers();
    answers.refuseSessions(5, ['first']);
    expect(isPaused(5, inputs({ sessions: new Map([[5, ['first', 'second']]]) }), answers)).toBe(false);
  });

  it('a tab no input names is not paused, whatever was refused for it', () => {
    const answers = createMemoryCdpAnswers();
    answers.refuseSessions(5, ['first']);
    answers.pauseScope('active');
    expect(isPaused(5, inputs(), answers)).toBe(false);
    expect(isPaused(5, inputs({ scopeMode: 'active', activeTab: 6 }), answers)).toBe(false);
  });

  it('a scope that does not ask by DevTools pauses no tab for its refused sessions', () => {
    const answers = createMemoryCdpAnswers();
    answers.refuseSessions(5, ['first']);
    expect(isPaused(5, inputs({ scopeMode: 'active', sessions: new Map([[5, ['first']]]) }), answers)).toBe(false);
  });

  it('a paused scope pauses the tab it reaches, under that scope alone', () => {
    const answers = createMemoryCdpAnswers();
    answers.pauseScope('active');
    expect(isPaused(5, inputs({ scopeMode: 'active', activeTab: 5 }), answers)).toBe(true);
    expect(isPaused(5, inputs({ scopeMode: 'both', activeTab: 5 }), answers)).toBe(false);
    expect(isPaused(5, inputs({ scopeMode: 'devtools', activeTab: 5 }), answers)).toBe(false);
  });

  it('a pinned tab is asked for, so no answer pauses it', () => {
    const answers = createMemoryCdpAnswers();
    answers.refuseSessions(5, ['first']);
    answers.pauseScope('both');
    const given = inputs({
      scopeMode: 'both',
      sessions: new Map([[5, ['first']]]),
      pinned: new Set([5]),
      activeTab: 5,
    });
    expect(isPaused(5, given, answers)).toBe(false);
  });

  it('both scope: one standing ask is enough — a refused DevTools tab the scope still reaches is not paused', () => {
    const answers = createMemoryCdpAnswers();
    answers.refuseSessions(5, ['first']);
    const given = inputs({ scopeMode: 'both', sessions: new Map([[5, ['first']]]), activeTab: 5 });
    expect(isPaused(5, given, answers)).toBe(false);
  });
});

describe('pausedTabs', () => {
  it('lists every paused tab among the tabs an input names, each once', () => {
    const answers = createMemoryCdpAnswers();
    answers.refuseSessions(5, ['first']);
    answers.refuseSessions(6, ['other']);
    answers.pauseScope('both');
    const given = inputs({
      scopeMode: 'both',
      sessions: new Map([
        [5, ['first']],
        [6, ['other', 'new']],
        [7, ['seven']],
      ]),
      pinned: new Set([8]),
      activeTab: 5,
    });
    expect(pausedTabs(given, answers)).toEqual([5]);

    answers.refuseSessions(6, ['new']);
    expect(pausedTabs(given, answers).sort()).toEqual([5, 6]);
  });

  it('the tab a paused scope reaches is listed with no DevTools on it', () => {
    const answers = createMemoryCdpAnswers();
    answers.pauseScope('active');
    expect(pausedTabs(inputs({ scopeMode: 'active', activeTab: 9 }), answers)).toEqual([9]);
    expect(pausedTabs(inputs({ scopeMode: 'active', activeTab: null }), answers)).toEqual([]);
  });
});

describe('a following Inspect window’s ask', () => {
  const held = (tabId: number, turnOn = 'on-1') => ({ tabId, turnOn });

  it.each<[CdpScopeMode, boolean]>([
    ['devtools', true],
    ['both', true],
    ['active', false],
  ])('scope %s: the tab the window holds is asked for — %s', (scopeMode, asked) => {
    const given = inputs({ scopeMode, followed: held(5) });
    const answers = createMemoryCdpAnswers();
    expect(asksFor(5, given, answers)).toEqual(asked ? [{ kind: 'follow', turnOn: 'on-1' }] : []);
    expect(isAsked(5, given, answers)).toBe(asked);
    expect(isAsked(6, given, answers)).toBe(false);
  });

  it('paused, it asks for no tab the window moves to, under that turn-on alone', () => {
    const answers = createMemoryCdpAnswers();
    answers.pauseFollow('on-1');
    expect(isAsked(5, inputs({ followed: held(5) }), answers)).toBe(false);
    expect(isAsked(6, inputs({ followed: held(6) }), answers)).toBe(false);
    expect(isAsked(5, inputs({ followed: held(5, 'on-2') }), answers)).toBe(true);
  });

  it('is listed with the tab’s other asks', () => {
    const given = inputs({ sessions: new Map([[5, ['first']]]), followed: held(5) });
    expect(asksFor(5, given, createMemoryCdpAnswers())).toEqual([
      { kind: 'devtools', sessions: ['first'] },
      { kind: 'follow', turnOn: 'on-1' },
    ]);
  });

  it('paused, the tab the window holds is paused, and no other', () => {
    const answers = createMemoryCdpAnswers();
    answers.pauseFollow('on-1');
    const given = inputs({ followed: held(5) });
    expect(isPaused(5, given, answers)).toBe(true);
    expect(isPaused(6, given, answers)).toBe(false);
    expect(pausedTabs(given, answers)).toEqual([5]);
    expect(pausedTabs(inputs(), answers)).toEqual([]);
  });

  it('a scope that does not ask by DevTools pauses no tab for it', () => {
    const answers = createMemoryCdpAnswers();
    answers.pauseFollow('on-1');
    expect(isPaused(5, inputs({ scopeMode: 'active', followed: held(5) }), answers)).toBe(false);
  });

  it('paused, a tab another ask still stands for is not paused', () => {
    const answers = createMemoryCdpAnswers();
    answers.pauseFollow('on-1');
    const given = inputs({ sessions: new Map([[5, ['first']]]), followed: held(5) });
    expect(isPaused(5, given, answers)).toBe(false);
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

  it('resumeFollow lifts the pause of following, and clear drops it', () => {
    const answers = createMemoryCdpAnswers();
    answers.pauseFollow('on-1');
    expect(answers.pausedFollow()).toBe('on-1');
    answers.resumeFollow();
    expect(answers.pausedFollow()).toBeUndefined();

    answers.pauseFollow('on-2');
    answers.clear();
    expect(answers.pausedFollow()).toBeUndefined();
  });

  it('resumeScope lifts the pause', () => {
    const answers = createMemoryCdpAnswers();
    answers.pauseScope('both');
    answers.resumeScope();
    expect(answers.pausedScope()).toBeUndefined();
  });
});
