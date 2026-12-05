/**
 * Org-choice clamp (the server access plan A5, as gated S12). Pins:
 * on the JOINED web host the choice catalogue holds server Orgs only
 * and a stored preference naming the home Org is ignored (not
 * deleted — the resolution falls through to the server); the
 * extension keeps the full catalogue and honours the stored
 * preference; a web host with only its local Org (the A8 offline
 * mount) is untouched.
 *
 * The places a new workspace can be made in. Pins: a place is offered
 * only where its server lets the person make a workspace, in the
 * catalogue's order and through the same clamp; a new workspace lands
 * by default in the resolved preference where that place takes one,
 * else in the first place that does, and nowhere where none does.
 */

import { getIdentitySnapshot, orgCatalogue } from '@openheaders/core/identity';
import type { Org } from '@openheaders/core/types';
import { setCurrentHost } from '@openheaders/ui/shared/host-vocabulary';
import type { HeldServerActs } from '@openheaders/ui/shared/permissions/held-server-acts';
import {
  defaultPlaceForANewWorkspace,
  orgChoiceCatalogue,
  placesForANewWorkspace,
  resolveNewWorkspaceOrgId,
} from '@openheaders/ui/shared/workspace-org/org-choice';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { installSyntheticIdentityForTests } from './sync/_identity-test-setup';

const SERVER_ORG: Org = { id: 'org-server', name: 'Server', hostKind: 'daemon', isPrivate: false };

let teardown: () => void;

beforeEach(async () => {
  teardown = await installSyntheticIdentityForTests([], [SERVER_ORG]);
});

afterEach(() => {
  teardown();
  setCurrentHost('extension');
});

function homeOrgId(): string {
  const snapshot = getIdentitySnapshot();
  if (!snapshot) throw new Error('identity snapshot not installed');
  return snapshot.user.homeOrgId;
}

describe('orgChoiceCatalogue', () => {
  it('offers server Orgs only on the joined web host', () => {
    setCurrentHost('web');
    const choices = orgChoiceCatalogue(orgCatalogue(getIdentitySnapshot()));
    expect(choices.map((d) => d.id)).toEqual([SERVER_ORG.id]);
  });

  it('keeps the full catalogue on the extension host', () => {
    const choices = orgChoiceCatalogue(orgCatalogue(getIdentitySnapshot()));
    expect(choices.map((d) => d.id)).toEqual([homeOrgId(), SERVER_ORG.id]);
  });

  it('keeps the local Org on a web host that joined nothing', async () => {
    teardown();
    teardown = await installSyntheticIdentityForTests();
    setCurrentHost('web');
    const choices = orgChoiceCatalogue(orgCatalogue(getIdentitySnapshot()));
    expect(choices.map((d) => d.id)).toEqual([homeOrgId()]);
  });
});

describe('resolveNewWorkspaceOrgId', () => {
  it('ignores a stored home-Org preference on the joined web host', () => {
    setCurrentHost('web');
    expect(resolveNewWorkspaceOrgId(getIdentitySnapshot(), homeOrgId())).toBe(SERVER_ORG.id);
  });

  it('honours the stored home-Org preference on the extension host', () => {
    expect(resolveNewWorkspaceOrgId(getIdentitySnapshot(), homeOrgId())).toBe(homeOrgId());
  });

  it('resolves to the widest-reach Org with no stored preference on either host', () => {
    expect(resolveNewWorkspaceOrgId(getIdentitySnapshot(), null)).toBe(SERVER_ORG.id);
    setCurrentHost('web');
    expect(resolveNewWorkspaceOrgId(getIdentitySnapshot(), null)).toBe(SERVER_ORG.id);
  });

  it('keeps the home Org on a web host that joined nothing', async () => {
    teardown();
    teardown = await installSyntheticIdentityForTests();
    setCurrentHost('web');
    expect(resolveNewWorkspaceOrgId(getIdentitySnapshot(), homeOrgId())).toBe(homeOrgId());
  });
});

/** A person who may make a workspace on exactly the servers that speak for `orgIds`. */
function makesWorkspacesOn(orgIds: readonly string[]): HeldServerActs {
  return {
    key: orgIds.join(' '),
    known: true,
    holds: (act, orgId) => act === 'workspace:create' && orgIds.includes(orgId),
  };
}

describe('placesForANewWorkspace', () => {
  const placesFor = (held: HeldServerActs): string[] =>
    placesForANewWorkspace(orgCatalogue(getIdentitySnapshot()), held).map((d) => d.id);

  it('offers every place whose server lets the person make a workspace, in the catalogue order', () => {
    expect(placesFor(makesWorkspacesOn([SERVER_ORG.id, homeOrgId()]))).toEqual([homeOrgId(), SERVER_ORG.id]);
  });

  it('leaves out a server that does not let the person make one', () => {
    expect(placesFor(makesWorkspacesOn([homeOrgId()]))).toEqual([homeOrgId()]);
  });

  it('asks the act of a new workspace, and no other act of a server', () => {
    const held: HeldServerActs = { key: '', known: true, holds: (act) => act !== 'workspace:create' };

    expect(placesFor(held)).toEqual([]);
  });

  it('offers no place on the joined web host where its server does not let the person make one', () => {
    setCurrentHost('web');

    expect(placesFor(makesWorkspacesOn([homeOrgId()]))).toEqual([]);
    expect(placesFor(makesWorkspacesOn([SERVER_ORG.id]))).toEqual([SERVER_ORG.id]);
  });
});

describe('defaultPlaceForANewWorkspace', () => {
  const places = (held: HeldServerActs) => placesForANewWorkspace(orgCatalogue(getIdentitySnapshot()), held);

  it('is the resolved preference where a workspace can be made there', () => {
    const offered = places(makesWorkspacesOn([homeOrgId(), SERVER_ORG.id]));

    expect(defaultPlaceForANewWorkspace(offered, SERVER_ORG.id)).toBe(SERVER_ORG.id);
  });

  it('is the first place that takes one where the resolved preference takes none', () => {
    const offered = places(makesWorkspacesOn([homeOrgId()]));

    expect(defaultPlaceForANewWorkspace(offered, SERVER_ORG.id)).toBe(homeOrgId());
    expect(defaultPlaceForANewWorkspace(offered, null)).toBe(homeOrgId());
  });

  it('is no place where none takes a new workspace', () => {
    expect(defaultPlaceForANewWorkspace(places(makesWorkspacesOn([])), SERVER_ORG.id)).toBeNull();
  });
});
