/**
 * The web host's workflow capabilities (the workflow runs plan,
 * Decisions log, S15): a signed-in tab runs a workflow itself, session
 * steps included, and stops a run a person started (S45), and declares
 * both; the anonymous public view has no wire a step could go out
 * through and declares that it runs none.
 * A signed-in tab authors session steps unless the build opts out
 * (Decisions log, S16 and S88).
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ publicView: false }));

vi.mock('@/host/public-view', () => ({ isPublicView: () => h.publicView }));

// Each case re-imports the install module cold, with the registry it
// registered into.
vi.setConfig({ testTimeout: 30_000 });

async function installed() {
  await import('@/host/install-capabilities');
  return import('@openheaders/core/capabilities');
}

describe('install-capabilities — workflows', () => {
  // The build's answer is a constant the bundler writes in; a test run
  // has no bundler, so each case states it.
  beforeEach(() => {
    vi.resetModules();
    h.publicView = false;
    vi.stubGlobal('__WORKFLOW_SESSION_AUTHORING__', false);
  });

  afterEach(() => vi.unstubAllGlobals());

  it('a signed-in tab runs workflows and their session steps, and stops a run a person started', async () => {
    const { hasCapability } = await installed();
    expect(hasCapability('workflowRunUnavailable')).toBe(false);
    expect(hasCapability('workflowSessionSteps')).toBe(true);
    expect(hasCapability('workflowRunStop')).toBe(true);
  });

  it('the serving host fires a session workflow’s schedule, for a signed-in tab and the public view alike', async () => {
    expect((await installed()).hasCapability('workflowSessionSchedule')).toBe(true);
    h.publicView = true;
    expect((await installed()).hasCapability('workflowSessionSchedule')).toBe(true);
  });

  it('the public view runs no workflow, so it stops none', async () => {
    h.publicView = true;
    const { hasCapability } = await installed();
    expect(hasCapability('workflowRunUnavailable')).toBe(true);
    expect(hasCapability('workflowSessionSteps')).toBe(false);
    expect(hasCapability('workflowRunStop')).toBe(false);
  });

  it('a build that opted out authors no session step', async () => {
    const { hasCapability } = await installed();
    expect(hasCapability('workflowSessionAuthoring')).toBe(false);
  });

  it('a build that did not opt out authors them in a signed-in tab, and never in the public view', async () => {
    vi.stubGlobal('__WORKFLOW_SESSION_AUTHORING__', true);
    expect((await installed()).hasCapability('workflowSessionAuthoring')).toBe(true);

    vi.resetModules();
    h.publicView = true;
    expect((await installed()).hasCapability('workflowSessionAuthoring')).toBe(false);
  });
});

// A mock runs in no browser: a signed-in tab's Start hands it to the
// place that serves the tab, and the tab's own engine runs none. The
// public view has no wire to hand anything over.
describe('install-capabilities — mocks', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubGlobal('__WORKFLOW_SESSION_AUTHORING__', false);
  });

  afterEach(() => vi.unstubAllGlobals());

  it('a signed-in tab’s Start honours its one place, and its own engine runs no mock', async () => {
    h.publicView = false;
    const { getCapability, hasCapability } = await installed();
    expect(getCapability('delegatedMockDispatch')?.()).toBe(true);
    expect(hasCapability('mockRunner')).toBe(false);
  });

  it('the public view honours no place for a mock', async () => {
    h.publicView = true;
    const { hasCapability } = await installed();
    expect(hasCapability('delegatedMockDispatch')).toBe(false);
    expect(hasCapability('mockRunner')).toBe(false);
  });
});

// The tab's page shares its host's realm: the host's start hands the
// identity mirror its workspace list, so the page declares no realm of
// its own — signed in or not.
describe('install-capabilities — the identity realm', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubGlobal('__WORKFLOW_SESSION_AUTHORING__', false);
  });

  afterEach(() => vi.unstubAllGlobals());

  it.each([false, true])('declares no realm of its own (public view: %s)', async (publicView) => {
    h.publicView = publicView;
    expect((await installed()).hasCapability('pageIdentityRealm')).toBe(false);
  });
});
