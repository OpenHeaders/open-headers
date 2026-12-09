/**
 * The popup's and the side panel's tour: four steps over the home.
 *
 * Pins:
 *   - the four steps, in order, and what each draws — the two pillars
 *     with a taste of each, a pillar with what rides with it, the
 *     workspace holding what the earlier steps showed;
 *   - a way out of the tour into the workspace finishes it: the rule for
 *     the site the person is on, a new request, Migrate, the workspace;
 *   - a read-only member is offered no "Try it" and no Migrate, and the
 *     workspace still opens;
 *   - a first open the host has marked is drawn with the tour at once,
 *     with no question to storage, and closing takes the mark off; with
 *     no mark the tour asks storage for itself.
 */

import '../helpers/resize-observer';
import { type HostBridge, setHostBridge } from '@openheaders/core/bridge';
import { getHostNavigation, setHostNavigation } from '@openheaders/core/navigation';
import { type HostStorage, setHostStorage, UI } from '@openheaders/core/storage';
import OnboardingTour from '@openheaders/ui/popup/components/OnboardingTour';
import { PopupOffersProvider } from '@openheaders/ui/popup/offers/PopupOffersContext';
import type { PopupOffers } from '@openheaders/ui/popup/offers/popup-offers';
import { SurfaceProvider } from '@openheaders/ui/shared/surface';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockOpenWorkspace } = vi.hoisted(() => ({ mockOpenWorkspace: vi.fn(async () => ({ ok: true })) }));

vi.mock('@openheaders/ui/shared/workspace-intent', () => ({ openWorkspace: mockOpenWorkspace }));
vi.mock('@openheaders/ui/popup/shortcuts/KeyboardNavContext', () => ({
  useKeyboardNav: () => ({ setIsTourOpen: () => {} }),
}));

const NOTHING: PopupOffers = { newRule: false, newRequest: false, newWorkflow: false, importDoor: false };
const MARK = 'data-oh-first-open';
// A button with an icon is named with the icon's own label before its words.
const TRY_RULE_HERE = /Try it: New rule for this site$/;
const TRY_RULE = /Try it: New rule$/;
const TRY_REQUEST = /Try it: New request$/;
const OPEN_WORKSPACE = /Open workspace$/;
const TITLES = ['Welcome to Open Headers', 'Browser Interceptor', 'API Requests', 'It all lives in the workspace'];

const nullNavigation = getHostNavigation();
let store: Record<string, unknown> = {};
let storageGet = vi.fn();
let bridgeCall = vi.fn();
let closed = vi.fn();

/** The tab the person is on. */
function onTab(url: string | undefined): void {
  setHostNavigation({ ...nullNavigation, getActiveTab: async () => ({ id: 7, url }) });
}

function draw(open: boolean | null, offers?: PopupOffers): void {
  const tour = <OnboardingTour open={open} onClose={closed} />;
  render(
    <SurfaceProvider mode="popup">
      {offers ? <PopupOffersProvider offers={offers}>{tour}</PopupOffersProvider> : tour}
    </SurfaceProvider>,
  );
}

const title = (): string => document.querySelector('.ant-tour-title')?.textContent ?? '';
const step = (name: string): HTMLElement | null => document.querySelector(`[data-tour-step="${name}"]`);
const examples = (): string[] =>
  [...document.querySelectorAll<HTMLElement>('.ant-tour [data-example]')].map((el) => el.dataset.example ?? '');
const button = (name: string | RegExp): HTMLElement | null => screen.queryByRole('button', { name });

function press(name: string | RegExp): void {
  const found = button(name);
  if (!found) throw new Error(`no button ${String(name)}`);
  fireEvent.click(found);
}

/** Walk the open tour forward to its step of this number, from one. */
function walkTo(number: number): void {
  for (let at = 1; at < number; at++) press(/^Next/);
  expect(screen.getByText(`Step ${number} of 4`)).toBeTruthy();
}

const tourShown = (): boolean => document.querySelector('.ant-tour') !== null;

/** Let what the page asked at its drawing — the tab, storage — be answered and drawn. */
const settle = (): Promise<void> =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });

beforeEach(() => {
  store = {};
  storageGet = vi.fn(async (spec: { key: string }) => store[spec.key]);
  const storage: Partial<HostStorage> = {
    get: storageGet as HostStorage['get'],
    set: vi.fn(async (spec: { key: string }, value: unknown) => {
      store[spec.key] = value;
    }) as HostStorage['set'],
  };
  setHostStorage(storage as HostStorage);
  bridgeCall = vi.fn(async () => ({ success: true, nonce: 'draft-1' }));
  setHostBridge({ call: bridgeCall } as unknown as HostBridge);
  setHostNavigation(nullNavigation);
  closed = vi.fn();
  mockOpenWorkspace.mockClear();
});

afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute(MARK);
});

