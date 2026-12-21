import { afterEach, describe, expect, it } from 'vitest';
import {
  FREE_SEAT_LIMIT,
  FREE_SERVICE_ACCOUNT_LIMIT,
  getLicenseSeatLimit,
  getLicenseSnapshot,
  getServiceAccountLimit,
  type LicensedSnapshot,
  type LicenseSnapshot,
  seatLimitFromLicenseSnapshot,
  setLicenseSnapshotProvider,
} from '../../src/licensing';

const LICENSED_BASE: Omit<LicensedSnapshot, 'status'> = {
  licenseId: 'lic-0001',
  licensee: { name: 'Ada Example', org: 'OpenHeaders', email: 'ada@openheaders.io' },
  seats: 40,
  entitlements: [],
  validUntil: Date.UTC(2026, 6, 1),
  graceEndsAt: Date.UTC(2026, 6, 22),
};

afterEach(() => {
  setLicenseSnapshotProvider(null);
});

describe('license seat seam', () => {
  it('defaults to unlicensed / the free limit with no provider installed', () => {
    expect(getLicenseSnapshot()).toEqual({ status: 'unlicensed' });
    expect(getLicenseSeatLimit()).toBe(FREE_SEAT_LIMIT);
  });

  it('admits the free seats plus the paid ones while licensed and in grace', () => {
    for (const status of ['licensed', 'grace'] as const) {
      setLicenseSnapshotProvider(() => ({ status, ...LICENSED_BASE }));
      expect(getLicenseSeatLimit()).toBe(FREE_SEAT_LIMIT + 40);
      setLicenseSnapshotProvider(() => ({ status, ...LICENSED_BASE, seats: 4 }));
      expect(getLicenseSeatLimit()).toBe(10);
    }
  });

  it('reverts to the free limit on expired, invalid, and unlicensed', () => {
    const cases: LicenseSnapshot[] = [
      { status: 'expired', ...LICENSED_BASE },
      { status: 'invalid', reason: 'unknown-kid' },
      { status: 'unlicensed' },
    ];
    for (const snapshot of cases) {
      setLicenseSnapshotProvider(() => snapshot);
      expect(getLicenseSeatLimit()).toBe(FREE_SEAT_LIMIT);
    }
  });

  it('never lets a personal-seat artifact feed the pool limit', () => {
    for (const status of ['licensed', 'grace'] as const) {
      setLicenseSnapshotProvider(() => ({ status, ...LICENSED_BASE, kind: 'personal-seat', seats: 1 }));
      expect(getLicenseSeatLimit()).toBe(FREE_SEAT_LIMIT);
    }
  });

  it('derives at consume time — a provider swap changes the next read', () => {
    let snapshot: LicenseSnapshot = { status: 'licensed', ...LICENSED_BASE };
    setLicenseSnapshotProvider(() => snapshot);
    expect(getLicenseSeatLimit()).toBe(FREE_SEAT_LIMIT + 40);
    snapshot = { status: 'expired', ...LICENSED_BASE };
    expect(getLicenseSeatLimit()).toBe(FREE_SEAT_LIMIT);
  });

  it('reads the same limit from a snapshot in hand, for a surface that shows it', () => {
    const paidFour = { ...LICENSED_BASE, seats: 4 };
    expect(seatLimitFromLicenseSnapshot({ status: 'licensed', ...paidFour })).toBe(10);
    expect(seatLimitFromLicenseSnapshot({ status: 'grace', ...paidFour })).toBe(10);
    expect(seatLimitFromLicenseSnapshot({ status: 'expired', ...paidFour })).toBe(FREE_SEAT_LIMIT);
    expect(seatLimitFromLicenseSnapshot({ status: 'invalid', reason: 'bad-signature' })).toBe(FREE_SEAT_LIMIT);
    expect(seatLimitFromLicenseSnapshot({ status: 'unlicensed' })).toBe(FREE_SEAT_LIMIT);
    expect(seatLimitFromLicenseSnapshot({ status: 'licensed', ...paidFour, kind: 'personal-seat' })).toBe(
      FREE_SEAT_LIMIT,
    );
  });
});

describe('service account cap seam (the access-foundation plan decision e)', () => {
  it('holds the free bound with no provider installed', () => {
    expect(getServiceAccountLimit()).toBe(FREE_SERVICE_ACCOUNT_LIMIT);
  });

  it('ANY paid org license — licensed or grace — lifts the cap entirely', () => {
    for (const status of ['licensed', 'grace'] as const) {
      setLicenseSnapshotProvider(() => ({ status, ...LICENSED_BASE }));
      expect(getServiceAccountLimit()).toBe(Number.POSITIVE_INFINITY);
    }
  });

  it('reverts to the free bound on expired, invalid, and unlicensed', () => {
    const cases: LicenseSnapshot[] = [
      { status: 'expired', ...LICENSED_BASE },
      { status: 'invalid', reason: 'unknown-kid' },
      { status: 'unlicensed' },
    ];
    for (const snapshot of cases) {
      setLicenseSnapshotProvider(() => snapshot);
      expect(getServiceAccountLimit()).toBe(FREE_SERVICE_ACCOUNT_LIMIT);
    }
  });

  it('a personal seat lifts nothing — same posture as the pool limit', () => {
    for (const status of ['licensed', 'grace'] as const) {
      setLicenseSnapshotProvider(() => ({ status, ...LICENSED_BASE, kind: 'personal-seat', seats: 1 }));
      expect(getServiceAccountLimit()).toBe(FREE_SERVICE_ACCOUNT_LIMIT);
    }
  });
});
