/**
 * `cdp-answers-storage` — the user's Debug mode answers kept in
 * `chrome.storage.session`: read once at start, written when they change,
 * and never written before they are read.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createSessionCdpAnswers } from '@/background/correlator-host/cdp-answers-storage';

const KEY = 'oh.cdpAnswers';

interface SessionMock {
  get: ReturnType<typeof vi.fn<(keys?: string | string[] | null) => Promise<Record<string, unknown>>>>;
  set: ReturnType<typeof vi.fn<(items: Record<string, unknown>) => Promise<void>>>;
}

let held: Record<string, unknown>;
let session: SessionMock;

beforeEach(() => {
  held = {};
  session = chrome.storage.session as unknown as SessionMock;
  session.get = vi.fn(async () => ({ ...held }));
  session.set = vi.fn(async (items: Record<string, unknown>) => {
    Object.assign(held, items);
  });
});

describe('createSessionCdpAnswers', () => {
  it('reads the kept answers once, and they are there when ready resolves', async () => {
    held[KEY] = { refused: { 5: ['first'], 6: ['other'] }, paused: 'active' };

    const answers = createSessionCdpAnswers();
    expect(answers.refusedSessions(5)).toEqual([]);
    await answers.ready;

    expect(answers.refusedSessions(5)).toEqual(['first']);
    expect(answers.refusedSessions(6)).toEqual(['other']);
    expect(answers.pausedScope()).toBe('active');
    expect(session.get).toHaveBeenCalledTimes(1);
    expect(session.set).not.toHaveBeenCalled();
  });

  it('a refusal and a pause are written as they are made', async () => {
    const answers = createSessionCdpAnswers();
    await answers.ready;

    answers.refuseSessions(5, ['first']);
    answers.refuseSessions(5, ['second']);
    answers.pauseScope('both');

    expect(held[KEY]).toEqual({ refused: { 5: ['first', 'second'] }, paused: 'both' });
  });

  it('a start with nothing kept and nothing to say writes nothing', async () => {
    const answers = createSessionCdpAnswers();
    answers.clear();
    answers.forgetTab(5);
    await answers.ready;
    answers.clear();
    answers.resumeScope();
    answers.forgetTab(6);

    expect(session.set).not.toHaveBeenCalled();
  });

  it('an equal write is skipped', async () => {
    const answers = createSessionCdpAnswers();
    await answers.ready;
    answers.refuseSessions(5, ['first']);
    answers.refuseSessions(5, ['first']);
    answers.pauseScope('active');
    answers.pauseScope('active');

    expect(session.set).toHaveBeenCalledTimes(2);
  });

  it('a clear before the read ends wins over what was kept, and is written', async () => {
    held[KEY] = { refused: { 5: ['first'] }, paused: 'active' };

    const answers = createSessionCdpAnswers();
    answers.clear();
    expect(session.set).not.toHaveBeenCalled();
    await answers.ready;

    expect(answers.refusedSessions(5)).toEqual([]);
    expect(answers.pausedScope()).toBeUndefined();
    expect(held[KEY]).toEqual({ refused: {} });
  });

  it('a tab forgotten before the read ends stays forgotten, and the other tabs’ answers are kept', async () => {
    held[KEY] = { refused: { 5: ['first'], 6: ['other'] } };

    const answers = createSessionCdpAnswers();
    answers.forgetTab(5);
    expect(session.set).not.toHaveBeenCalled();
    await answers.ready;

    expect(answers.refusedSessions(5)).toEqual([]);
    expect(answers.refusedSessions(6)).toEqual(['other']);
    expect(held[KEY]).toEqual({ refused: { 6: ['other'] } });
  });

  it('forgetTab and resumeScope write what is left', async () => {
    held[KEY] = { refused: { 5: ['first'], 6: ['other'] }, paused: 'both' };
    const answers = createSessionCdpAnswers();
    await answers.ready;

    answers.forgetTab(5);
    answers.resumeScope();

    expect(held[KEY]).toEqual({ refused: { 6: ['other'] } });
  });

  it('what is kept in a shape it does not know is left out', async () => {
    held[KEY] = { refused: { 5: 'first', x: ['a'], 6: [1, 2], 7: ['kept'] }, paused: 'everywhere' };

    const answers = createSessionCdpAnswers();
    await answers.ready;

    expect(answers.refusedSessions(5)).toEqual([]);
    expect(answers.refusedSessions(6)).toEqual([]);
    expect(answers.refusedSessions(7)).toEqual(['kept']);
    expect(answers.pausedScope()).toBeUndefined();
  });

  it('a pause of following is written as it is made, read by a woken background, and dropped when lifted', async () => {
    const answers = createSessionCdpAnswers();
    await answers.ready;
    answers.pauseFollow('on-1');
    expect(held[KEY]).toEqual({ refused: {}, pausedFollow: 'on-1' });

    const woken = createSessionCdpAnswers();
    await woken.ready;
    expect(woken.pausedFollow()).toBe('on-1');

    woken.resumeFollow();
    expect(woken.pausedFollow()).toBeUndefined();
    expect(held[KEY]).toEqual({ refused: {} });
  });

  it('a clear drops the pause of following with the rest', async () => {
    held[KEY] = { refused: { 5: ['first'] }, pausedFollow: 'on-1' };
    const answers = createSessionCdpAnswers();
    await answers.ready;

    answers.clear();
    expect(answers.pausedFollow()).toBeUndefined();
    expect(held[KEY]).toEqual({ refused: {} });
  });

  it('a pause of following kept in a shape it does not know is left out', async () => {
    held[KEY] = { refused: {}, pausedFollow: 7 };
    const answers = createSessionCdpAnswers();
    await answers.ready;

    expect(answers.pausedFollow()).toBeUndefined();
  });

  it('a read that fails leaves the answers in memory for this run', async () => {
    session.get = vi.fn(async () => {
      throw new Error('no storage');
    });

    const answers = createSessionCdpAnswers();
    await answers.ready;
    answers.refuseSessions(5, ['first']);

    expect(answers.refusedSessions(5)).toEqual(['first']);
  });
});