describe('the tour — its four steps', () => {
  it('are the welcome, the two pillars and the workspace, in that order', () => {
    draw(true);

    const titles: string[] = [];
    for (let number = 1; number <= 4; number++) {
      expect(screen.getByText(`Step ${number} of 4`)).toBeTruthy();
      titles.push(title());
      if (number < 4) press(/^Next/);
    }
    expect(titles).toEqual(TITLES);
    expect(button(/^Next/)).toBeNull();
  });

  it('the welcome names both pillars, each with a taste of its own kind', () => {
    draw(true);

    const welcome = step('welcome');
    expect(welcome?.textContent).toContain('Two things people stay for.');
    expect(welcome?.textContent).toContain('Browser Interceptor');
    expect(welcome?.textContent).toContain('Change what your browser sends and gets back.');
    expect(welcome?.textContent).toContain('API Requests');
    expect(welcome?.textContent).toContain('Build and send requests of your own.');
    expect(examples()).toEqual(['rule', 'request']);
    // The interceptor's is a rule switched on, the requests' a request with Send — never the same picture.
    expect(document.querySelector('[data-example="rule"] .ant-switch-checked')).toBeTruthy();
    expect(document.querySelector('[data-example="rule"]')?.textContent).toContain('Add header · Authorization');
    expect(document.querySelector('[data-example="request"]')?.textContent).toContain('POST');
    expect(document.querySelector('[data-example="request"]')?.textContent).toContain('Send');
    expect(document.querySelector('[data-example="request"]')?.textContent).toContain('200 OK');
  });

  it('the interceptor step draws the rule at work and the DevTools panel that shows it', () => {
    draw(true);
    walkTo(2);

    expect(examples()).toEqual(['rule', 'panel']);
    expect(step('interceptor')?.textContent).toContain('Every request this page sends now carries it');
    const panel = document.querySelector('[data-example="panel"]');
    expect(panel?.textContent).toContain('DevTools panel');
    expect(panel?.querySelectorAll('.oh-tour-row')).toHaveLength(2);
    // The rule's mark is on the request it changed alone.
    expect(
      [...(panel?.querySelectorAll('.oh-tour-row') ?? [])].map((row) => row.textContent?.includes('HEAD')),
    ).toEqual([true, false]);
  });

  it('the requests step draws the request with its answer and the workflow that chains it', () => {
    draw(true);
    walkTo(3);

    expect(examples()).toEqual(['request', 'workflow']);
    expect(document.querySelector('[data-example="request"]')?.textContent).toContain('{{user}}');
    const workflow = document.querySelector('[data-example="workflow"]');
    expect(workflow?.textContent).toContain('Workflows');
    expect(workflow?.textContent).toContain('Every hour');
    expect([...(workflow?.querySelectorAll('.oh-tour-node') ?? [])].map((node) => node.textContent)).toEqual([
      '1Login',
      '2Get profile',
      '3Check orders',
    ]);
  });

  it('the last step draws the workspace holding the rule, the request and the workflow, and names three more areas', () => {
    draw(true);
    walkTo(4);

    const sketch = document.querySelector('.oh-tour-workspace');
    expect([...(sketch?.querySelectorAll('.oh-tour-area') ?? [])].map((area) => area.textContent)).toEqual([
      'Browser Interceptor',
      'API Requests',
      'Workflows',
    ]);
    expect([...(sketch?.querySelectorAll('.oh-tour-item-name') ?? [])].map((item) => item.textContent)).toEqual([
      'Add header · Authorization',
      'Login',
      'Login → Get profile → Check orders',
    ]);
    expect([...(sketch?.querySelectorAll('.oh-tour-also-area') ?? [])].map((area) => area.textContent)).toEqual([
      'Variables',
      'Git · Version Control',
      'Traffic',
    ]);
  });

  it('Previous on the last step goes back one', () => {
    draw(true);
    walkTo(4);

    press(/Previous/);

    expect(title()).toBe(TITLES[2]);
  });
});

