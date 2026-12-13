/**
 * The onboarding page: a rail of four steps beside one card.
 *
 * Pins:
 *   - Next walks six cards in order — the four steps, with "Inspect this
 *     tab" after Browser Interceptor and "Workflows" after API Requests,
 *     each keeping its step's number in the count;
 *   - each card draws its own sketches, and the workflow's token comes
 *     from its second step, reached only on a 200;
 *   - every way out is a jump into the workspace, said as coming from
 *     this page: a new rule, a new request, Migrate, the workspace;
 *   - a person who may not make a thing is not offered it, and the
 *     workspace still opens;
 *   - the pin's state is said only where the browser has an answer;
 *   - the first card draws the person's own browser: Chrome's where none
 *     is named, Edge's bar and menu under Chrome's two lines, Firefox's
 *     three presses, and in Firefox, once pinned, no panel;
 *   - told whether every website is allowed, the first card is the
 *     allowing in the pin's place — the other five cards as they are —
 *     drawn in Safari's Settings, its button gone once allowed;
 *   - "Inspect this tab" opens the window where nothing is said, and
 *     told there is none it says where the panel is and draws the
 *     popup's row and the panel as a tab of the developer tools — the
 *     other five cards as they are.
 */

import Onboarding, { type OnboardingOffers } from '@openheaders/ui/onboarding/Onboarding';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockOpenWorkspace } = vi.hoisted(() => ({ mockOpenWorkspace: vi.fn(async () => ({ ok: true })) }));

vi.mock('@openheaders/ui/shared/workspace-intent', () => ({ openWorkspace: mockOpenWorkspace }));

const TITLES = [
  'Keep Open Headers one click away',
  'Rules change what a page sends and gets back',
  'See every request of the tab, live',
  'Build and send requests of your own',
  'Chain requests into a workflow',
  'It all lives in the workspace',
];
const NOTHING: OnboardingOffers = { newRule: false, newRequest: false, importDoor: false };

const card = (): HTMLElement => document.querySelector<HTMLElement>('.onb-card')!;
const title = (): string => card().querySelector('h2')?.textContent ?? '';
const count = (): string => card().querySelector('.onb-count')?.textContent ?? '';
const sketches = (): string[] =>
  [...card().querySelectorAll<HTMLElement>('[data-sketch]')].map((el) => el.dataset.sketch ?? '');
const button = (name: string | RegExp): HTMLElement | null => screen.queryByRole('button', { name });
const press = (name: string | RegExp): void => {
  fireEvent.click(screen.getByRole('button', { name }));
};
const walkTo = (index: number): void => {
  for (let at = 0; at < index; at++) press('Next');
};

beforeEach(() => {
  mockOpenWorkspace.mockClear();
});

afterEach(cleanup);

describe('the six cards', () => {
  it('are walked in order by Next, a follow-up keeping its step’s number', () => {
    render(<Onboarding pinned={null} />);
    const seen: Array<[string, string]> = [[title(), count()]];
    for (let at = 1; at < TITLES.length; at++) {
      press('Next');
      seen.push([title(), count()]);
    }
    expect(seen.map(([name]) => name)).toEqual(TITLES);
    expect(seen.map(([, said]) => said)).toEqual([
      'Step 1 of 4',
      'Step 2 of 4',
      'Step 2 of 4',
      'Step 3 of 4',
      'Step 3 of 4',
      'Step 4 of 4',
    ]);
    expect(button('Next')).toBeNull();
  });

  it('are named in the rail, which opens any of them and marks the ones passed', () => {
    render(<Onboarding pinned={null} />);
    const rail = [...document.querySelectorAll<HTMLElement>('.onb-step')];
    expect(rail.map((entry) => entry.textContent)).toEqual([
      '1Pin it to the toolbar',
      '2Browser Interceptor',
      'Inspect this tab',
      '3API Requests',
      'Workflows',
      '4The workspace',
    ]);
    fireEvent.click(rail[4]!);
    expect(title()).toBe('Chain requests into a workflow');
    expect(rail[4]!.getAttribute('aria-current')).toBe('step');
    expect(rail.map((entry) => entry.classList.contains('is-done'))).toEqual([true, true, true, true, false, false]);
  });

  it('are stepped by the arrow keys, and stop at each end', () => {
    render(<Onboarding pinned={null} />);
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(title()).toBe(TITLES[0]);
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(title()).toBe(TITLES[1]);
    for (let at = 0; at < 9; at++) fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(title()).toBe(TITLES[5]);
  });
});

