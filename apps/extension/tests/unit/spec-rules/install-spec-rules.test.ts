/**
 * How the workbench page stands to a spec's rules at boot: where the
 * manifest serves the rules' room the page installs the rules' runner
 * over that page's address and declares nothing; where it serves none
 * the page installs no runner and declares that the rules run elsewhere.
 * The install runs at import, so each case boots it afresh.
 */

import type { RulesFrameClientOptions } from '@openheaders/oracle-host-browser/spec-rules/rules-frame-client';
import type { SpecRulesHost } from '@openheaders/spec-rules/host';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const client: SpecRulesHost = {
  check: async () => ({ kind: 'findings', findings: [], leftOut: 0, rulesFile: { kind: 'none' } }),
  checkAgain: async () => ({ kind: 'findings', findings: [], leftOut: 0, rulesFile: { kind: 'none' } }),
  checkRulesFile: async () => ({ kind: 'read' }),
  checkRulesFileAgain: async () => ({ kind: 'read' }),
};

const h = vi.hoisted(() => {
  const page: { manifest: unknown } = { manifest: {} };
  return { page, createClient: vi.fn() };
});

vi.mock('@/types/browser', () => ({
  getBrowserAPI: () => ({
    runtime: { getManifest: () => h.page.manifest, getURL: (page: string) => `chrome-extension://ohtestid/${page}` },
  }),
}));
vi.mock('@openheaders/oracle-host-browser/spec-rules/rules-frame-client', () => ({
  createRulesFrameClient: (options: RulesFrameClientOptions) => h.createClient(options),
}));

async function boot(manifest: unknown) {
  h.page.manifest = manifest;
  const install = await import('@/host/install-spec-rules');
  const { getSpecRulesHost } = await import('@openheaders/spec-rules/host');
  const { hasCapability } = await import('@openheaders/core/capabilities');
  return { install, runner: getSpecRulesHost(), saysElsewhere: hasCapability('specRulesElsewhere') };
}

beforeEach(() => {
  vi.resetModules();
  h.createClient.mockReset();
  h.createClient.mockReturnValue(client);
});

describe('install-spec-rules', () => {
  it("installs the rules' runner over the room's own page where the manifest serves it", async () => {
    const { install, runner, saysElsewhere } = await boot({ sandbox: { pages: ['sandbox.html', 'spec-rules.html'] } });
    expect(h.createClient).toHaveBeenCalledExactlyOnceWith({
      source: { src: 'chrome-extension://ohtestid/spec-rules.html' },
      giveUpAfterMs: install.RULES_GIVE_UP_AFTER_MS,
      idleCloseMs: install.RULES_ROOM_IDLE_CLOSE_MS,
    });
    expect(runner).toBe(client);
    expect(saysElsewhere).toBe(false);
  });

  it('installs no runner and says the rules run elsewhere where the manifest serves no rules page', async () => {
    const { runner, saysElsewhere } = await boot({ sandbox: { pages: ['sandbox.html'] } });
    expect(h.createClient).not.toHaveBeenCalled();
    expect(runner).toBeNull();
    expect(saysElsewhere).toBe(true);
  });

  it('says the same of a manifest with no sandboxed page at all', async () => {
    const { runner, saysElsewhere } = await boot({});
    expect(runner).toBeNull();
    expect(saysElsewhere).toBe(true);
  });
});
