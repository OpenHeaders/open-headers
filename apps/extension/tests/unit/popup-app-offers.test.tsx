/**
 * The popup's app, which the side panel mounts too — its one read of
 * what the person may write.
 *
 * Pins:
 *   - the app asks what the person holds on the ACTIVE workspace;
 *   - the answers worked out from it reach the tables and the tour:
 *     none for a read-only member, every one for who holds everything,
 *     and a person's own in between;
 *   - while the page does not know yet, every write is handed down.
 */

import type { WorkspaceAct } from '@openheaders/core/identity';
import App from '@openheaders/ui/popup/App';
import { usePopupOffers } from '@openheaders/ui/popup/offers/PopupOffersContext';
import { type PopupOffers, popupOffersOf } from '@openheaders/ui/popup/offers/popup-offers';
import { buildIdentity } from '@openheaders/ui/shared/awareness/surface-identity';
import { type HeldActs, heldActsKey, heldActsOfKey } from '@openheaders/ui/shared/permissions/held-acts';
import { SurfaceProvider } from '@openheaders/ui/shared/surface';
import { cleanup, render } from '@testing-library/react';
import type React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { A_PERSON_WHO_HOLDS_EVERYTHING, A_PERSON_WHO_ONLY_READS, aPersonWhoHolds } from '../helpers/held-acts';
import { everyPlace, offered } from '../helpers/offered-answers';

const { seen, page, passThrough, nothingDrawn } = vi.hoisted(() => {
  /** The answers each place of the app's tree was handed, by the place's name. */
  const seen: { tables: PopupOffers | null; tour: PopupOffers | null } = { tables: null, tour: null };
  /** The person at the page, and every workspace the app asked about. */
  const page: { held: HeldActs | null; asked: (string | null)[] } = { held: null, asked: [] };
  const passThrough = ({ children }: { children: React.ReactNode }): React.ReactNode => children;
  const nothingDrawn = (): null => null;
  return { seen, page, passThrough, nothingDrawn };
});

vi.mock('@openheaders/core/storage', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@openheaders/core/storage')>()),
  hostStorage: { get: async () => null, set: async () => undefined },
}));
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
  useHeldActs: (workspaceId: string | null) => {
    page.asked.push(workspaceId);
    if (!page.held) throw new Error('no person at the page');
    return page.held;
  },
}));
vi.mock('@openheaders/ui/shared/product-telemetry', () => ({
  noteFeatureUsed: () => {},
  noteViewportSeen: () => {},
}));
vi.mock('@openheaders/ui/shared/notifications', () => ({
  useAppUpdateNotification: () => {},
  useDesktopAppSuggestion: () => {},
  useSeedNotifications: () => {},
  useUpdatedNotification: () => {},
}));
vi.mock('@openheaders/ui/workbench/components/template-input/VariablePopoverHost', () => ({
  VariablePopoverProvider: passThrough,
}));
vi.mock('@openheaders/ui/workbench/components/whats-new/WhatsNewModal', () => ({ default: nothingDrawn }));
vi.mock('@openheaders/ui/workbench/support', () => ({ ReportIssueDialog: nothingDrawn }));
vi.mock('@openheaders/ui/workbench/services/env-switcher', () => ({ EnvSwitcherProvider: passThrough }));
vi.mock('@openheaders/ui/popup/components/Footer', () => ({ default: nothingDrawn }));
vi.mock('@openheaders/ui/popup/components/Header', () => ({ default: nothingDrawn }));
vi.mock('@openheaders/ui/popup/components/KeyboardShortcutsOverlay', () => ({ default: nothingDrawn }));
vi.mock('@openheaders/ui/popup/shortcuts/KeyboardNavContext', () => ({
  KeyboardNavProvider: passThrough,
  useKeyboardNav: () => ({
    containerRef: { current: null },
    isShortcutsOverlayVisible: false,
    setIsShortcutsOverlayVisible: () => {},
  }),
}));
// Where the three tables and the tour stand, a reader of the answers handed down.
vi.mock('@openheaders/ui/popup/components/RulesList', () => ({
  default: () => {
    seen.tables = usePopupOffers();
    return null;
  },
}));
vi.mock('@openheaders/ui/popup/components/OnboardingTour', () => ({
  default: () => {
    seen.tour = usePopupOffers();
    return null;
  },
}));

function openPopupAs(person: HeldActs): void {
  page.held = person;
  render(
    <SurfaceProvider mode="popup">
      <App resolveIdentity={() => buildIdentity({ appId: 'extension', surfaceKind: 'popup' })} />
    </SurfaceProvider>,
  );
}

function answersAt(place: PopupOffers | null): PopupOffers {
  if (!place) throw new Error('the place was not drawn');
  return place;
}

const PAUSES_ALONE: readonly WorkspaceAct[] = ['workspace:read', 'rule:pause'];

beforeEach(() => {
  seen.tables = null;
  seen.tour = null;
  page.held = null;
  page.asked = [];
});

afterEach(cleanup);

describe("the popup's one read of what the person may write", () => {
  it('asks about the active workspace and no other', () => {
    openPopupAs(A_PERSON_WHO_ONLY_READS);

    expect(page.asked.length).toBeGreaterThan(0);
    expect(new Set(page.asked)).toEqual(new Set(['workspace-team']));
  });

  it('hands a read-only member no write, at the tables and in the tour', () => {
    openPopupAs(A_PERSON_WHO_ONLY_READS);

    expect(offered(answersAt(seen.tables))).toEqual([]);
    expect(offered(answersAt(seen.tour))).toEqual([]);
  });

  it('hands who holds everything every write', () => {
    openPopupAs(A_PERSON_WHO_HOLDS_EVERYTHING);

    const tables = answersAt(seen.tables);
    expect(offered(tables)).toEqual(everyPlace(tables));
    expect(answersAt(seen.tour)).toEqual(tables);
  });

  it('hands every write while the page does not know yet what the person holds', () => {
    openPopupAs(heldActsOfKey(heldActsKey({ snapshot: null, ownRealm: true, workspaceId: 'workspace-team' })));

    const tables = answersAt(seen.tables);
    expect(offered(tables)).toEqual(everyPlace(tables));
    expect(answersAt(seen.tour)).toEqual(tables);
  });

  it("hands down the person's own answers: the two switches for who may only pause", () => {
    openPopupAs(aPersonWhoHolds(PAUSES_ALONE));

    expect(answersAt(seen.tables)).toEqual(popupOffersOf(aPersonWhoHolds(PAUSES_ALONE)));
    expect(offered(answersAt(seen.tables))).toEqual(['pauseRuleTree', 'rule.switchOnOff']);
  });
});
