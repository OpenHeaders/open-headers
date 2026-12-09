/**
 * The worker's word on trust at arrival: a person is always at a
 * browser, so the hooks its boot installs say this device keeps trust —
 * what makes the inbound bridge hold a workspace a wire brings here.
 */

import { getOracleHostHooks, setOracleHostHooks } from '@openheaders/oracle/sync';
import { afterEach, describe, expect, it } from 'vitest';
import { installOracleHostHooks } from '@/background/bootstrap/oracle-host-hooks';

afterEach(() => {
  setOracleHostHooks({});
});

describe("the worker's oracle hooks", () => {
  it('say this device keeps trust at arrival', () => {
    expect(getOracleHostHooks().keepsArrivalTrust).toBeUndefined();

    installOracleHostHooks();

    expect(getOracleHostHooks().keepsArrivalTrust).toBe(true);
  });
});
