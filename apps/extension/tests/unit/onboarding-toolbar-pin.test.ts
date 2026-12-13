/**
 * Whether the toolbar holds the extension's button, as the browser says
 * it: yes, no, or no answer where the browser has none.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

const { api } = vi.hoisted(() => ({ api: { action: {} as { getUserSettings?: () => Promise<unknown> } } }));

vi.mock('@/types/browser', () => ({ getBrowserAPI: () => api }));

import { readToolbarPin } from '@/onboarding/use-toolbar-pin';

beforeEach(() => {
  api.action = {};
});

describe('the toolbar pin, read from the browser', () => {
  it.each([
    [true, true],
    [false, false],
  ])('is %s when the browser says the button is on the toolbar: %s', async (isOnToolbar, pinned) => {
    api.action.getUserSettings = async () => ({ isOnToolbar });
    expect(await readToolbarPin()).toBe(pinned);
  });

  it('has no answer where the browser cannot say', async () => {
    expect(await readToolbarPin()).toBeNull();
    api.action.getUserSettings = async () => ({});
    expect(await readToolbarPin()).toBeNull();
    api.action.getUserSettings = async () => {
      throw new Error('refused');
    };
    expect(await readToolbarPin()).toBeNull();
  });
});
