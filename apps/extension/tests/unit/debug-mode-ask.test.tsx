/**
 * Turning Debug mode on is asked first.
 *
 * A press that wants Debug mode on opens a card hung from the control: the
 * browser's debugging banner drawn, one sentence, and the word. Cancel, or
 * a second press, leaves everything as it was. The card's tick stops the
 * question — only together with the word — and from then on a press turns
 * Debug mode on at once. Turning it off is never asked.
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
