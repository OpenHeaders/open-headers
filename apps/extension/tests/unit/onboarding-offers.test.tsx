/**
 * What the onboarding page may offer the person to make.
 *
 * Pins:
 *   - the page asks what the person holds on the ACTIVE workspace, which
 *     every way out of the page opens;
 *   - a read-only member is offered no create and no Migrate, who holds
 *     everything is offered each, and a person's own answers in between;
 *   - while the page does not know yet, every offer is made.
 */

import type { WorkspaceAct } from '@openheaders/core/identity';
import { type HeldActs, heldActsKey, heldActsOfKey } from '@openheaders/ui/shared/permissions/held-acts';
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { A_PERSON_WHO_HOLDS_EVERYTHING, A_PERSON_WHO_ONLY_READS, aPersonWhoHolds } from '../helpers/held-acts';

const { page } = vi.hoisted(() => {
  /** The person at the page, and every workspace the page asked about. */
  const page: { held: HeldActs | null; asked: (string | null)[] } = { held: null, asked: [] };
  return { page };
});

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

import { useOnboardingOffers } from '@/onboarding/use-onboarding-offers';

const MAKES_RULES_ALONE: readonly WorkspaceAct[] = ['workspace:read', 'rule:create', 'rule:update'];

function offersFor(person: HeldActs): { newRule: boolean; newRequest: boolean; importDoor: boolean } {
  page.held = person;
  const { newRule, newRequest, importDoor } = renderHook(() => useOnboardingOffers()).result.current;
  return { newRule, newRequest, importDoor };
}

beforeEach(() => {
  page.held = null;
  page.asked = [];
});

describe("the onboarding page's read of what the person may make", () => {
  it('asks about the active workspace and no other', () => {
    offersFor(A_PERSON_WHO_ONLY_READS);
    expect(new Set(page.asked)).toEqual(new Set(['workspace-team']));
  });

  it('offers a read-only member no create and no Migrate', () => {
    expect(offersFor(A_PERSON_WHO_ONLY_READS)).toEqual({ newRule: false, newRequest: false, importDoor: false });
  });

  it('offers who holds everything each', () => {
    expect(offersFor(A_PERSON_WHO_HOLDS_EVERYTHING)).toEqual({ newRule: true, newRequest: true, importDoor: true });
  });

  it('offers a new rule alone to who may only make a rule', () => {
    expect(offersFor(aPersonWhoHolds(MAKES_RULES_ALONE))).toEqual({
      newRule: true,
      newRequest: false,
      importDoor: false,
    });
  });

  it('offers everything while the page does not know yet what the person holds', () => {
    const unknown = heldActsOfKey(heldActsKey({ snapshot: null, ownRealm: true, workspaceId: 'workspace-team' }));
    expect(offersFor(unknown)).toEqual({ newRule: true, newRequest: true, importDoor: true });
  });
});
