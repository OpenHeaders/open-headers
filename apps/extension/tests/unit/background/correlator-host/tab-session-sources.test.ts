/**
 * `tab-session-sources` — a tab's sessions as more than one source names
 * them, fanned as one list when that list changes.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createTabSessionSources } from '@/background/correlator-host/tab-session-sources';

let onSessions: ReturnType<typeof vi.fn<(tabId: number, sessions: readonly string[]) => void>>;

beforeEach(() => {
  onSessions = vi.fn<(tabId: number, sessions: readonly string[]) => void>();
});

describe('createTabSessionSources', () => {
  it('a tab’s sessions are those of every source together', () => {
    const sources = createTabSessionSources(onSessions);
    const devtools = sources.source();
    const window = sources.source();

    devtools(5, ['devtools-a']);
    expect(onSessions).toHaveBeenLastCalledWith(5, ['devtools-a']);
    window(5, ['window-a']);
    expect(onSessions).toHaveBeenLastCalledWith(5, ['devtools-a', 'window-a']);
  });

  it('a source that lets go of a tab leaves the other source’s sessions', () => {
    const sources = createTabSessionSources(onSessions);
    const devtools = sources.source();
    const window = sources.source();
    devtools(5, ['devtools-a']);
    window(5, ['window-a']);

    devtools(5, []);
    expect(onSessions).toHaveBeenLastCalledWith(5, ['window-a']);
    window(5, []);
    expect(onSessions).toHaveBeenLastCalledWith(5, []);
  });

  it('what a source says replaces what it said, for that tab alone', () => {
    const sources = createTabSessionSources(onSessions);
    const devtools = sources.source();
    const window = sources.source();
    devtools(5, ['devtools-a']);
    window(6, ['window-a']);
    window(7, ['window-c']);

    window(6, ['window-b']);
    expect(onSessions).toHaveBeenLastCalledWith(6, ['window-b']);
    expect(onSessions).toHaveBeenCalledTimes(4);
    expect(onSessions.mock.calls.filter(([tabId]) => tabId === 5)).toEqual([[5, ['devtools-a']]]);
    expect(onSessions.mock.calls.filter(([tabId]) => tabId === 7)).toEqual([[7, ['window-c']]]);
  });

  it('says nothing when the tab’s whole list did not change', () => {
    const sources = createTabSessionSources(onSessions);
    const devtools = sources.source();
    const window = sources.source();
    devtools(5, ['devtools-a']);

    devtools(5, ['devtools-a']);
    window(5, []);
    window(7, []);
    expect(onSessions).toHaveBeenCalledTimes(1);
  });

  it('one session named by two sources is one session', () => {
    const sources = createTabSessionSources(onSessions);
    const devtools = sources.source();
    const window = sources.source();
    devtools(5, ['same']);

    window(5, ['same']);
    expect(onSessions).toHaveBeenCalledTimes(1);
    devtools(5, []);
    expect(onSessions).toHaveBeenCalledTimes(1);
    window(5, []);
    expect(onSessions).toHaveBeenLastCalledWith(5, []);
  });
});
