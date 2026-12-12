/**
 * The purge a workspace's removal left, when the removal is undone (the
 * Permissions plan, section 5): spent where no removal of that workspace
 * is left in the log, left where one is, and never a reason for the undo
 * to reject.
 */

import {
  EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  type ExtensionWorkspaceSlot,
  type MutationEnvelope,
  type MutatorContext,
  PURGE_WORKSPACE_DATA,
  purgeWorkspaceDataIntent,
  removeExtensionWorkspace,
  type SideEffectIntent,
  setExtensionWorkspace,
} from '@openheaders/core/sync';
import { beforeEach, describe, expect, it } from 'vitest';
import { InMemoryMutationLog } from '../../../src/sync/mutation-log';
import { InMemoryPendingIntents } from '../../../src/sync/pending-intents';
import {
  spendPurgesOfRemovalsUndone,
  workspacesNoLongerRemoved,
} from '../../../src/sync/refusal/workspace-removal-purge';

const NOW = '2026-12-01T00:00:00.000Z';

let clock = 1_000;
const ctx = (): MutatorContext => ({
  workspaceId: EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  orgId: 'org-test',
  hlc: { physicalMs: clock++, logical: 0, nodeId: 'node-a' },
  surfaceId: 'workbench',
  deviceId: 'device-a',
});

const slot = (id: string, name: string): ExtensionWorkspaceSlot => ({
  id,
  kind: 'team',
  name,
  createdAt: NOW,
  updatedAt: NOW,
  orgId: 'org-test',
});

const added = (id: string, name: string): MutationEnvelope =>
  setExtensionWorkspace(ctx(), { slot: slot(id, name), orderKey: 'm' }).batch.mutations[0];
const removed = (id: string): MutationEnvelope => removeExtensionWorkspace(ctx(), { id }).batch.mutations[0];

/** An intents store whose drain can be made to fail. */
class SteppedIntents extends InMemoryPendingIntents {
  drainFails = false;

  override async drain(kind: string, key: string): Promise<SideEffectIntent | null> {
    if (this.drainFails) throw new Error('the intents cannot drain');
    return super.drain(kind, key);
  }
}

beforeEach(() => {
  clock = 1_000;
});

describe('the workspaces a taken removal no longer removes', () => {
  it('names a workspace whose only removal was taken out', () => {
    const gone = removed('ws-team');

    expect(workspacesNoLongerRemoved([gone], [added('ws-team', 'Team')])).toEqual(['ws-team']);
  });

  it('names none where the log keeps another removal of the workspace', () => {
    const gone = removed('ws-team');

    expect(workspacesNoLongerRemoved([gone], [added('ws-team', 'Team'), removed('ws-team')])).toEqual([]);
  });

  it('names each workspace once, and none for a write that removes no workspace', () => {
    const taken = [removed('ws-team'), added('ws-docs', 'Renamed'), removed('ws-team'), removed('ws-docs')];

    expect(workspacesNoLongerRemoved(taken, [])).toEqual(['ws-team', 'ws-docs']);
  });
});

describe('the purge of an undone removal', () => {
  let log: InMemoryMutationLog;
  let intents: SteppedIntents;

  /** The workspaces whose purge is unspent, by id: the store lists in an order of its own. */
  const pending = async (): Promise<string[]> =>
    (await intents.list())
      .filter((intent) => intent.kind === PURGE_WORKSPACE_DATA)
      .map((intent) => intent.key)
      .sort();

  beforeEach(async () => {
    log = new InMemoryMutationLog();
    intents = new SteppedIntents();
    await log.appendAll([added('ws-team', 'Team'), added('ws-docs', 'Docs')], 'inbound');
    await intents.enqueue(purgeWorkspaceDataIntent('ws-team', ctx().hlc));
    await intents.enqueue(purgeWorkspaceDataIntent('ws-docs', ctx().hlc));
  });

  it('is spent for the workspace alone', async () => {
    await spendPurgesOfRemovalsUndone({ log, intents }, [removed('ws-team')]);

    expect(await pending()).toEqual(['ws-docs']);
  });

  it('is left where the log keeps another removal of the workspace', async () => {
    await log.appendAll([removed('ws-team')], 'inbound');

    await spendPurgesOfRemovalsUndone({ log, intents }, [removed('ws-team')]);

    expect(await pending()).toEqual(['ws-docs', 'ws-team']);
  });

  it('is left where no removal was taken out', async () => {
    await spendPurgesOfRemovalsUndone({ log, intents }, [added('ws-team', 'Renamed')]);

    expect(await pending()).toEqual(['ws-docs', 'ws-team']);
  });

  it('is left, and nothing rejects, where the intents cannot be drained', async () => {
    intents.drainFails = true;

    await expect(spendPurgesOfRemovalsUndone({ log, intents }, [removed('ws-team')])).resolves.toBeUndefined();

    expect(await pending()).toEqual(['ws-docs', 'ws-team']);
  });
});
