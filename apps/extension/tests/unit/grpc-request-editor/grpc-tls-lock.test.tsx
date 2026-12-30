// @vitest-environment jsdom
/**
 * The lock before a gRPC address (`GrpcTlsLock`). Pins:
 *   - the drawing tells the state: the closed lock while TLS is on, the
 *     lock cut by a line while it is off, and the button is named by
 *     what a press does;
 *   - a press turns the lock through its caller;
 *   - under the pointer a popover says what a press does and the state
 *     the call is in now;
 *   - the popover's link opens the settings of TLS and trust and closes
 *     the popover; there is no link where the page hands none in.
 */

import '../../helpers/resize-observer';

import GrpcTlsLock from '@openheaders/ui/workbench/components/grpc-request-editor/GrpcTlsLock';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const onToggle = vi.fn();
const onOpenSettings = vi.fn();

const lock = (): HTMLElement => screen.getByTestId('grpc-tls-lock');
/** The lines drawn inside the lock's mark, outside any mask: one for the lock, a second for the cut. */
const strokes = (): number => lock().querySelectorAll('svg > path').length;
// A popover that is leaving is gone: this page never ends a leave, so it never gets the hidden mark.
const popover = (): HTMLElement | null =>
  document.querySelector<HTMLElement>('.ant-popover:not(.ant-popover-hidden):not(.ant-zoom-big-leave)');

async function hover(): Promise<void> {
  await act(async () => {
    fireEvent.mouseEnter(lock());
  });
  await waitFor(() => expect(screen.queryByTestId('grpc-tls-popover')).not.toBeNull());
}

describe('the lock before a gRPC address', () => {
  it('draws the closed lock while TLS is on and is named by what a press does', () => {
    render(<GrpcTlsLock tls onToggle={onToggle} />);

    expect(lock().getAttribute('data-tls')).toBe('on');
    expect(lock().getAttribute('aria-label')).toBe('Disable TLS');
    expect(strokes()).toBe(1);
    expect(lock().querySelector('mask')).toBeNull();
  });

  it('draws the lock cut by a line while TLS is off', () => {
    render(<GrpcTlsLock tls={false} onToggle={onToggle} />);

    expect(lock().getAttribute('data-tls')).toBe('off');
    expect(lock().getAttribute('aria-label')).toBe('Enable TLS');
    expect(strokes()).toBe(2);
    expect(lock().querySelector('mask')).not.toBeNull();
  });

  it('turns through its caller on a press', () => {
    render(<GrpcTlsLock tls onToggle={onToggle} />);

    fireEvent.click(lock());

    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('says under the pointer what a press does and the state now, in both states', async () => {
    const { rerender } = render(<GrpcTlsLock tls onToggle={onToggle} onOpenSettings={onOpenSettings} />);
    await hover();
    expect(screen.getByTestId('grpc-tls-popover').textContent).toBe(
      'Disable TLSThis call goes over a secured connection.TLS & trust settings',
    );

    rerender(<GrpcTlsLock tls={false} onToggle={onToggle} onOpenSettings={onOpenSettings} />);
    expect(screen.getByTestId('grpc-tls-popover').textContent).toBe(
      'Enable TLSThis call goes in plaintext, unsecured.TLS & trust settings',
    );
  });

  it('opens the settings from the popover’s link and closes the popover', async () => {
    render(<GrpcTlsLock tls onToggle={onToggle} onOpenSettings={onOpenSettings} />);
    await hover();

    await act(async () => {
      fireEvent.click(screen.getByTestId('grpc-tls-settings'));
    });

    expect(onOpenSettings).toHaveBeenCalledTimes(1);
    expect(onToggle).not.toHaveBeenCalled();
    await waitFor(() => expect(popover()).toBeNull());
  });

  it('has no link where the page hands no settings in', async () => {
    render(<GrpcTlsLock tls onToggle={onToggle} />);
    await hover();

    expect(screen.getByTestId('grpc-tls-popover').textContent).toBe(
      'Disable TLSThis call goes over a secured connection.',
    );
    expect(screen.queryByTestId('grpc-tls-settings')).toBeNull();
  });
});
