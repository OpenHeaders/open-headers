/**
 * Whether the extension is allowed on every website, as the browser says
 * it: yes, no, or no answer where the browser has none. The browser is
 * asked for every website by its scheme-and-host pattern — Safari answers
 * no to `<all_urls>` even once every website is allowed.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

type Contains = (asked: { origins?: string[] }) => Promise<unknown>;

const { api } = vi.hoisted(() => ({ api: { permissions: {} as { contains?: Contains } } }));

vi.mock('@/types/browser', () => ({ getBrowserAPI: () => api }));

import { readSiteAccess } from '@/onboarding/use-site-access';

beforeEach(() => {
  api.permissions = {};
});

describe('site access, read from the browser', () => {
  it.each([true, false])('is %s as the browser answers for every website', async (answer) => {
    const asked: Array<{ origins?: string[] }> = [];
    api.permissions.contains = async (permissions) => {
      asked.push(permissions);
      return answer;
    };
    expect(await readSiteAccess()).toBe(answer);
    expect(asked).toEqual([{ origins: ['*://*/*'] }]);
  });

  it('has no answer where the browser cannot say', async () => {
    expect(await readSiteAccess()).toBeNull();
    api.permissions.contains = async () => undefined;
    expect(await readSiteAccess()).toBeNull();
    api.permissions.contains = async () => {
      throw new Error('refused');
    };
    expect(await readSiteAccess()).toBeNull();
  });
});
