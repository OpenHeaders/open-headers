// @vitest-environment jsdom
/**
 * The mock header's address pill: after the address and its copy mark,
 * the mark that opens the address in a new request — drawn where the
 * tab can open one, and not where it cannot.
 */

import { MockAddress } from '@openheaders/ui/workbench/components/mock/MockRunControls';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const ADDRESS = 'http://127.0.0.1:8141';

afterEach(() => {
  cleanup();
});

describe("the mark on a mock's address that opens it in a new request", () => {
  it('stands after the address, named, and a press opens the request', () => {
    const onOpenRequest = vi.fn();
    render(<MockAddress address={ADDRESS} running onOpenRequest={onOpenRequest} />);

    const pill = screen.getByTestId('mock-editor-address');
    const mark = screen.getByTestId('mock-open-request');
    expect(pill.lastElementChild).toBe(mark);
    expect(mark.getAttribute('aria-label')).toBe('Open in new request');

    fireEvent.click(mark);
    expect(onOpenRequest).toHaveBeenCalledTimes(1);
  });

  it('stands on a stopped mock’s address too: the port is saved with the mock', () => {
    render(<MockAddress address={ADDRESS} running={false} onOpenRequest={() => undefined} />);
    expect(screen.getByTestId('mock-open-request')).toBeTruthy();
  });

  it('is not drawn where the tab opens no request', () => {
    render(<MockAddress address={ADDRESS} running />);
    expect(screen.queryByTestId('mock-open-request')).toBeNull();
    expect(screen.getByTestId('mock-editor-address').textContent).toContain(ADDRESS);
  });
});
