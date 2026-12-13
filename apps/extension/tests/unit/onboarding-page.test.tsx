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
 *   - the pin's state is said only where the browser has an answer.
 */

import Onboarding, { type OnboardingOffers } from '@openheaders/ui/onboarding/Onboarding';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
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