describe('the tour — the ways out of it into the workspace', () => {
  const finished = (): void => {
    expect(tourShown()).toBe(false);
    expect(store[UI.onboardingCompleted.key]).toBe(true);
    expect(closed).toHaveBeenCalledTimes(1);
  };

  it('on a page rules run on: a rule for this site, its draft handed to the workspace', async () => {
    onTab('https://docs.openheaders.io/guide/start?tab=1');
    draw(true);
    walkTo(2);
    await waitFor(() => expect(button(TRY_RULE_HERE)).toBeTruthy());
    expect(document.querySelector('[data-example="rule"]')?.textContent).toContain('docs.openheaders.io');
    expect(document.querySelector('[data-example="rule"]')?.textContent).toContain('the page you are on');

    press(TRY_RULE_HERE);

    finished();
    await waitFor(() => expect(mockOpenWorkspace).toHaveBeenCalledTimes(1));
    expect(bridgeCall).toHaveBeenCalledWith('createRuleDraft', {
      draft: { type: 'header', urlFilter: 'https://docs.openheaders.io/*' },
    });
    expect(mockOpenWorkspace).toHaveBeenCalledWith(
      { kind: 'create-rule', ruleType: 'header', draftNonce: 'draft-1' },
      'popup',
    );
  });

  it('where the draft is not taken, the rule opens bare', async () => {
    bridgeCall.mockResolvedValue({ success: false, error: 'no room' });
    onTab('https://docs.openheaders.io/');
    draw(true);
    walkTo(2);
    await waitFor(() => expect(button(TRY_RULE_HERE)).toBeTruthy());

    press(TRY_RULE_HERE);

    await waitFor(() => expect(mockOpenWorkspace).toHaveBeenCalledTimes(1));
    expect(mockOpenWorkspace).toHaveBeenCalledWith({ kind: 'create-rule', ruleType: 'header' }, 'popup');
  });

  it("on a browser's own page: a plain new rule, a sample page drawn, and no draft", async () => {
    onTab('chrome://extensions/');
    draw(true);
    walkTo(2);
    await settle();
    expect(button(TRY_RULE_HERE)).toBeNull();
    expect(document.querySelector('[data-example="rule"]')?.textContent).toContain('app.openheaders.com');
    expect(document.querySelector('[data-example="rule"]')?.textContent).not.toContain('the page you are on');

    press(TRY_RULE);

    finished();
    await waitFor(() => expect(mockOpenWorkspace).toHaveBeenCalledTimes(1));
    expect(bridgeCall).not.toHaveBeenCalled();
    expect(mockOpenWorkspace).toHaveBeenCalledWith({ kind: 'create-rule', ruleType: 'header' }, 'popup');
  });

  it('a new request, from the requests step', () => {
    draw(true);
    walkTo(3);

    press(TRY_REQUEST);

    finished();
    expect(mockOpenWorkspace).toHaveBeenCalledWith({ kind: 'create-api-request' }, 'popup');
  });

  it.each([1, 3])('Migrate, from step %i', (number) => {
    draw(true);
    walkTo(number);

    press('Migrate from another tool');

    finished();
    expect(mockOpenWorkspace).toHaveBeenCalledWith({ kind: 'open-migrate-modal' }, 'popup');
  });

  it('the workspace, from the last step', () => {
    draw(true);
    walkTo(4);

    press(OPEN_WORKSPACE);

    finished();
    expect(mockOpenWorkspace).toHaveBeenCalledWith({ kind: 'open-workspace' }, 'popup');
  });

  it('Finish ends it and opens nothing', () => {
    draw(true);
    walkTo(4);

    press(/^Finish/);

    finished();
    expect(mockOpenWorkspace).not.toHaveBeenCalled();
  });
});

describe('the tour — for a read-only member', () => {
  it('offers no "Try it" and no Migrate on any step, and the workspace still opens', () => {
    draw(true, NOTHING);

    for (let number = 1; number <= 4; number++) {
      expect(button(/Try it/), `step ${number}`).toBeNull();
      expect(button('Migrate from another tool'), `step ${number}`).toBeNull();
      if (number < 4) press(/^Next/);
    }
    press(OPEN_WORKSPACE);

    expect(mockOpenWorkspace).toHaveBeenCalledWith({ kind: 'open-workspace' }, 'popup');
  });

  it('each way out follows its own answer', () => {
    draw(true, { ...NOTHING, newRequest: true });
    walkTo(2);
    expect(button(/Try it/)).toBeNull();

    press(/^Next/);

    expect(button(TRY_REQUEST)).toBeTruthy();
    expect(button('Migrate from another tool')).toBeNull();
  });
});

describe('the tour — a first open', () => {
  it('the host has marked is drawn with the tour at once, and storage is not asked', () => {
    document.documentElement.setAttribute(MARK, '');

    draw(null);

    expect(title()).toBe(TITLES[0]);
    expect(storageGet).not.toHaveBeenCalled();
  });

  it('closing the tour takes the mark off and stores that it was finished', () => {
    document.documentElement.setAttribute(MARK, '');
    draw(null);

    fireEvent.click(document.querySelector('.ant-tour-close') as HTMLElement);

    expect(tourShown()).toBe(false);
    expect(document.documentElement.hasAttribute(MARK)).toBe(false);
    expect(store[UI.onboardingCompleted.key]).toBe(true);
  });

  it('a way out into the workspace takes the mark off too', () => {
    document.documentElement.setAttribute(MARK, '');
    draw(null);
    walkTo(4);

    press(OPEN_WORKSPACE);

    expect(document.documentElement.hasAttribute(MARK)).toBe(false);
  });

  it('with no mark the tour asks storage, and comes up where it was never finished', async () => {
    draw(null);
    expect(tourShown()).toBe(false);

    await waitFor(() => expect(title()).toBe(TITLES[0]));
    expect(storageGet).toHaveBeenCalledTimes(1);
  });

  it('with no mark and the tour finished before, nothing comes up', async () => {
    store[UI.onboardingCompleted.key] = true;

    draw(null);

    await waitFor(() => expect(storageGet).toHaveBeenCalledTimes(1));
    await settle();
    expect(tourShown()).toBe(false);
  });

  it('opened by its key later, it starts at the welcome', () => {
    draw(true);

    expect(title()).toBe(TITLES[0]);
    expect(screen.getByText('Step 1 of 4')).toBeTruthy();
  });
});