describe('what each card draws', () => {
  it('is its own sketches', () => {
    render(<Onboarding pinned={null} />);
    const drawn: string[][] = [sketches()];
    for (let at = 1; at < TITLES.length; at++) {
      press('Next');
      drawn.push(sketches());
    }
    expect(drawn).toEqual([
      [],
      ['network', 'rule', 'network'],
      ['inspect-action', 'inspect-window'],
      ['request', 'mqtt'],
      ['workflow', 'rule', 'network'],
      ['workspace'],
    ]);
  });

  it('shows the requests refused before the rule and let in after it', () => {
    render(<Onboarding pinned={null} />);
    walkTo(1);
    const [before, after] = [...card().querySelectorAll<HTMLElement>('[data-sketch="network"]')];
    expect([...before!.querySelectorAll('.onb-net-row')].map((row) => row.classList.contains('is-bad'))).toEqual([
      true,
      true,
    ]);
    expect(before!.textContent).toContain('401');
    expect([...after!.querySelectorAll('.onb-net-row')].map((row) => row.classList.contains('is-bad'))).toEqual([
      false,
      false,
    ]);
    expect(after!.textContent).toContain('200');
  });

  it('has the workflow’s token captured by its second step, reached on a 200, and sent by the rule', () => {
    render(<Onboarding pinned={null} />);
    walkTo(4);
    const step = (id: number): string => card().querySelector(`[data-step="${id}"]`)?.textContent ?? '';
    expect(step(1)).toContain('Authorize');
    expect(step(1)).not.toContain('captures');
    expect(step(2)).toContain('Exchange code');
    expect(step(2)).toContain('captures ⚡token');
    expect(step(3)).toContain('MQTT');
    expect(card().querySelector('.onb-dag svg')?.textContent).toBe('alwaysif 200');
    expect(card().querySelector('.onb-cap')?.textContent).toBe('⚡tokenExposed as{{live.token}}');
    expect(card().querySelector('[data-sketch="rule"]')?.textContent).toContain('Bearer {{live.token}}');
  });
});

describe('the ways out', () => {
  it('are jumps into the workspace, said as coming from this page', () => {
    render(<Onboarding pinned={null} />);
    press('Skip to the workspace');
    press('Migrate from another tool');
    walkTo(1);
    press('Create my first rule');
    walkTo(2);
    press('Create my first request');
    walkTo(2);
    press('Open workspace');
    expect(mockOpenWorkspace.mock.calls).toEqual([
      [{ kind: 'open-workspace' }, 'onboarding'],
      [{ kind: 'open-migrate-modal' }, 'onboarding'],
      [{ kind: 'create-rule', ruleType: 'header' }, 'onboarding'],
      [{ kind: 'create-api-request' }, 'onboarding'],
      [{ kind: 'open-workspace' }, 'onboarding'],
    ]);
  });

  it('leave "Skip to the workspace" out on the last card, whose own button opens it', () => {
    render(<Onboarding pinned={null} />);
    expect(button('Skip to the workspace')).not.toBeNull();
    walkTo(5);
    expect(button('Skip to the workspace')).toBeNull();
    expect(button('Open workspace')).not.toBeNull();
  });

  it('offer no create and no Migrate to a person who may not, and still open the workspace', () => {
    render(<Onboarding pinned={null} offers={NOTHING} />);
    expect(button('Migrate from another tool')).toBeNull();
    walkTo(1);
    expect(button('Create my first rule')).toBeNull();
    walkTo(2);
    expect(button('Create my first request')).toBeNull();
    press('Skip to the workspace');
    expect(mockOpenWorkspace).toHaveBeenCalledWith({ kind: 'open-workspace' }, 'onboarding');
  });
});

describe('the pin', () => {
  const state = (): string | null => screen.queryByTestId('onboarding-pin-state')?.textContent ?? null;
  const browser = (): HTMLElement => document.querySelector<HTMLElement>('.onb-brw')!;

  it('is not spoken of where the browser has no answer', () => {
    render(<Onboarding pinned={null} />);
    expect(state()).toBeNull();
    expect(browser().dataset.pinned).toBe('false');
  });

  it('is said as it stands, and drawn in the browser’s toolbar once pinned', () => {
    const { rerender } = render(<Onboarding pinned={false} />);
    expect(state()).toBe('Not pinned yet');
    expect(browser().querySelectorAll('.onb-brw-n')).toHaveLength(2);
    rerender(<Onboarding pinned />);
    expect(state()).toBe('Pinned to the toolbar');
    expect(browser().dataset.pinned).toBe('true');
    expect(browser().querySelector('.onb-brw-bar img')).not.toBeNull();
  });
});

