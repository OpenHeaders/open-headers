// @vitest-environment jsdom
/**
 * The compose bars' encoding picker — the body viewers' picker dress
 * on the MQTT encoding (Text / JSON over the divider, Base64 / Hex
 * under it) and the WebSocket format and byte-spelling pickers: the
 * trigger wears the glyph + the label in force + a chevron; the menu
 * lists glyph + label rows with the divider where the host puts it;
 * a pick hands the value back. On every surface the picker's button
 * takes focus after a pick, and an option with no glyph is its label
 * alone.
 */

import { EncodingSelect } from '@openheaders/ui/workbench/components/mqtt-request-editor/compose-parts';
import { EncodingPicker } from '@openheaders/ui/workbench/components/shared/EncodingPicker';
import {
  BinaryEncodingSelect,
  MessageFormatSelect,
} from '@openheaders/ui/workbench/components/websocket-request-editor/ws-format-parts';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

beforeAll(() => {
  class ResizeObserverStub implements ResizeObserver {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  const scope = globalThis as unknown as { ResizeObserver?: typeof ResizeObserver };
  if (typeof scope.ResizeObserver === 'undefined') {
    scope.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;
  }
});

afterEach(() => {
  cleanup();
});

/** The rows' labels — the glyph's own letters (the SVG's text, a
 *  prefix) stripped. */
const menuRows = (): string[] =>
  Array.from(document.querySelectorAll('.ant-dropdown-menu-item')).map((el) =>
    (el.textContent ?? '').slice(el.querySelector('svg')?.textContent?.length ?? 0),
  );
const dividers = (): number => document.querySelectorAll('.ant-dropdown-menu-item-divider').length;

async function openMenu(testId: string): Promise<void> {
  fireEvent.click(screen.getByTestId(testId));
  await waitFor(() => expect(document.querySelector('.ant-dropdown-menu')).not.toBeNull());
}

describe('encoding picker — the compose bars', () => {
  it('the MQTT encoding: glyph + label on the trigger, grammars over bytes in the menu, a pick hands the value back', async () => {
    const onChange = vi.fn();
    render(<EncodingSelect value="json" onChange={onChange} testId="mqtt-payload-format" />);
    const trigger = screen.getByTestId('mqtt-payload-format');
    expect(screen.getByTestId('mqtt-payload-format-label').textContent).toBe('JSON');
    expect(trigger.querySelector('svg')).not.toBeNull();
    await openMenu('mqtt-payload-format');
    expect(menuRows()).toEqual(['Text', 'JSON', 'Base64', 'Hexadecimal']);
    expect(dividers()).toBe(1);
    expect(document.querySelectorAll('.ant-dropdown-menu-item svg')).toHaveLength(4);
    // The glyph is aria-hidden, so the row's name is its label alone.
    fireEvent.click(screen.getByRole('menuitem', { name: 'Base64' }));
    expect(onChange).toHaveBeenCalledWith('base64');
  });

  it('the WebSocket format: four grammars over Binary; the byte spelling has no divider', async () => {
    render(<MessageFormatSelect value="text" onChange={() => {}} testId="websocket-message-format" />);
    await openMenu('websocket-message-format');
    expect(menuRows()).toEqual(['Text', 'JSON', 'XML', 'HTML', 'Binary']);
    expect(dividers()).toBe(1);
    cleanup();
    const onChange = vi.fn();
    render(<BinaryEncodingSelect value="hex" onChange={onChange} testId="websocket-binary-encoding" />);
    expect(screen.getByTestId('websocket-binary-encoding-label').textContent).toBe('Hexadecimal');
    await openMenu('websocket-binary-encoding');
    expect(menuRows()).toEqual(['Base64', 'Hexadecimal']);
    expect(dividers()).toBe(0);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Base64' }));
    expect(onChange).toHaveBeenCalledWith('base64');
  });
});

describe('encoding picker — on every surface', () => {
  it('gives its own button focus after a pick, so the keyboard stays where it was', async () => {
    render(<EncodingSelect value="json" onChange={() => {}} testId="mqtt-payload-format" />);
    const trigger = screen.getByTestId('mqtt-payload-format');
    expect(document.activeElement).not.toBe(trigger);
    await openMenu('mqtt-payload-format');

    fireEvent.click(screen.getByRole('menuitem', { name: 'Base64' }));

    expect(document.activeElement).toBe(trigger);
  });

  it('takes the key with a pick by Enter, so the key does not press the button that takes focus', async () => {
    const onChange = vi.fn();
    render(<EncodingSelect value="json" onChange={onChange} testId="mqtt-payload-format" />);
    await openMenu('mqtt-payload-format');

    const leftToTheBrowser = fireEvent.keyDown(screen.getByRole('menuitem', { name: 'Base64' }), {
      key: 'Enter',
      code: 'Enter',
      keyCode: 13,
    });

    expect(onChange).toHaveBeenCalledWith('base64');
    expect(leftToTheBrowser).toBe(false);
    expect(document.activeElement).toBe(screen.getByTestId('mqtt-payload-format'));
  });

  it('draws an option that has no glyph as its label alone, on the trigger and in the menu', async () => {
    const options = [
      { value: 'one', label: 'First' },
      { value: 'two', label: 'Second' },
    ];
    render(<EncodingPicker value="one" options={options} onChange={() => {}} testId="plain-picker" />);
    const trigger = screen.getByTestId('plain-picker');
    expect(screen.getByTestId('plain-picker-label').textContent).toBe('First');
    // The chevron is the trigger's only mark.
    expect(trigger.querySelectorAll('svg')).toHaveLength(1);
    await openMenu('plain-picker');
    expect(menuRows()).toEqual(['First', 'Second']);
    expect(document.querySelectorAll('.ant-dropdown-menu-item svg')).toHaveLength(0);
  });
});
