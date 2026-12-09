/**
 * Turning Debug mode on is asked first.
 *
 * A press that wants Debug mode on opens a card hung from the control: the
 * browser's debugging banner drawn, one sentence, and the word. Cancel, or
 * a second press, leaves everything as it was. The card's tick stops the
 * question — only together with the word — and from then on a press turns
 * Debug mode on at once. Turning it off is never asked.
 *
 * A press that goes on to an act of its own hands it to the card: the
 * card says that act, runs it after the word, and offers it without Debug
 * mode as a third way out. Where nothing is asked such a press runs its
 * act alone — it never turns Debug mode on unasked.
 */

import '../helpers/resize-observer';
import '@openheaders/ui/workbench/settings/schema/inspection';
import '@openheaders/ui/workbench/settings/schema/keyboard';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { DebugModeAsk, useDebugModeTurnOn } from '@openheaders/ui/shared/debug-mode';
import type { DictStorage, SettingScope } from '@openheaders/ui/workbench/settings/storage/adapter';
import {
  __resetStoreForTests,
  configureSettingsStorage,
  get,
  initSettingsStore,
  set,
} from '@openheaders/ui/workbench/settings/store';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type React from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { askCardShown, findAskCard } from '../helpers/debug-mode-ask';

class NoopDictStorage implements DictStorage {
  async load(_scope: SettingScope): Promise<Record<string, unknown>> {
    return {};
  }
  async save(): Promise<void> {}
  subscribe(): () => void {
    return () => {};
  }
}

const Harness: React.FC = () => {
  const turnOn = useDebugModeTurnOn();
  return (
    <DebugModeAsk ask={turnOn}>
      <button type="button" onClick={turnOn.request}>
        press
      </button>
    </DebugModeAsk>
  );
};

beforeEach(async () => {
  __resetStoreForTests();
  configureSettingsStorage(new NoopDictStorage());
  await initSettingsStore();
  // Both settings are read under the browser's debugging capability.
  registerCapability('cdpInspection', () => true);
});

afterEach(() => {
  cleanup();
  unregisterCapability('cdpInspection');
  __resetStoreForTests();
});

function press(): void {
  fireEvent.click(screen.getByRole('button', { name: 'press' }));
}

const card = findAskCard;

async function cardGone(): Promise<void> {
  await waitFor(() => expect(askCardShown()).toBe(false));
}