describe('the pin, in the person’s own browser', () => {
  const OPEN_THE_MENU = 'Open the Extensions menu, the puzzle piece beside the address bar.';
  const state = (): string | null => screen.queryByTestId('onboarding-pin-state')?.textContent ?? null;
  const browser = (): HTMLElement => document.querySelector<HTMLElement>('.onb-brw')!;
  const lines = (): string[] => [...card().querySelectorAll('.onb-pinsteps li')].map((line) => line.textContent ?? '');
  const presses = (): string[] => [...browser().querySelectorAll('.onb-brw-n')].map((n) => n.textContent ?? '');
  const bar = (): Element[] => [...browser().querySelectorAll('.onb-brw-bar > *')];
  const mark = (within: string): string => browser().querySelector(`${within} svg`)?.innerHTML ?? '';

  it('is Chrome’s where no browser is named', () => {
    render(<Onboarding pinned={false} />);
    const unnamed = card().innerHTML;
    expect(browser().className).toBe('onb-sk onb-brw');
    cleanup();
    render(<Onboarding pinned={false} toolbar="chrome" />);
    expect(card().innerHTML).toBe(unnamed);
  });

  it('is Edge’s bar and menu under Chrome’s two lines', () => {
    const { rerender } = render(<Onboarding pinned={false} toolbar="edge" />);
    expect(lines()).toEqual([OPEN_THE_MENU, 'Press the pin beside Open Headers.']);
    expect(state()).toBe('Not pinned yet');
    expect(presses()).toEqual(['1', '2']);
    expect(browser().classList.contains('is-edge')).toBe(true);
    // No forward arrow, and the bar ends in "…" right of the puzzle piece.
    expect(browser().querySelector('.onb-brw-bar .onb-dim')).toBeNull();
    expect(bar().at(-2)?.classList.contains('is-open')).toBe(true);
    expect(bar().at(-1)?.querySelectorAll('circle')).toHaveLength(3);
    // The row ends in the side panel, the pin and "…".
    const controls = [...browser().querySelectorAll('.onb-brw-item > :not(img):not(.onb-grow)')];
    expect(controls.map((control) => control.className)).toEqual(['onb-brw-ctl', 'onb-brw-pin', 'onb-brw-ctl']);
    expect(controls[0]!.querySelector('rect')).not.toBeNull();
    expect(controls[2]!.querySelectorAll('circle')).toHaveLength(3);
    // The foot carries the bar's own puzzle piece.
    expect(browser().querySelector('.onb-brw-manage')?.textContent).toBe('Manage Extensions');
    expect(mark('.onb-brw-manage')).toBe(mark('.onb-brw-ic.is-open'));

    rerender(<Onboarding pinned toolbar="edge" />);
    expect(state()).toBe('Pinned to the toolbar');
    expect(browser().dataset.pinned).toBe('true');
    expect(bar().at(-3)?.querySelector('img')).not.toBeNull();
  });

  it('is Firefox’s three presses, the third in the menu the three dots open', () => {
    render(<Onboarding pinned={false} toolbar="firefox" />);
    expect(lines()).toEqual([OPEN_THE_MENU, 'Press the three dots beside Open Headers.', 'Choose Pin to Toolbar.']);
    expect(state()).toBe('Not pinned yet');
    expect(presses()).toEqual(['1', '2', '3']);
    expect(browser().classList.contains('is-firefox')).toBe(true);
    // The row has no pin: its three dots are the second press.
    expect(browser().querySelector('.onb-brw-pin')).toBeNull();
    const dots = browser().querySelector('.onb-brw-item .onb-brw-ctl.is-target');
    expect(dots?.querySelectorAll('circle')).toHaveLength(3);
    expect(dots?.querySelector('.onb-brw-n')?.textContent).toBe('2');
    expect([...browser().querySelectorAll('.onb-brw-sub > div')].map((row) => row.textContent)).toEqual([
      'Pin to Toolbar3',
      'Manage Extension',
    ]);
    // The foot has no mark, and the bar ends in the menu's three lines.
    expect(browser().querySelector('.onb-brw-manage')?.textContent).toBe('Manage extensions');
    expect(browser().querySelector('.onb-brw-manage svg')).toBeNull();
    expect(bar().at(-1)?.querySelector('circle')).toBeNull();
    expect(bar().at(-2)?.classList.contains('is-open')).toBe(true);
  });

  it('is, in Firefox once pinned, the button right of the puzzle piece and no panel', () => {
    render(<Onboarding pinned toolbar="firefox" />);
    expect(state()).toBe('Pinned to the toolbar');
    expect(lines()).toHaveLength(3);
    expect(presses()).toEqual([]);
    expect(browser().querySelector('.onb-brw-menu')).toBeNull();
    expect(browser().querySelector('.onb-brw-sub')).toBeNull();
    expect(browser().querySelector('.onb-brw-ic.is-open')).toBeNull();
    expect(bar().at(-2)?.querySelector('img')).not.toBeNull();
    expect(bar().at(-3)?.querySelector('svg')?.innerHTML).toContain('M3 5.5h2.6');
  });

  it('keeps Firefox’s three presses where Firefox cannot say whether it is pinned', () => {
    render(<Onboarding pinned={null} toolbar="firefox" />);
    expect(state()).toBeNull();
    expect(lines()).toHaveLength(3);
    expect(presses()).toEqual(['1', '2', '3']);
  });
});

