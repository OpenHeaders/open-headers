/**
 * useOrgServesPublicCopies — whether the server an Org is bound to
 * serves a published copy to anyone with its link, on a mounted surface
 * of a page in a realm of its own.
 *
 * Pins:
 *   - the team's Org answers what its server's WELCOME said, on or off;
 *   - the reader follows the host's write of the kept word;
 *   - a server that said nothing, the device's own Org and no Org all
 *     answer "not said".
 */

import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { clearIdentitySnapshot } from '@openheaders/core/identity';
import { hostStorage, OH } from '@openheaders/core/storage';
import type { SyntheticIdentityRecord } from '@openheaders/core/types';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import type { FC } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@openheaders/core/bridge', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/core/bridge')>()),
  hostBridge: {
    call: vi.fn(() => new Promise(() => undefined)),
    subscribe: vi.fn(() => () => undefined),
    broadcast: vi.fn(),
    presence: vi.fn(),
  },
}));

import { useOrgServesPublicCopies } from '@openheaders/ui/shared/workspace-org/use-org-public-copies';
import { installBackingStorage } from '../../helpers/chrome-storage-backing';
import { everyFillEnded, seedBrowserJoinedToTheTeam, TEAM_ORG, TEAM_SERVER } from '../../helpers/said-acts';

let record: SyntheticIdentityRecord;

const Surface: FC<{ orgId: string | null }> = ({ orgId }) => (
  <span data-testid="said">{String(useOrgServesPublicCopies(orgId))}</span>
);

const said = (): string => screen.getByTestId('said').textContent ?? '';
const theHostKeeps = (serves: boolean): Promise<void> =>
  hostStorage.set(OH.backendPublicCopies, { [TEAM_SERVER.id]: serves });

beforeEach(async () => {
  installBackingStorage();
  clearIdentitySnapshot();
  registerCapability('pageIdentityRealm', () => true);
  record = await seedBrowserJoinedToTheTeam();
});

afterEach(async () => {
  cleanup();
  await everyFillEnded();
  unregisterCapability('pageIdentityRealm');
  clearIdentitySnapshot();
});

describe('useOrgServesPublicCopies', () => {
  it.each([true, false])("answers %s where the team's server said so", async (serves) => {
    await theHostKeeps(serves);

    render(<Surface orgId={TEAM_ORG.id} />);

    await waitFor(() => expect(said()).toBe(String(serves)));
  });

  it("follows the host's write of the kept word", async () => {
    await theHostKeeps(false);
    render(<Surface orgId={TEAM_ORG.id} />);
    await waitFor(() => expect(said()).toBe('false'));

    await act(() => theHostKeeps(true));

    await waitFor(() => expect(said()).toBe('true'));
  });

  it('answers "not said" where the server said nothing', async () => {
    render(<Surface orgId={TEAM_ORG.id} />);

    await act(everyFillEnded);

    expect(said()).toBe('null');
  });

  it('answers "not said" for the device\'s own Org and for no Org, whatever another server said', async () => {
    await theHostKeeps(false);

    const { rerender } = render(<Surface orgId={record.org.id} />);
    await act(everyFillEnded);
    expect(said()).toBe('null');

    rerender(<Surface orgId={null} />);
    expect(said()).toBe('null');
  });
});
