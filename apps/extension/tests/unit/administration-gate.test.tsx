/**
 * The page a host with no server-admin plane shows for one of a
 * server's domains: the domain's name with the desktop-app mark, the
 * domains the desktop app lists (never the Server domain, a standalone
 * server's alone), and the desktop teaser's own action.
 */

import { unregisterCapability } from '@openheaders/core/capabilities';
import AdministrationGate from '@openheaders/ui/workbench/components/server-admin/AdministrationGate';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../helpers/resize-observer';

vi.mock('@openheaders/ui/shared/desktop-teaser/update-feed', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  fetchLatestDesktopInstaller: () => Promise.resolve(null),
}));

beforeEach(() => {
  unregisterCapability('serverAdmin');
});

afterEach(() => {
  cleanup();
});

describe('AdministrationGate', () => {
  it('is titled by the domain’s own name, with the desktop-app mark', () => {
    const { unmount } = render(<AdministrationGate section="users" />);
    expect(screen.getByTestId('administration-desktop-gate-title').textContent).toBe('Users');
    expect(screen.getByTestId('desktop-app-badge').textContent).toBe('Desktop app');
    unmount();
    render(<AdministrationGate section="devices" />);
    expect(screen.getByTestId('administration-desktop-gate-title').textContent).toBe('Paired devices');
  });

  it('lists what the desktop app’s administration holds, one line a domain, and no Server domain', () => {
    render(<AdministrationGate section="git" />);
    expect(screen.getByText("What you'll unlock")).toBeTruthy();
    const lines = [...screen.getByTestId('administration-desktop-gate-unlocks').querySelectorAll('li')].map(
      (line) => line.textContent,
    );
    expect(lines).toEqual([
      'UsersDirectory, roles, and workspace access',
      'Paired devicesTokens, pairing, and signed-in sessions',
      'GitBind workspaces to repositories',
      'AuditQuery the audit trail',
    ]);
  });

  it('carries the desktop teaser’s own action for Administration', () => {
    render(<AdministrationGate section="audit" />);
    const page = screen.getByTestId('administration-desktop-gate');
    expect(page.getAttribute('data-teaser-feature')).toBe('serverAdmin');
    expect(page.contains(screen.getByTestId('desktop-teaser-cta'))).toBe(true);
    expect(screen.getByText('Other platforms and channels')).toBeTruthy();
  });
});