describe('allowing it on websites, where the browser asks first', () => {
  const state = (): string | null => screen.queryByTestId('onboarding-allow-state')?.textContent ?? null;
  const settings = (): HTMLElement => document.querySelector<HTMLElement>('.onb-set')!;
  const lines = (): string[] => [...card().querySelectorAll('.onb-pinsteps li')].map((line) => line.textContent ?? '');
  const presses = (): string[] => [...settings().querySelectorAll('.onb-brw-n')].map((n) => n.textContent ?? '');
  const buttons = (): string[] => [...settings().querySelectorAll('.onb-set-btn')].map((b) => b.textContent ?? '');

  it('stands in the pin’s place, the other five cards as they are', () => {
    render(<Onboarding allowed={false} />);
    const rail = [...document.querySelectorAll<HTMLElement>('.onb-step')].map((entry) => entry.textContent);
    expect(rail).toEqual([
      '1Allow it on websites',
      '2Browser Interceptor',
      'Inspect this tab',
      '3API Requests',
      'Workflows',
      '4The workspace',
    ]);
    expect(card().dataset.step).toBe('allow');
    expect(count()).toBe('Step 1 of 4');
    const seen = [title()];
    for (let at = 1; at < TITLES.length; at++) {
      press('Next');
      seen.push(title());
    }
    expect(seen).toEqual(['Let Open Headers work on your sites', ...TITLES.slice(1)]);
  });

  it('is two presses in Safari’s Settings, with no browser toolbar drawn', () => {
    render(<Onboarding allowed={false} />);
    expect(lines()).toEqual([
      'In the menu bar, choose Safari, then Settings, then Extensions, and pick Open Headers.',
      'Press Always Allow on Every Website, then confirm it.',
    ]);
    expect(state()).toBe('Not allowed yet');
    expect(document.querySelector('.onb-brw')).toBeNull();
    expect(screen.queryByTestId('onboarding-pin-state')).toBeNull();
    expect(settings().querySelector('.onb-set-top b')?.textContent).toBe('Extensions');
    // Press 1 is the extension in the list, press 2 the button under "Edit Websites…".
    expect(presses()).toEqual(['1', '2']);
    expect(settings().querySelector('.onb-set-row.is-sel')?.textContent).toBe('Open Headers1');
    expect(buttons()).toEqual(['Edit Websites…', 'Always Allow on Every Website…2']);
    expect(settings().querySelector('.onb-set-btn.is-target')?.textContent).toBe('Always Allow on Every Website…2');
    expect(settings().querySelector('.onb-set-note')).toBeNull();
  });

  it('shows, once allowed, Safari’s notice in the button’s place and no numbers', () => {
    const { rerender } = render(<Onboarding allowed={false} />);
    rerender(<Onboarding allowed />);
    expect(state()).toBe('Allowed on every website');
    expect(settings().dataset.allowed).toBe('true');
    expect(presses()).toEqual([]);
    expect(buttons()).toEqual(['Edit Websites…']);
    expect(settings().querySelector('.onb-set-note svg')).not.toBeNull();
    expect(lines()).toHaveLength(2);
    rerender(<Onboarding allowed={false} />);
    expect(state()).toBe('Not allowed yet');
    expect(presses()).toEqual(['1', '2']);
  });

  it('is not spoken of where the browser has no answer, the two presses still drawn', () => {
    render(<Onboarding allowed={null} />);
    expect(state()).toBeNull();
    expect(settings().dataset.allowed).toBe('false');
    expect(presses()).toEqual(['1', '2']);
  });
});

