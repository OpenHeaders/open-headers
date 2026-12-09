/**
 * A variable card's Save, by where the variable is kept — `runUpdate`
 * and `runCreate`.
 *
 * Pins:
 *   - a collection's variable, changed or made, is written through the
 *     writer of the tree its collection is in, with every other variable
 *     of that collection kept;
 *   - a collection no list holds is "not found", and nothing is written;
 *   - an environment's variable and the workspace's go to their own
 *     writers.
 */

import type { Collection, Environment, Variable } from '@openheaders/core/types';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import type { UseVariableMutatorApi } from '@openheaders/ui/shared/hooks/mutators/useVariableMutator';
import type { CollectionFamilies, CollectionFamily } from '@openheaders/ui/shared/variables';
import {
  type CreateSnapshot,
  runCreate,
  runUpdate,
  type UpdateSnapshot,
} from '@openheaders/ui/workbench/components/template-input/variable-popover-save';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const t: Translate = (key) => key;

const aVariable = (name: string, value: string): Variable => ({ uid: `var-${name}`, name, value, type: 'default' });

const aCollection = (uid: string, path: string, variables: Variable[]): Collection => ({
  schemaVersion: 5,
  uid,
  path,
  name: uid,
  variables,
  pinnedEnvironmentIds: [],
  defaultEnvironmentId: null,
});

const KEPT = aVariable('host', 'api.openheaders.io');
const TOKEN = aVariable('token', 'first');

const COLLECTIONS: CollectionFamilies = {
  ruleCollections: [aCollection('colrule0', 'rules/team', [KEPT, TOKEN])],
  requestCollections: [aCollection('colreq00', 'requests/team', [KEPT, TOKEN])],
  templateCollections: [aCollection('coltmpl0', 'templates/team', [KEPT, TOKEN])],
};

const STAGING: Environment = { schemaVersion: 5, uid: 'envstage', name: 'staging', variables: [KEPT, TOKEN] };

const UPDATE: UpdateSnapshot = {
  environments: [STAGING],
  workspaceVariables: { schemaVersion: 5, variables: [KEPT, TOKEN] },
  vault: { schemaVersion: 5, secrets: [] },
  collections: COLLECTIONS,
};

const CREATE: CreateSnapshot = {
  activeEnvironment: STAGING,
  workspaceVariables: UPDATE.workspaceVariables,
  vault: UPDATE.vault,
  collections: COLLECTIONS,
};

const mutator = {
  replaceWorkspaceVariables: vi.fn<UseVariableMutatorApi['replaceWorkspaceVariables']>(),
  replaceEnvironmentVariables: vi.fn<UseVariableMutatorApi['replaceEnvironmentVariables']>(),
  replaceCollectionVariables: vi.fn<UseVariableMutatorApi['replaceCollectionVariables']>(),
  replaceRequestCollectionVariables: vi.fn<UseVariableMutatorApi['replaceRequestCollectionVariables']>(),
  replaceTemplateCollectionVariables: vi.fn<UseVariableMutatorApi['replaceTemplateCollectionVariables']>(),
  replaceVault: vi.fn<UseVariableMutatorApi['replaceVault']>(),
  setLiveOverride: vi.fn<UseVariableMutatorApi['setLiveOverride']>(),
} satisfies UseVariableMutatorApi;

const WRITERS = Object.values(mutator);

const BY_FAMILY = [
  ['rule', 'colrule0', mutator.replaceCollectionVariables],
  ['request', 'colreq00', mutator.replaceRequestCollectionVariables],
  ['template', 'coltmpl0', mutator.replaceTemplateCollectionVariables],
] as const satisfies readonly (readonly [CollectionFamily, string, unknown])[];

/** The writers that were called, by how many times. */
const written = () => WRITERS.reduce((calls, writer) => calls + writer.mock.calls.length, 0);

beforeEach(() => {
  for (const writer of WRITERS) {
    writer.mockReset();
    writer.mockResolvedValue({ ok: true });
  }
});

describe("a collection's variable changed on its card", () => {
  it.each(BY_FAMILY)('in a %s collection goes to that tree’s writer alone', async (_family, uid, writer) => {
    const result = await runUpdate(
      mutator,
      { scope: 'collection', collectionUid: uid, collectionName: uid, variable: TOKEN },
      'second',
      UPDATE,
      t,
    );

    expect(result).toEqual({ ok: true });
    expect(writer).toHaveBeenCalledWith(uid, [KEPT, { ...TOKEN, value: 'second' }]);
    expect(written()).toBe(1);
  });

  it('is not found in a collection no list holds, and nothing is written', async () => {
    const result = await runUpdate(
      mutator,
      { scope: 'collection', collectionUid: 'colgone0', collectionName: 'gone', variable: TOKEN },
      'second',
      UPDATE,
      t,
    );

    expect(result).toEqual({ ok: false, reason: 'not-found' });
    expect(written()).toBe(0);
  });
});

describe('a variable made in the collection its card stands in', () => {
  it.each(BY_FAMILY)('in a %s collection goes to that tree’s writer alone', async (_family, uid, writer) => {
    const result = await runCreate(mutator, 'collection', 'region', 'eu', { ...CREATE, collectionId: uid }, t);

    expect(result).toEqual({ ok: true });
    expect(writer).toHaveBeenCalledTimes(1);
    const [collectionUid, variables] = writer.mock.calls[0];
    expect(collectionUid).toBe(uid);
    expect(variables).toEqual([KEPT, TOKEN, expect.objectContaining({ name: 'region', value: 'eu', type: 'default' })]);
    expect(written()).toBe(1);
  });

  it.each(BY_FAMILY)('in a %s collection is refused a name the collection holds', async (_family, uid) => {
    const result = await runCreate(mutator, 'collection', 'token', 'eu', { ...CREATE, collectionId: uid }, t);

    expect(result).toEqual({ ok: false, reason: 'duplicate-name' });
    expect(written()).toBe(0);
  });

  it('is not found in a collection no list holds, and nothing is written', async () => {
    const result = await runCreate(mutator, 'collection', 'region', 'eu', { ...CREATE, collectionId: 'colgone0' }, t);

    expect(result).toEqual({ ok: false, reason: 'not-found' });
    expect(written()).toBe(0);
  });
});

describe('a variable kept outside a collection', () => {
  it("goes to its environment's writer", async () => {
    await runUpdate(
      mutator,
      {
        scope: 'environment',
        envUid: 'envstage',
        envName: 'staging',
        isActive: true,
        isDefault: false,
        variable: TOKEN,
      },
      'second',
      UPDATE,
      t,
    );

    expect(mutator.replaceEnvironmentVariables).toHaveBeenCalledWith('envstage', [KEPT, { ...TOKEN, value: 'second' }]);
    expect(written()).toBe(1);
  });

  it("goes to the workspace's writer", async () => {
    await runUpdate(mutator, { scope: 'workspace', variable: TOKEN }, 'second', UPDATE, t);

    expect(mutator.replaceWorkspaceVariables).toHaveBeenCalledWith([KEPT, { ...TOKEN, value: 'second' }]);
    expect(written()).toBe(1);
  });
});
