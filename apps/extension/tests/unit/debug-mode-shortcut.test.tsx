/**
 * Cross-surface Debug mode toggle shortcut.
 *
 * `useDebugModeShortcut` (mounted by the shared DebugModePill on every
 * surface) declares one binding on the page's keymap: with Debug mode off
 * the chord is the caller's press (the control's own, which asks first),
 * with it on the chord turns it off. It's gated on the `cdpInspection`
 * capability, and a "D" typed into a field or a code editor stays there.
 */

import '@openheaders/ui/workbench/settings/schema/inspection';
import '@openheaders/ui/workbench/settings/schema/keyboard';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { useDebugModeShortcut } from '@openheaders/ui/shared/debug-mode';
import type { DictStorage, SettingScope } from '@openheaders/ui/workbench/settings/storage/adapter';
import {
  __resetStoreForTests,
  configureSettingsStorage,
  get,
  initSettingsStore,
  set,
} from '@openheaders/ui/workbench/settings/store';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

class NoopDictStorage implements DictStorage {
  async load(_scope: SettingScope): Promise<Record<string, unknown>> {
    return {};
  }
  async save(): Promise<void> {}
  subscribe(): () => void {
    return () => {};
  }
}

const turnOn = vi.fn();

function Harness(): null {
  useDebugModeShortcut(turnOn);
  return null;
}

function pressShiftD(): void {
  document.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'D', code: 'KeyD', shiftKey: true, bubbles: true, cancelable: true }),
  );
}

beforeEach(async () => {
  __resetStoreForTests();
  configureSettingsStorage(new NoopDictStorage());
  await initSettingsStore();
  set('inspection.cdpEnabled', false);
  turnOn.mockReset();
});

afterEach(() => {
  cleanup();
  unregisterCapability('cdpInspection');
  __resetStoreForTests();
});

describe('Debug mode toggle shortcut', () => {
  it('hands turning on to the caller’s press, and writes nothing itself', () => {
    registerCapability('cdpInspection', () => true);
    render(<Harness />);

    pressShiftD();
    expect(turnOn).toHaveBeenCalledTimes(1);
    expect(get('inspection.cdpEnabled')).toBe(false);
  });

  it('turns Debug mode off itself, with no press of the caller’s', () => {
    registerCapability('cdpInspection', () => true);
    set('inspection.cdpEnabled', true);
    render(<Harness />);

    pressShiftD();
    expect(get('inspection.cdpEnabled')).toBe(false);
    expect(turnOn).not.toHaveBeenCalled();
  });

  it('does nothing without the cdpInspection capability', () => {
    render(<Harness />);
    pressShiftD();
    expect(turnOn).not.toHaveBeenCalled();
    expect(get('inspection.cdpEnabled')).toBe(false);
  });

  it('ignores the chord while a text field is focused', () => {
    registerCapability('cdpInspection', () => true);
    render(
      <>
        <Harness />
        <input data-testid="field" />
      </>,
    );
    (screen.getByTestId('field') as HTMLInputElement).focus();

    pressShiftD();
    expect(turnOn).not.toHaveBeenCalled();
    expect(get('inspection.cdpEnabled')).toBe(false);
  });

  it('leaves a "D" typed into a code editor to the editor', () => {
    registerCapability('cdpInspection', () => true);
    set('inspection.cdpEnabled', true);
    render(
      <>
        <Harness />
        <div className="monaco-editor">
          <div className="native-edit-context" role="textbox" tabIndex={0} data-testid="editor" />
        </div>
      </>,
    );
    screen.getByTestId('editor').focus();

    pressShiftD();
    expect(get('inspection.cdpEnabled')).toBe(true);
    expect(turnOn).not.toHaveBeenCalled();
  });
});