describe('“Inspect this tab”, where the browser has no window for the panel', () => {
  const IN_A_WINDOW =
    'Inspect this tab opens the Open Headers DevTools panel in a window of its own. The same panel is a tab inside ' +
    'the browser’s DevTools.';
  const IN_THE_BROWSER =
    'The Open Headers DevTools panel is a tab inside the browser’s developer tools. Inspect this tab shows how to ' +
    'open it.';
  const text = (): string => card().querySelector('.onb-text')?.textContent ?? '';
  const drawing = (name: string): HTMLElement => card().querySelector<HTMLElement>(`[data-sketch="${name}"]`)!;
  /** A card's markup without the ids React gives a pillar mark's mask: they count up with every render. */
  const markup = (): string => {
    let html = card().innerHTML;
    for (const marked of card().querySelectorAll('[id]')) html = html.split(marked.id).join('');
    return html;
  };
  const cards = (page: ReactElement): string[] => {
    render(page);
    const seen = [markup()];
    for (let at = 1; at < TITLES.length; at++) {
      press('Next');
      seen.push(markup());
    }
    cleanup();
    return seen;
  };

  it('opens the window where nothing is said of it', () => {
    render(<Onboarding pinned={null} />);
    walkTo(2);
    expect(text()).toBe(IN_A_WINDOW);
    const unsaid = card().innerHTML;
    cleanup();
    render(<Onboarding pinned={null} inspectsInWindow />);
    walkTo(2);
    expect(card().innerHTML).toBe(unsaid);
  });

  it('says where the panel is, under the same name, heading and count', () => {
    render(<Onboarding pinned={null} inspectsInWindow={false} />);
    const rail = [...document.querySelectorAll<HTMLElement>('.onb-step')].map((entry) => entry.textContent);
    expect(rail[2]).toBe('Inspect this tab');
    walkTo(2);
    expect(title()).toBe(TITLES[2]);
    expect(count()).toBe('Step 2 of 4');
    expect(text()).toBe(IN_THE_BROWSER);
    expect(card().querySelector('.onb-insp-top > span')?.textContent).toBe(
      'In the popup, on the page you want to look at',
    );
  });

  it('draws the popup’s row with its button, and the panel as a tab of the developer tools', () => {
    render(<Onboarding pinned={null} inspectsInWindow={false} />);
    walkTo(2);
    expect(sketches()).toEqual(['inspect-row', 'inspect-panel']);
    const row = drawing('inspect-row');
    expect(row.querySelector('.onb-act-words b')?.textContent).toBe('DevTools panel');
    expect(row.querySelector('.onb-act-words span')?.textContent).toBe('Every request of this tab, live');
    expect(row.querySelector('.onb-act-btn')?.textContent).toBe('Inspect this tab');
    // The row is no main action: nothing says a press opens something by itself.
    expect(row.querySelector('.onb-chev')).toBeNull();
    const panel = drawing('inspect-panel');
    const strip = panel.querySelector('.onb-win-strip')!;
    // The developer tools' own tabs are bars; the last tab is the panel's, with its icon.
    expect(strip.lastElementChild?.className).toBe('onb-dev-tab');
    expect(strip.lastElementChild?.textContent).toBe('Open Headers');
    expect(strip.lastElementChild?.querySelector('img')).not.toBeNull();
    expect(strip.querySelectorAll(':scope > i')).toHaveLength(strip.children.length - 1);
    // The window's own line is gone: no following, no tab's name.
    expect(strip.querySelector('.onb-toggle')).toBeNull();
    expect(strip.textContent).toBe('Open Headers');
  });

  it('holds the same requests, and the same one open, as the window does', () => {
    render(<Onboarding pinned={null} />);
    walkTo(2);
    const inWindow = drawing('inspect-window').querySelector('.onb-win-body')!.innerHTML;
    cleanup();
    render(<Onboarding pinned={null} inspectsInWindow={false} />);
    walkTo(2);
    expect(drawing('inspect-panel').querySelector('.onb-win-body')!.innerHTML).toBe(inWindow);
  });

  it('changes no other card, after the pin and after the allowing', () => {
    for (const [withWindow, without] of [
      [<Onboarding key="a" pinned={false} />, <Onboarding key="b" pinned={false} inspectsInWindow={false} />],
      [<Onboarding key="a" allowed={false} />, <Onboarding key="b" allowed={false} inspectsInWindow={false} />],
    ]) {
      const before = cards(withWindow!);
      const after = cards(without!);
      expect(after.map((html, at) => html === before[at])).toEqual([true, true, false, true, true, true]);
    }
  });
});
