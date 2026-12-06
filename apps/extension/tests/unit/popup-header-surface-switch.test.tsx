/**
 * Popup header — the popup ⇄ side panel switch follows the host's
 * `surfaceSwitch` capability: a browser with no side panel shows no button
 * and hands the keys no action for it. The header no longer holds the
 * Rules switch: it sits on the interceptor's card of the home.
 */

import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import Header from '@openheaders/ui/popup/components/Header';
import { SurfaceProvider } from '@openheaders/ui/shared/surface';
import { cleanup, render, screen } from '@testing-library/react';
import { App as AntApp } from 'antd';
import { afterEach, describe, expect, it, vi } from 'vitest';

const SWITCH_LABEL = 'Switch to side panel (stays open as you browse)';

const { usePopupKeyActions } = vi.hoisted(() => ({ usePopupKeyActions: vi.fn() }));

vi.mock('@openheaders/ui/popup/shortcuts/KeyboardNavContext', () => ({ usePopupKeyActions }));
vi.mock('@openheaders/ui/popup/shortcuts/popup-shortcuts', () => ({ usePopupShortcutLabel: () => '' }));
vi.mock('@openheaders/ui/popup/components/WorkspacePill', () => ({ default: () => null }));
vi.mock('@openheaders/ui/shared/notifications', () => ({ NotificationsIcon: () => null }));

function renderHeader(): void {
  render(
    <SurfaceProvider mode="popup">
      <AntApp>
        <Header />
      </AntApp>
    </SurfaceProvider>,
  );
}

afterEach(() => {
  cleanup();
  unregisterCapability('surfaceSwitch');
  usePopupKeyActions.mockClear();
});

describe('popup Header — surface switch', () => {
  it('offers the switch and its shortcut action where the host has a side panel', () => {
    registerCapability('surfaceSwitch', () => true);
    renderHeader();
    expect(screen.getByLabelText(SWITCH_LABEL)).toBeTruthy();
    expect(usePopupKeyActions).toHaveBeenLastCalledWith({
      onOpenSettings: expect.any(Function),
      onToggleSurface: expect.any(Function),
    });
  });

  it('shows no switch and registers no shortcut action where it has none', () => {
    renderHeader();
    expect(screen.queryByLabelText(SWITCH_LABEL)).toBeNull();
    expect(usePopupKeyActions).toHaveBeenLastCalledWith({
      onOpenSettings: expect.any(Function),
      onToggleSurface: undefined,
    });
  });

  it("holds no switch: the Rules switch is the home's", () => {
    renderHeader();
    expect(screen.queryByRole('switch')).toBeNull();
  });
});
