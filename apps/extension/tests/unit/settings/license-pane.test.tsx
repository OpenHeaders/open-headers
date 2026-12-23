// @vitest-environment jsdom
/**
 * Settings › Application › License — the seats a server admits, the
 * seats in use, and the paid seats that would cover the people past
 * them, with a key and with none.
 *
 * Pins:
 *   - the "Seats" section stands in every state, first under the notice;
 *   - the first 6 seats are free and a key's seats are counted on top of
 *     them while it holds, never once it has ended;
 *   - the row of the seats needed says none below the limit, one for
 *     each person at it, and the number that covers everyone above it;
 *   - the bar fills with the seats in use, amber at the limit and red
 *     above it;
 *   - the key's own number is said as its paid seats, in the License
 *     section, which stands only with a key;
 *   - a key that changes while the page stands open keeps the count;
 *   - a host with no server-admin plane (the extension) keeps the page
 *     in the list and shows the desktop teaser, asking no server; a
 *     member on a host that has the plane still sees no page;
 *   - the page's description says who holds a seat.
 */

import '../../helpers/resize-observer';
import '@openheaders/ui/workbench/settings/categories';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import type { LicenseSnapshot } from '@openheaders/core/licensing';
import { DEFAULT_LOCALE, getTranslator } from '@openheaders/i18n';
import LicensePane from '@openheaders/ui/workbench/settings/components/license-pane';
import { getCategory } from '@openheaders/ui/workbench/settings/registry';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { App as AntApp, theme } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockCall, mockSubscribe } = vi.hoisted(() => ({
  mockCall: vi.fn(),
  mockSubscribe: vi.fn(),
}));

vi.mock('@openheaders/core/bridge', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@openheaders/core/bridge')>();
  return {
    ...actual,
    hostBridge: { call: mockCall, subscribe: mockSubscribe, broadcast: vi.fn(), presence: vi.fn() },
  };
});

vi.mock('@openheaders/ui/shared/product-telemetry', () => ({
  trackProductTelemetryEvent: vi.fn(),
  noteUpgradeCtaShown: vi.fn(),
  noteFeatureUsed: vi.fn(),
}));

vi.mock('@openheaders/ui/shared/desktop-teaser/update-feed', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  fetchLatestDesktopInstaller: () => Promise.resolve(null),
}));

const KEY_OF_FOUR = {
  licenseId: 'lic-0001',
  licensee: { name: 'John Doe', org: 'OpenHeaders', email: 'john.doe@openheaders.io' },
  seats: 4,
  entitlements: [],
  validUntil: Date.UTC(2099, 0, 1),
  graceEndsAt: Date.UTC(2099, 0, 22),
};
const ACTIVE: LicenseSnapshot = { status: 'licensed', ...KEY_OF_FOUR };
const IN_GRACE: LicenseSnapshot = { status: 'grace', ...KEY_OF_FOUR };
const ENDED: LicenseSnapshot = { status: 'expired', ...KEY_OF_FOUR };
const NO_KEY: LicenseSnapshot = { status: 'unlicensed' };
const NOT_USABLE: LicenseSnapshot = { status: 'invalid', reason: 'bad-signature' };

let pushSnapshot: (next: LicenseSnapshot) => void = () => {};

async function openPage(snapshot: LicenseSnapshot, seatsInUse: number): Promise<void> {
  mockCall.mockResolvedValue({ snapshot, seatsInUse });
  const category = getCategory('license');
  if (!category) throw new Error('the License page is not registered');
  render(
    <AntApp>
      <LicensePane category={category} defs={[]} />
    </AntApp>,
  );
  await screen.findByTestId('license-seats-admits');
}

const said = (testId: string): string => screen.getByTestId(testId).textContent ?? '';

const bar = (): HTMLElement => within(screen.getByTestId('license-seats-in-use')).getByRole('progressbar');

/** The colour the bar is given, `''` where it wears the theme's own. */
function barColour(): string {
  const track = bar().querySelector<HTMLElement>('.ant-progress-track');
  if (!track) throw new Error('the bar has no track');
  return track.style.getPropertyValue('--progress-line-stroke-color');
}

beforeEach(() => {
  registerCapability('serverAdmin', () => true);
  mockCall.mockReset();
  mockSubscribe.mockReset();
  mockSubscribe.mockImplementation((_channel: string, listener: (next: LicenseSnapshot) => void) => {
    pushSnapshot = listener;
    return () => {};
  });
});

afterEach(() => {
  cleanup();
  unregisterCapability('serverAdmin');
});

