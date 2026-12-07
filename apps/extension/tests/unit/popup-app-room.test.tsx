/**
 * The popup's app and the two dialogs it mounts from the workbench —
 * What's New and the report dialog. Neither is the popup's own, so the
 * app asks for their room: the window is a dialog's height while one of
 * them is open.
 */

import App from '@openheaders/ui/popup/App';
import { PopupRoomProvider } from '@openheaders/ui/popup/room/PopupRoom';
import { buildIdentity } from '@openheaders/ui/shared/awareness/surface-identity';
import { SurfaceProvider } from '@openheaders/ui/shared/surface';
import { closeReportIssueDialog, openReportIssueDialog } from '@openheaders/ui/workbench/support/store';
import { act, cleanup, render } from '@testing-library/react';
import type React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { A_PERSON_WHO_HOLDS_EVERYTHING } from '../helpers/held-acts';

const { page, passThrough, nothingDrawn } = vi.hoisted(() => {
  /** The way to What's New the app handed its notification, and the close the modal was handed. */
  const page: { openWhatsNew: (() => void) | null; closeWhatsNew: (() => void) | null } = {
    openWhatsNew: null,
    closeWhatsNew: null,
  };
  const passThrough = ({ children }: { children: React.ReactNode }): React.ReactNode => children;
  const nothingDrawn = (): null => null;
  return { page, passThrough, nothingDrawn };
});

vi.mock('@openheaders/core/bridge', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@openheaders/core/bridge')>()),
  hostBridge: { presence: () => () => undefined },
}));
vi.mock('@openheaders/ui/context', () => ({
  EnvironmentProvider: passThrough,
  FilesProvider: passThrough,
  LiveVariablesProvider: passThrough,
  LiveWorkflowsProvider: passThrough,
  OAuthBundlesProvider: passThrough,
  PauseMarkersProvider: passThrough,
  RequestsProvider: passThrough,
  RuleProvider: passThrough,
  VaultProvider: passThrough,
  WorkspaceVariablesProvider: passThrough,
  useTheme: () => ({ isDarkMode: false, themeMode: 'light', setThemeMode: () => {}, toggleCompactMode: () => {} }),
}));
vi.mock('@openheaders/ui/shared/awareness', () => ({ AwarenessIdentityProvider: passThrough }));
vi.mock('@openheaders/ui/shared/hooks/readers/useActiveWorkspaceId', () => ({
  useActiveWorkspaceId: () => 'workspace-team',
}));
vi.mock('@openheaders/ui/shared/permissions/useHeldActs', () => ({
  useHeldActs: () => A_PERSON_WHO_HOLDS_EVERYTHING,
}));
vi.mock('@openheaders/ui/shared/product-telemetry', () => ({
  noteFeatureUsed: () => {},
  noteViewportSeen: () => {},
}));
vi.mock('@openheaders/ui/shared/notifications', () => ({
  useAppUpdateNotification: () => {},
  useDesktopAppSuggestion: () => {},
  useSeedNotifications: () => {},
  useUpdatedNotification: (openWhatsNew: () => void) => {
    page.openWhatsNew = openWhatsNew;
  },
}));
vi.mock('@openheaders/ui/workbench/components/template-input/VariablePopoverHost', () => ({
  VariablePopoverProvider: passThrough,
}));
vi.mock('@openheaders/ui/workbench/components/whats-new/WhatsNewModal', () => ({
  default: ({ onClose }: { onClose: () => void }) => {
    page.closeWhatsNew = onClose;
    return null;
  },
}));
vi.mock('@openheaders/ui/workbench/support', async () => ({
  ReportIssueDialog: nothingDrawn,
  useReportIssueDialog: (await import('@openheaders/ui/workbench/support/store')).useReportIssueDialog,
}));
vi.mock('@openheaders/ui/workbench/services/env-switcher', () => ({ EnvSwitcherProvider: passThrough }));
vi.mock('@openheaders/ui/popup/components/Footer', () => ({ default: nothingDrawn }));
vi.mock('@openheaders/ui/popup/components/Header', () => ({ default: nothingDrawn }));
vi.mock('@openheaders/ui/popup/components/KeyboardShortcutsOverlay', () => ({ default: nothingDrawn }));
vi.mock('@openheaders/ui/popup/components/OnboardingTour', () => ({ default: nothingDrawn }));
vi.mock('@openheaders/ui/popup/home/Home', () => ({ default: nothingDrawn }));
vi.mock('@openheaders/ui/popup/shortcuts/KeyboardNavContext', () => ({
  KeyboardNavProvider: passThrough,
  useKeyboardNav: () => ({
    isShortcutsOverlayVisible: false,
    setIsShortcutsOverlayVisible: () => {},
  }),
}));

const room = (): string | undefined => document.documentElement.dataset.popupRoom;

function openPopup(): void {
  render(
    <SurfaceProvider mode="popup">
      <PopupRoomProvider>
        <App resolveIdentity={() => buildIdentity({ appId: 'extension', surfaceKind: 'popup' })} />
      </PopupRoomProvider>
    </SurfaceProvider>,
  );
}

function called(way: (() => void) | null): () => void {
  if (!way) throw new Error('the app handed no way');
  return way;
}

beforeEach(() => {
  page.openWhatsNew = null;
  page.closeWhatsNew = null;
});

afterEach(() => {
  act(() => closeReportIssueDialog());
  cleanup();
  delete document.documentElement.dataset.popupRoom;
});

describe("the popup's app asks for the room of the workbench's dialogs", () => {
  it('has the home alone at rest', () => {
    openPopup();

    expect(room()).toBeUndefined();
  });

  it("What's New: while it is open", () => {
    openPopup();

    act(() => called(page.openWhatsNew)());
    expect(room()).toBe('dialog');

    act(() => called(page.closeWhatsNew)());
    expect(room()).toBeUndefined();
  });

  it('the report dialog: while it is open', () => {
    openPopup();

    act(() => openReportIssueDialog('bug'));
    expect(room()).toBe('dialog');

    act(() => closeReportIssueDialog());
    expect(room()).toBeUndefined();
  });
});
