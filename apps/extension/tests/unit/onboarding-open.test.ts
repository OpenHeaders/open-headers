/**
 * The onboarding page opens once, for a person who has just added the
 * extension themselves.
 *
 * Pins:
 *   - only a new install opens it: an update, a browser update and a
 *     shared-module update open nothing;
 *   - a build loaded from a folder and one put there by an
 *     administrator's policy open nothing; a store install, a sideload
 *     and a browser that cannot say how the extension arrived open it;
 *   - what is opened is the extension's own `onboarding.html`, in a tab;
 *   - asked for again, the tab that already shows the page is brought to
 *     the front with its window and no second one is opened; with none
 *     open, or in a browser that will not list its own pages, one is.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

const { created, getSelf, query, opened, activated, focused } = vi.hoisted(() => ({
  created: vi.fn(async () => undefined),
  getSelf: vi.fn(),
  query: vi.fn(),
  opened: vi.fn(async () => undefined),
  activated: vi.fn(async () => undefined),
  focused: vi.fn(),
}));

const PAGE = 'chrome-extension://openheaders/onboarding.html';

vi.mock('@utils/browser-api', () => ({
  runtime: { getURL: (path: string) => `chrome-extension://openheaders/${path}` },
  tabs: { create: created },
}));
vi.mock('@utils/logger', () => ({ logger: { info: vi.fn() } }));
vi.mock('@/types/browser', () => ({
  getBrowserAPI: () => ({
    management: { getSelf },
    runtime: { getURL: (path: string) => `chrome-extension://openheaders/${path}` },
    tabs: { query, create: opened, update: activated },
    windows: { update: focused },
  }),
}));

import { openOnboardingAtInstall, opensOnboarding, showOnboardingPage } from '@/background/modules/onboarding-open';

const installed = (reason: chrome.runtime.InstalledDetails['reason']): chrome.runtime.InstalledDetails => ({ reason });

beforeEach(() => {
  created.mockClear();
  getSelf.mockReset();
  query.mockReset();
  opened.mockClear();
  activated.mockClear();
  focused.mockReset();
  focused.mockResolvedValue(undefined);
});

describe('which arrivals open the onboarding page', () => {
  it.each([
    ['install', 'normal', true],
    ['install', 'sideload', true],
    ['install', 'other', true],
    ['install', null, true],
    ['install', 'development', false],
    ['install', 'admin', false],
    ['update', 'normal', false],
    ['chrome_update', 'normal', false],
    ['shared_module_update', 'normal', false],
  ] as const)('%s, arrived as %s: %s', (reason, installType, opens) => {
    expect(opensOnboarding(reason, installType)).toBe(opens);
  });
});

describe('the page opened at a new install', () => {
  it('is the extension’s own onboarding page, in a tab', async () => {
    getSelf.mockResolvedValue({ installType: 'normal' });
    await openOnboardingAtInstall(installed('install'));
    expect(created).toHaveBeenCalledTimes(1);
    expect(created).toHaveBeenCalledWith({ url: 'chrome-extension://openheaders/onboarding.html' });
  });

  it('is opened where the browser cannot say how the extension arrived', async () => {
    getSelf.mockRejectedValue(new Error('no management API'));
    await openOnboardingAtInstall(installed('install'));
    expect(created).toHaveBeenCalledTimes(1);
  });

  it('is not opened for a build loaded from a folder, nor at an update', async () => {
    getSelf.mockResolvedValue({ installType: 'development' });
    await openOnboardingAtInstall(installed('install'));
    getSelf.mockResolvedValue({ installType: 'normal' });
    await openOnboardingAtInstall(installed('update'));
    expect(created).not.toHaveBeenCalled();
  });
});

describe('the page asked for again', () => {
  it('is opened in a tab where none shows it', async () => {
    query.mockResolvedValue([]);
    await showOnboardingPage();
    expect(query).toHaveBeenCalledWith({ url: PAGE });
    expect(opened.mock.calls).toEqual([[{ url: PAGE }]]);
    expect(activated).not.toHaveBeenCalled();
  });

  it('is brought to the front, with its window, where a tab already shows it', async () => {
    query.mockResolvedValue([{ id: 195, windowId: 7 }]);
    await showOnboardingPage();
    expect(activated.mock.calls).toEqual([[195, { active: true }]]);
    expect(focused.mock.calls).toEqual([[7, { focused: true }]]);
    expect(opened).not.toHaveBeenCalled();
  });

  it('stays in front of its window where the browser will not bring the window forward', async () => {
    query.mockResolvedValue([{ id: 195, windowId: 7 }]);
    focused.mockRejectedValue(new Error('No window with id 7'));
    await expect(showOnboardingPage()).resolves.toBeUndefined();
    expect(activated).toHaveBeenCalledTimes(1);
    expect(opened).not.toHaveBeenCalled();
  });

  it('is opened in a tab where the browser will not list its own pages', async () => {
    query.mockRejectedValue(new Error('Invalid url pattern'));
    await showOnboardingPage();
    expect(opened.mock.calls).toEqual([[{ url: PAGE }]]);
  });
});
