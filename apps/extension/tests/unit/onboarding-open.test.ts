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
 *   - what is opened is the extension's own `onboarding.html`, in a tab.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

const { created, getSelf } = vi.hoisted(() => ({
  created: vi.fn(async () => undefined),
  getSelf: vi.fn(),
}));

vi.mock('@utils/browser-api', () => ({
  runtime: { getURL: (path: string) => `chrome-extension://openheaders/${path}` },
  tabs: { create: created },
}));
vi.mock('@utils/logger', () => ({ logger: { info: vi.fn() } }));
vi.mock('@/types/browser', () => ({ getBrowserAPI: () => ({ management: { getSelf } }) }));

import { openOnboardingAtInstall, opensOnboarding } from '@/background/modules/onboarding-open';

const installed = (reason: chrome.runtime.InstalledDetails['reason']): chrome.runtime.InstalledDetails => ({ reason });

beforeEach(() => {
  created.mockClear();
  getSelf.mockReset();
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