describe('the License page — seats', () => {
  it('with no key: the free seats, the seats in use, and no paid seat needed below the limit', async () => {
    await openPage(NO_KEY, 4);
    expect(mockCall).toHaveBeenCalledWith('oh.daemon.license.status');
    expect(said('license-seats-admits')).toBe('Admits:6 seats, all free');
    expect(said('license-seats-in-use')).toBe('In use:4 of 6');
    expect(said('license-seats-needed')).toBe('Paid seats needed:None: 2 seats are open');
    expect(screen.queryByTestId('license-paid-seats')).toBeNull();
  });

  it('with no key at the limit: one paid seat for each person added', async () => {
    await openPage(NO_KEY, 6);
    expect(said('license-seats-in-use')).toBe('In use:6 of 6');
    expect(said('license-seats-needed')).toBe('Paid seats needed:1 for each person you add');
  });

  it('a key that is not usable reads as no key', async () => {
    await openPage(NOT_USABLE, 5);
    expect(said('license-seats-admits')).toBe('Admits:6 seats, all free');
    expect(said('license-seats-needed')).toBe('Paid seats needed:None: 1 seat is open');
    expect(screen.queryByTestId('license-paid-seats')).toBeNull();
  });

  it('with a key of 4: its seats stand on top of the 6 free ones, active or in grace', async () => {
    await openPage(ACTIVE, 7);
    expect(said('license-seats-admits')).toBe('Admits:10 seats (the first 6 are free)');
    expect(said('license-seats-in-use')).toBe('In use:7 of 10');
    expect(said('license-seats-needed')).toBe('Paid seats needed:None: 3 seats are open');
    expect(said('license-paid-seats')).toBe('Paid seats:4');
    cleanup();
    await openPage(IN_GRACE, 10);
    expect(said('license-seats-admits')).toBe('Admits:10 seats (the first 6 are free)');
    expect(said('license-seats-in-use')).toBe('In use:10 of 10');
    expect(said('license-seats-needed')).toBe('Paid seats needed:1 more for each person you add');
  });

  it('with an ended key: the free seats alone, and the paid seats that cover the people here', async () => {
    await openPage(ENDED, 8);
    expect(said('license-seats-admits')).toBe('Admits:6 seats, all free');
    expect(said('license-seats-in-use')).toBe('In use:8 of 6');
    expect(said('license-seats-needed')).toBe('Paid seats needed:2, to cover the 8 seats in use');
    expect(said('license-paid-seats')).toBe('Paid seats:4, ended with the license');
  });

  it('with an ended key and room in the free seats: no paid seat is needed', async () => {
    await openPage(ENDED, 5);
    expect(said('license-seats-in-use')).toBe('In use:5 of 6');
    expect(said('license-seats-needed')).toBe('Paid seats needed:None: 1 seat is open');
  });

  it('a key that changes while the page stands open keeps the count of seats in use', async () => {
    await openPage(NO_KEY, 6);
    act(() => pushSnapshot(ACTIVE));
    expect(said('license-seats-admits')).toBe('Admits:10 seats (the first 6 are free)');
    expect(said('license-seats-in-use')).toBe('In use:6 of 10');
    expect(said('license-seats-needed')).toBe('Paid seats needed:None: 4 seats are open');
    expect(said('license-paid-seats')).toBe('Paid seats:4');
  });

  it('the bar fills with the seats in use, amber at the limit and red above it', async () => {
    const { colorWarning, colorError } = theme.getDesignToken();
    await openPage(NO_KEY, 4);
    expect(bar().getAttribute('aria-valuenow')).toBe('66');
    expect(barColour()).toBe('');
    cleanup();
    await openPage(NO_KEY, 6);
    expect(bar().getAttribute('aria-valuenow')).toBe('100');
    expect(barColour()).toBe(colorWarning);
    cleanup();
    await openPage(ENDED, 8);
    expect(bar().getAttribute('aria-valuenow')).toBe('100');
    expect(barColour()).toBe(colorError);
  });
});

describe('the License page — where a host shows it', () => {
  const asked = (daemonAdmin: 'admin' | 'denied'): boolean | undefined =>
    getCategory('license')?.when?.({ daemonAdmin });

  it('a host with the server-admin plane shows it to an administrator and hides it from a member', () => {
    expect(asked('admin')).toBe(true);
    expect(asked('denied')).toBe(false);
  });

  it('a host with no server-admin plane keeps it in the list', () => {
    unregisterCapability('serverAdmin');
    expect(asked('denied')).toBe(true);
  });

  it('a host with no server-admin plane shows the desktop teaser and asks no server', () => {
    unregisterCapability('serverAdmin');
    // The teaser's own action reads the host's backends; none of its reads settles here.
    mockCall.mockReturnValue(new Promise(() => {}));
    const category = getCategory('license');
    if (!category) throw new Error('the License page is not registered');
    render(
      <AntApp>
        <LicensePane category={category} defs={[]} />
      </AntApp>,
    );
    const teaser = screen.getByTestId('desktop-teaser');
    expect(teaser.getAttribute('data-teaser-feature')).toBe('license');
    expect(teaser.textContent).toContain('License');
    expect(teaser.textContent).toContain(
      'A server admits its first 6 people free, and a license adds seats for a larger team. The desktop app runs a server of your own, and manages its seats and its license.',
    );
    expect(teaser.contains(screen.getByTestId('desktop-teaser-cta'))).toBe(true);
    expect(screen.queryByTestId('license-seats-admits')).toBeNull();
    expect(mockCall).not.toHaveBeenCalledWith('oh.daemon.license.status');
  });

  it('its description says who holds a seat', () => {
    const descriptionKey = getCategory('license')?.descriptionKey;
    if (!descriptionKey) throw new Error('the License page has no description');
    expect(getTranslator(DEFAULT_LOCALE)(descriptionKey)).toContain(
      'Every user holds a seat until deactivated, signed in or not.',
    );
  });
});
