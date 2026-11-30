// @vitest-environment jsdom
/**
 * The method picker a request and a mock's route share: the seven
 * verbs; a longer list while searching; a typed token as a "Use" row,
 * kept on this device and listed under "Custom" from then on; what the
 * method rule refuses said in words; the remove mark, which takes a
 * selected custom back to GET; and the device's list read again each
 * time the picker opens, so every picker offers what another kept.
 */

import HttpMethodSelect from '@openheaders/ui/workbench/components/shared/HttpMethodSelect';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ConfigProvider } from 'antd';
import type React from 'react';
import { useState } from 'react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';

const SAVED_KEY = 'oh.customHttpMethods';
const SEVEN = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'];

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
  window.localStorage.clear();
});

const Picker: React.FC<{ initial: string }> = ({ initial }) => {
  const [method, setMethod] = useState(initial);
  return (
    <ConfigProvider theme={{ token: { motion: false } }}>
      <HttpMethodSelect value={method} onChange={setMethod} />
      <output data-testid="method">{method}</output>
    </ConfigProvider>
  );
};

function renderPicker(initial: string): void {
  render(<Picker initial={initial} />);
}

function combobox(): HTMLElement {
  return screen.getByRole('combobox');
}

function open(): void {
  fireEvent.mouseDown(combobox());
  fireEvent.click(combobox());
}

function type(text: string): void {
  fireEvent.change(combobox(), { target: { value: text } });
}

/** The rows the list shows, as text. */
function rows(): string[] {
  return Array.from(document.querySelectorAll('.ant-select-item-option-content')).map((row) => row.textContent ?? '');
}

/** Press a row by its method. The list closes a moment after a pick. */
async function pick(method: string): Promise<void> {
  fireEvent.click(screen.getByText(method, { selector: '.ant-select-item-option-content *' }));
  await waitFor(() => expect(combobox().getAttribute('aria-expanded')).toBe('false'));
}

function method(): string | null {
  return screen.getByTestId('method').textContent;
}

function saved(): unknown {
  return JSON.parse(window.localStorage.getItem(SAVED_KEY) ?? '[]');
}

describe('the method picker', () => {
  it('offers the seven verbs, and reports a pick', async () => {
    renderPicker('GET');
    open();
    expect(rows()).toEqual(SEVEN);
    await pick('PUT');
    expect(method()).toBe('PUT');
    expect(saved()).toEqual([]);
  });

  it('offers a longer list while searching, typed in any case', async () => {
    renderPicker('GET');
    open();
    type('prop');
    expect(rows()).toEqual(['PROPFIND', 'Use PROP']);
    await pick('PROPFIND');
    expect(method()).toBe('PROPFIND');
    expect(saved()).toEqual(['PROPFIND']);
  });

  it('takes a typed token no list holds, keeps it on the device, and lists it under "Custom"', async () => {
    renderPicker('GET');
    open();
    type('archive');
    expect(rows()).toEqual(['Use ARCHIVE']);
    await pick('ARCHIVE');
    expect(method()).toBe('ARCHIVE');
    expect(saved()).toEqual(['ARCHIVE']);

    open();
    expect(screen.getByText('Custom')).toBeTruthy();
    expect(rows()).toEqual([...SEVEN, 'ARCHIVE']);
  });

  it('says why a verb the method rule refuses is not offered', () => {
    renderPicker('GET');
    open();
    type('trace');
    expect(rows()).toEqual([]);
    expect(screen.getByText(/can't be sent from a browser/).textContent).toContain('TRACE');
    type('two words');
    expect(rows()).toEqual([]);
    expect(screen.getByText(/letters, digits, and hyphens/)).toBeTruthy();
  });

  it('shows a stored method the device never saved, and its remove mark takes the picker back to GET', () => {
    renderPicker('REPORT');
    open();
    expect(rows()).toEqual([...SEVEN, 'REPORT']);
    fireEvent.click(screen.getByLabelText('Remove custom method REPORT'));
    expect(method()).toBe('GET');
    expect(rows()).toEqual(SEVEN);
  });

  it('removes a saved custom that is not selected, and leaves the pick alone', () => {
    window.localStorage.setItem(SAVED_KEY, JSON.stringify(['ARCHIVE', 'REPORT']));
    renderPicker('REPORT');
    open();
    fireEvent.click(screen.getByLabelText('Remove custom method ARCHIVE'));
    expect(method()).toBe('REPORT');
    expect(rows()).toEqual([...SEVEN, 'REPORT']);
    expect(saved()).toEqual(['REPORT']);
  });

  it('offers a custom another picker kept after this one was drawn', () => {
    renderPicker('POST');
    window.localStorage.setItem(SAVED_KEY, JSON.stringify(['ARCHIVE']));
    open();
    expect(rows()).toEqual([...SEVEN, 'ARCHIVE']);
    expect(method()).toBe('POST');
  });
});
