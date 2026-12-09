/**
 * Where the tab's scripts run, as the script editor reads it: a signed
 * tab declares the engine's room; the anonymous public view runs no
 * script and declares nothing.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ publicView: false }));

vi.mock('@/host/public-view', () => ({ isPublicView: () => h.publicView }));

// Each case re-imports the install module cold, with the registry it
// registered into.
vi.setConfig({ testTimeout: 30_000 });

async function installed() {
  await import('@/host/install-script-engine-room');
  return import('@openheaders/core/capabilities');
}

describe('install-script-engine-room', () => {
  beforeEach(() => {
    vi.resetModules();
    h.publicView = false;
  });

  it("a signed tab declares that its scripts run in the engine's room", async () => {
    const { getCapability } = await installed();
    expect(getCapability('scriptEngineRoom')?.()).toBe(true);
  });

  it('the public view declares nothing', async () => {
    h.publicView = true;
    const { hasCapability } = await installed();
    expect(hasCapability('scriptEngineRoom')).toBe(false);
  });
});