describe('a press that turns Debug mode on', () => {
  it('asks by default, with the browser’s banner drawn, and writes nothing yet', async () => {
    expect(get('inspection.cdpAskBeforeEnable')).toBe(true);
    render(<Harness />);
    press();

    const asked = await card();
    expect(asked.textContent).toContain('Turn on Debug mode?');
    expect(asked.textContent).toContain('While Debug mode is on, the browser shows this banner on every tab.');
    expect(within(asked).getByTestId('debugging-bar-glyph').textContent).toContain(
      '“Open Headers” started debugging this browser',
    );
    expect(within(asked).queryAllByTestId('debugging-bar-glyph-row')).toHaveLength(0);
    expect(
      within(asked)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Cancel', 'Turn on']);
    expect(get('inspection.cdpEnabled')).toBe(false);
  });

  it('turns Debug mode on at the word, and goes on asking', async () => {
    render(<Harness />);
    press();
    fireEvent.click(within(await card()).getByRole('button', { name: 'Turn on' }));

    expect(get('inspection.cdpEnabled')).toBe(true);
    expect(get('inspection.cdpAskBeforeEnable')).toBe(true);
    await cardGone();
  });

  it('leaves everything as it was on Cancel', async () => {
    render(<Harness />);
    press();
    fireEvent.click(within(await card()).getByRole('button', { name: 'Cancel' }));

    expect(get('inspection.cdpEnabled')).toBe(false);
    await cardGone();
  });

  it('leaves everything as it was on Escape', async () => {
    render(<Harness />);
    press();
    fireEvent.keyDown(within(await card()).getByRole('button', { name: 'Turn on' }), { key: 'Escape', keyCode: 27 });

    await cardGone();
    expect(get('inspection.cdpEnabled')).toBe(false);
  });

  it('takes the ask back on a second press', async () => {
    render(<Harness />);
    press();
    await card();
    press();

    await cardGone();
    expect(get('inspection.cdpEnabled')).toBe(false);
  });

  it('stops asking once the tick goes with the word', async () => {
    render(<Harness />);
    press();
    const asked = await card();
    fireEvent.click(within(asked).getByRole('checkbox', { name: "Don't show again" }));
    fireEvent.click(within(asked).getByRole('button', { name: 'Turn on' }));

    expect(get('inspection.cdpEnabled')).toBe(true);
    expect(get('inspection.cdpAskBeforeEnable')).toBe(false);
    await cardGone();

    // Off again, and the next press is one press.
    act(() => set('inspection.cdpEnabled', false));
    press();
    expect(get('inspection.cdpEnabled')).toBe(true);
    expect(askCardShown()).toBe(false);
  });

  it('keeps asking when the tick is left behind by Cancel', async () => {
    render(<Harness />);
    press();
    const asked = await card();
    fireEvent.click(within(asked).getByRole('checkbox', { name: "Don't show again" }));
    fireEvent.click(within(asked).getByRole('button', { name: 'Cancel' }));

    expect(get('inspection.cdpAskBeforeEnable')).toBe(true);
    expect(get('inspection.cdpEnabled')).toBe(false);
  });

  it('is one press where Settings says not to ask', () => {
    set('inspection.cdpAskBeforeEnable', false);
    render(<Harness />);
    press();

    expect(get('inspection.cdpEnabled')).toBe(true);
    expect(askCardShown()).toBe(false);
  });

  it('has nothing left to ask once Debug mode is turned on from somewhere else', async () => {
    render(<Harness />);
    press();
    await card();
    act(() => set('inspection.cdpEnabled', true));
    await cardGone();

    // Not kept waiting for the next time it is off.
    act(() => set('inspection.cdpEnabled', false));
    expect(askCardShown()).toBe(false);
  });
});

describe('a press that goes on to an act of its own', () => {
  /** Debug mode, as each run of the act found it. */
  const ran: boolean[] = [];

  const ActHarness: React.FC = () => {
    const turnOn = useDebugModeTurnOn();
    const run = (): void => {
      ran.push(get('inspection.cdpEnabled'));
    };
    return (
      <DebugModeAsk
        ask={turnOn}
        act={{
          title: 'Open the list',
          drawing: <i data-testid="act-drawing" />,
          body: 'With Debug mode on the list says more.',
          withDebugMode: 'Turn on and open',
          withoutDebugMode: 'Open without it',
          run,
        }}
      >
        <button type="button" data-asks={turnOn.asks} onClick={turnOn.asking || turnOn.asks ? turnOn.request : run}>
          press
        </button>
      </DebugModeAsk>
    );
  };

  const asks = (): string | null => screen.getByRole('button', { name: 'press' }).getAttribute('data-asks');

  beforeEach(() => {
    ran.length = 0;
  });

  it('says the act in the card — its name, its drawing, its sentence, its three ways out', async () => {
    render(<ActHarness />);
    press();

    const asked = await card();
    expect(asked.textContent).toContain('Open the list');
    expect(asked.textContent).toContain('With Debug mode on the list says more.');
    expect(within(asked).getByTestId('act-drawing')).toBeTruthy();
    expect(within(asked).queryByTestId('debugging-bar-glyph')).toBeNull();
    expect(asked.textContent).not.toContain('Turn on Debug mode?');
    expect(
      within(asked)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Open without it', 'Cancel', 'Turn on and open']);
    expect(within(asked).getByRole('checkbox', { name: "Don't show again" })).toBeTruthy();
    expect(ran).toEqual([]);
  });

  it('at the word turns Debug mode on first, then runs the act, and goes on asking', async () => {
    render(<ActHarness />);
    press();
    fireEvent.click(within(await card()).getByRole('button', { name: 'Turn on and open' }));

    expect(ran).toEqual([true]);
    expect(get('inspection.cdpAskBeforeEnable')).toBe(true);
    await cardGone();
  });

  it('by the third way runs the act alone: Debug mode left off, the tick not kept', async () => {
    render(<ActHarness />);
    press();
    const asked = await card();
    fireEvent.click(within(asked).getByRole('checkbox', { name: "Don't show again" }));
    fireEvent.click(within(asked).getByRole('button', { name: 'Open without it' }));

    expect(ran).toEqual([false]);
    expect(get('inspection.cdpEnabled')).toBe(false);
    expect(get('inspection.cdpAskBeforeEnable')).toBe(true);
    await cardGone();
  });

  it('runs nothing on Cancel', async () => {
    render(<ActHarness />);
    press();
    fireEvent.click(within(await card()).getByRole('button', { name: 'Cancel' }));

    await cardGone();
    expect(ran).toEqual([]);
    expect(get('inspection.cdpEnabled')).toBe(false);
  });

  it('once the tick has gone with the word, a press runs the act alone and never turns Debug mode on', async () => {
    render(<ActHarness />);
    press();
    const asked = await card();
    fireEvent.click(within(asked).getByRole('checkbox', { name: "Don't show again" }));
    fireEvent.click(within(asked).getByRole('button', { name: 'Turn on and open' }));
    expect(get('inspection.cdpAskBeforeEnable')).toBe(false);
    await cardGone();

    act(() => set('inspection.cdpEnabled', false));
    press();

    expect(ran).toEqual([true, false]);
    expect(get('inspection.cdpEnabled')).toBe(false);
    expect(askCardShown()).toBe(false);
  });

  it('with Debug mode on, a press runs the act alone', () => {
    set('inspection.cdpEnabled', true);
    render(<ActHarness />);
    press();

    expect(ran).toEqual([true]);
    expect(askCardShown()).toBe(false);
  });

  it('asks only while Debug mode is off and the question is on', () => {
    render(<ActHarness />);
    expect(asks()).toBe('true');

    act(() => set('inspection.cdpEnabled', true));
    expect(asks()).toBe('false');

    act(() => {
      set('inspection.cdpEnabled', false);
      set('inspection.cdpAskBeforeEnable', false);
    });
    expect(asks()).toBe('false');
  });
});
