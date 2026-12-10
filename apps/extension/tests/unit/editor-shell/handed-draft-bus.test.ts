/**
 * The handed-draft bus: a version handed to an item's editor reaches the
 * editor mounted for it at once, waits for one that is not mounted yet,
 * and is told what became of it once.
 */

import type { NotAcceptedVersion } from '@openheaders/core/protocol';
import { ENVIRONMENT_ENTITY_TYPE, REQUEST_ENTITY_TYPE, WORKSPACE_VARIABLES_ENTITY_TYPE } from '@openheaders/core/sync';
import type { Environment } from '@openheaders/core/types';
import { buildEmptyRequest } from '@openheaders/core/utils';
import {
  type HandedDraft,
  handDraft,
  handedItemOf,
  subscribeHandedDrafts,
} from '@openheaders/ui/shared/editor-shell/handed-draft-bus';
import { describe, expect, it, vi } from 'vitest';

function staging(uid: string): Environment {
  return { schemaVersion: 5, uid, path: `staging-${uid}`, name: 'Staging', variables: [] };
}

function versionOf(uid: string): NotAcceptedVersion {
  return { itemType: ENVIRONMENT_ENTITY_TYPE, item: staging(uid) };
}

describe('handed-draft bus', () => {
  it('reaches the editor mounted for the item at once', () => {
    const heard: HandedDraft[] = [];
    const stop = subscribeHandedDrafts(ENVIRONMENT_ENTITY_TYPE, 'env00001', (handed) => heard.push(handed));
    const version = versionOf('env00001');

    handDraft('env00001', version, vi.fn());

    expect(heard.map((handed) => handed.version)).toEqual([version]);
    stop();
  });

  it('waits for an editor that is not mounted yet, and is taken by it once', () => {
    const version = versionOf('env00002');
    handDraft('env00002', version, vi.fn());

    const first: HandedDraft[] = [];
    const stopFirst = subscribeHandedDrafts(ENVIRONMENT_ENTITY_TYPE, 'env00002', (handed) => first.push(handed));
    stopFirst();
    const second: HandedDraft[] = [];
    const stopSecond = subscribeHandedDrafts(ENVIRONMENT_ENTITY_TYPE, 'env00002', (handed) => second.push(handed));

    expect(first.map((handed) => handed.version)).toEqual([version]);
    expect(second).toEqual([]);
    stopSecond();
  });

  it('is heard by the editor of its own kind and id alone', () => {
    const otherItem = vi.fn();
    const otherKind = vi.fn();
    const stopItem = subscribeHandedDrafts(ENVIRONMENT_ENTITY_TYPE, 'env00004', otherItem);
    const stopKind = subscribeHandedDrafts(WORKSPACE_VARIABLES_ENTITY_TYPE, 'env00003', otherKind);

    handDraft('env00003', versionOf('env00003'), vi.fn());

    expect(otherItem).not.toHaveBeenCalled();
    expect(otherKind).not.toHaveBeenCalled();
    stopItem();
    stopKind();
    // Nobody took it: it is still there for the item's own editor.
    const own = vi.fn();
    subscribeHandedDrafts(ENVIRONMENT_ENTITY_TYPE, 'env00003', own)();
    expect(own).toHaveBeenCalledTimes(1);
  });

  it('keeps the later of two versions that wait for the same editor', () => {
    const earlier = versionOf('env00005');
    const later = versionOf('env00005');
    handDraft('env00005', earlier, vi.fn());
    handDraft('env00005', later, vi.fn());

    const heard: HandedDraft[] = [];
    subscribeHandedDrafts(ENVIRONMENT_ENTITY_TYPE, 'env00005', (handed) => heard.push(handed))();

    expect(heard).toHaveLength(1);
    expect(heard[0].version).toBe(later);
  });

  it('waits again once the editor that listened is gone', () => {
    const gone = vi.fn();
    subscribeHandedDrafts(ENVIRONMENT_ENTITY_TYPE, 'env00006', gone)();

    handDraft('env00006', versionOf('env00006'), vi.fn());

    expect(gone).not.toHaveBeenCalled();
    const next = vi.fn();
    subscribeHandedDrafts(ENVIRONMENT_ENTITY_TYPE, 'env00006', next)();
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('tells who handed the version its outcome once, the first say', () => {
    const told = vi.fn();
    const stopOne = subscribeHandedDrafts(ENVIRONMENT_ENTITY_TYPE, 'env00007', (handed) => handed.tell('shown'));
    const stopTwo = subscribeHandedDrafts(ENVIRONMENT_ENTITY_TYPE, 'env00007', (handed) => handed.tell('typing-kept'));

    handDraft('env00007', versionOf('env00007'), told);

    expect(told.mock.calls).toEqual([['shown']]);
    stopOne();
    stopTwo();
  });
});

describe('handedItemOf', () => {
  it('reads the item of a version of its kind', () => {
    const item = staging('env00008');
    expect(handedItemOf(ENVIRONMENT_ENTITY_TYPE)({ itemType: ENVIRONMENT_ENTITY_TYPE, item })).toBe(item);
  });

  it('reads the item of a version of any of its kinds', () => {
    const item = staging('env00009');
    const read = handedItemOf(REQUEST_ENTITY_TYPE, ENVIRONMENT_ENTITY_TYPE);
    expect(read({ itemType: ENVIRONMENT_ENTITY_TYPE, item })).toBe(item);
  });

  it('answers nothing for a version of another kind', () => {
    const request = buildEmptyRequest({ uid: 'req00001', path: 'requests/sign-in-req00001', name: 'Sign in' });
    expect(handedItemOf(ENVIRONMENT_ENTITY_TYPE)({ itemType: REQUEST_ENTITY_TYPE, item: request })).toBeNull();
  });
});
