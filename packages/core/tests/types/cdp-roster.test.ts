import { describe, expect, it } from 'vitest';
import {
  type CdpRosterTab,
  readCdpAttachingTabs,
  readCdpPausedRoster,
  readCdpPinnedTabs,
  readCdpRoster,
  readCdpTabStanding,
} from '../../src/types/cdp';

const tab: CdpRosterTab = {
  tabId: 7,
  windowId: 3,
  index: 2,
  title: 'Docs',
  url: 'https://openheaders.io/docs',
  pinned: true,
};

describe('readCdpRoster', () => {
  it('returns a well-formed roster verbatim', () => {
    expect(readCdpRoster({ tabs: [tab] })).toEqual([tab]);
  });

  it('carries when the debugger was asked onto a tab, where the background says', () => {
    const since = { ...tab, attachedAtMs: 1_796_890_227_537 };
    expect(readCdpRoster({ tabs: [since, { ...tab, tabId: 9 }] })).toEqual([since, { ...tab, tabId: 9 }]);
    expect(readCdpRoster({ tabs: [{ ...tab, attachedAtMs: 'now' }] })).toEqual([]);
  });

  it('returns [] for an absent context', () => {
    expect(readCdpRoster(undefined)).toEqual([]);
  });

  it('returns [] when the context has no tabs', () => {
    expect(readCdpRoster({ enabled: true })).toEqual([]);
  });

  it('returns [] for a malformed roster (defends a stale / partial payload)', () => {
    expect(readCdpRoster({ tabs: [{ tabId: '7', title: 'Docs' }] })).toEqual([]);
    expect(readCdpRoster({ tabs: 'not-an-array' })).toEqual([]);
  });
});

describe('readCdpPausedRoster', () => {
  it('reads the paused tabs, and none of the attached ones', () => {
    const attached: CdpRosterTab = { ...tab, tabId: 9, pinned: false };
    expect(readCdpPausedRoster({ tabs: [attached], pausedTabs: [tab] })).toEqual([tab]);
    expect(readCdpPausedRoster({ tabs: [attached] })).toEqual([]);
  });

  it('returns [] for absent / malformed payloads', () => {
    expect(readCdpPausedRoster(undefined)).toEqual([]);
    expect(readCdpPausedRoster({ pausedTabs: [7] })).toEqual([]);
    expect(readCdpPausedRoster({ pausedTabs: 'not-an-array' })).toEqual([]);
  });
});

describe('readCdpPinnedTabs', () => {
  it('reads a well-formed pinned-tab id list', () => {
    expect(readCdpPinnedTabs({ pinnedTabs: [4, 9] })).toEqual([4, 9]);
  });

  it('returns [] for absent / malformed payloads', () => {
    expect(readCdpPinnedTabs(undefined)).toEqual([]);
    expect(readCdpPinnedTabs({ enabled: false })).toEqual([]);
    expect(readCdpPinnedTabs({ pinnedTabs: ['4'] })).toEqual([]);
  });
});

describe('readCdpAttachingTabs', () => {
  it('reads the ids of the tabs on their way in', () => {
    expect(readCdpAttachingTabs({ attachingTabs: [4, 9] })).toEqual([4, 9]);
  });

  it('returns [] for absent / malformed payloads', () => {
    expect(readCdpAttachingTabs(undefined)).toEqual([]);
    expect(readCdpAttachingTabs({ enabled: true })).toEqual([]);
    expect(readCdpAttachingTabs({ attachingTabs: ['4'] })).toEqual([]);
  });
});

describe('readCdpTabStanding', () => {
  const other: CdpRosterTab = { ...tab, tabId: 9, pinned: false };

  it('is off where nothing was reported, and where the background says the switch is off', () => {
    expect(readCdpTabStanding(undefined, 7)).toBe('off');
    expect(readCdpTabStanding({ enabled: false, tabs: [], attachingTabs: [], pausedTabs: [] }, 7)).toBe('off');
  });

  it('names the list the tab is in: attached, on its way in, or paused', () => {
    expect(readCdpTabStanding({ enabled: true, tabs: [tab] }, 7)).toBe('attached');
    expect(readCdpTabStanding({ enabled: true, tabs: [other], attachingTabs: [7] }, 7)).toBe('attaching');
    expect(readCdpTabStanding({ enabled: true, tabs: [], pausedTabs: [tab] }, 7)).toBe('paused');
  });

  it('is out of scope only where Debug mode is on and the tab is in none of the lists', () => {
    expect(readCdpTabStanding({ enabled: true, tabs: [other], attachingTabs: [4], pausedTabs: [] }, 7)).toBe(
      'out-of-scope',
    );
    expect(readCdpTabStanding({ enabled: true, tabs: [] }, 7)).toBe('out-of-scope');
  });

  it('reads a report from a background that names no tabs on their way in as it always did', () => {
    expect(readCdpTabStanding({ tabs: [tab] }, 7)).toBe('attached');
    expect(readCdpTabStanding({ tabs: [] }, 7)).toBe('out-of-scope');
  });
});
