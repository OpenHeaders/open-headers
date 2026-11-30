/**
 * The hand-over (the mocks plan — handed over at Start): the mock as
 * this engine's copy of its workspace holds it, unresolved, and the
 * values its references resolve to.
 *
 * The values come from the send's own resolver, pinned to the mock's
 * workspace — never the active one — in the environment the caller
 * names as a send names it. A secret-manager entry is resolved only
 * when the mock references it. A mock belongs to no collection, so a
 * collection's variable resolves to nothing here.
 *
 * The map is keyed by a reference's own text. A name nothing answers is
 * left out: the place leaves it as written.
 */

import { mockReferences, mockTemplateTexts } from '@openheaders/core/mock';
import type { Mock } from '@openheaders/core/types';
import { collectTemplateVariableNames } from '@openheaders/core/variables';
import type { MockCache } from '@openheaders/oracle/sync/caches/mock-cache';
import { MOCK_REGISTRATION } from '@openheaders/oracle/sync/entity-registry';
import { getCacheForWorkspace } from '@openheaders/oracle/sync/service/accessors';
import { buildResolver } from '../request-exec/resolver-scope';
import type { MockHandedValues, MockHandOver } from './host';

/** A mock by uid in an explicit workspace; `null` when this engine holds no such mock. */
export function getMockInWorkspace(mockUid: string, workspaceId: string): Mock | null {
  const cache = getCacheForWorkspace<MockCache>(MOCK_REGISTRATION, workspaceId);
  if (!cache) return null;
  return cache.getMocks().find((mock) => mock.uid === mockUid) ?? null;
}

/** The values a mock's references resolve to now, by each reference's own text. */
export async function resolveMockValues(
  mock: Mock,
  workspaceId: string,
  environmentId: string | null | undefined,
): Promise<MockHandedValues> {
  const { resolver } = await buildResolver(
    workspaceId,
    undefined,
    collectTemplateVariableNames(mockTemplateTexts(mock)),
    environmentId,
  );
  const context = { environmentId };
  const values: Array<[string, string]> = [];
  for (const reference of mockReferences(mock)) {
    const resolved =
      reference.namespace === null
        ? resolver.resolve(reference.name, context)
        : resolver.resolveScoped(reference.name, reference.namespace, context);
    if (resolved !== null && resolved.deferred !== true) values.push([reference.raw, resolved.value]);
  }
  return Object.fromEntries(values);
}

/** The hand-over of one mock; `null` when this engine's copy of the workspace holds no such mock. */
export async function buildMockHandOver(
  workspaceId: string,
  mockUid: string,
  environmentId: string | null | undefined,
): Promise<MockHandOver | null> {
  const mock = getMockInWorkspace(mockUid, workspaceId);
  if (mock === null) return null;
  return { workspaceId, mock, values: await resolveMockValues(mock, workspaceId, environmentId) };
}
