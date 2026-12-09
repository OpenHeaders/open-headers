/**
 * The arrival-trust record: what a device holds back of one workspace.
 * Nothing stored holds nothing; a stored value that is no record holds
 * the whole workspace; the four changes are pure and say by identity
 * when they change nothing.
 */

import { describe, expect, it } from 'vitest';
import {
  type ArrivalTrustRecord,
  NOTHING_HELD,
  readArrivalTrustRecord,
  WORKSPACE_HELD,
  withCollectionsHeld,
  withCollectionTrusted,
  withWorkspaceHeld,
  withWorkspaceTrusted,
} from '../../src/arrival-trust';

describe('readArrivalTrustRecord', () => {
  it('reads nothing stored as nothing held', () => {
    expect(readArrivalTrustRecord(undefined)).toEqual({ workspaceHeld: false, heldCollections: [] });
  });

  it('reads a stored record as it stands', () => {
    expect(readArrivalTrustRecord({ workspaceHeld: false, heldCollections: ['c1', 'c2'] })).toEqual({
      workspaceHeld: false,
      heldCollections: ['c1', 'c2'],
    });
    expect(readArrivalTrustRecord({ workspaceHeld: true, heldCollections: [] })).toEqual({
      workspaceHeld: true,
      heldCollections: [],
    });
  });

  it.each([
    ['null', null],
    ['a text', 'trusted'],
    ['a number', 0],
    ['false', false],
    ['a list', ['c1']],
    ['an empty object', {}],
    ['no held flag', { heldCollections: [] }],
    ['a held flag that is no boolean', { workspaceHeld: 'false', heldCollections: [] }],
    ['no collection list', { workspaceHeld: false }],
    ['a collection list that is no list', { workspaceHeld: false, heldCollections: 'c1' }],
    ['a collection that is no text', { workspaceHeld: false, heldCollections: ['c1', 7] }],
  ])('reads %s as the whole workspace held', (_name, stored) => {
    expect(readArrivalTrustRecord(stored)).toEqual({ workspaceHeld: true, heldCollections: [] });
  });

  it('drops what a stored record carries beside its two fields', () => {
    const read = readArrivalTrustRecord({ workspaceHeld: false, heldCollections: ['c1'], trusted: true });
    expect(read).toEqual({ workspaceHeld: false, heldCollections: ['c1'] });
  });
});

describe('the two constants', () => {
  it('hold nothing, and the whole workspace', () => {
    expect(NOTHING_HELD).toEqual({ workspaceHeld: false, heldCollections: [] });
    expect(WORKSPACE_HELD).toEqual({ workspaceHeld: true, heldCollections: [] });
  });
});

describe('the workspace, held and trusted', () => {
  const withCollections: ArrivalTrustRecord = { workspaceHeld: false, heldCollections: ['c1'] };

  it('holds a workspace and keeps its held collections', () => {
    expect(withWorkspaceHeld(withCollections)).toEqual({ workspaceHeld: true, heldCollections: ['c1'] });
    expect(withCollections).toEqual({ workspaceHeld: false, heldCollections: ['c1'] });
  });

  it('trusts a workspace and leaves a collection held by itself held', () => {
    const held: ArrivalTrustRecord = { workspaceHeld: true, heldCollections: ['c1'] };
    expect(withWorkspaceTrusted(held)).toEqual({ workspaceHeld: false, heldCollections: ['c1'] });
    expect(held).toEqual({ workspaceHeld: true, heldCollections: ['c1'] });
  });

  it('answers the record it was given when nothing changes', () => {
    const held: ArrivalTrustRecord = { workspaceHeld: true, heldCollections: [] };
    expect(withWorkspaceHeld(held)).toBe(held);
    expect(withWorkspaceTrusted(withCollections)).toBe(withCollections);
  });

  it('holds again a workspace whose trust is taken back', () => {
    const trusted = withWorkspaceTrusted(WORKSPACE_HELD);
    expect(withWorkspaceHeld(trusted)).toEqual(WORKSPACE_HELD);
  });
});

describe('collections, held and trusted', () => {
  it('holds collections in the order they came, each once', () => {
    const held = withCollectionsHeld(NOTHING_HELD, ['c2', 'c1', 'c2']);
    expect(held).toEqual({ workspaceHeld: false, heldCollections: ['c2', 'c1'] });
    expect(withCollectionsHeld(held, ['c1', 'c3'])).toEqual({
      workspaceHeld: false,
      heldCollections: ['c2', 'c1', 'c3'],
    });
    expect(NOTHING_HELD).toEqual({ workspaceHeld: false, heldCollections: [] });
  });

  it('trusts one collection and leaves the others held', () => {
    const held: ArrivalTrustRecord = { workspaceHeld: true, heldCollections: ['c1', 'c2'] };
    expect(withCollectionTrusted(held, 'c1')).toEqual({ workspaceHeld: true, heldCollections: ['c2'] });
    expect(held.heldCollections).toEqual(['c1', 'c2']);
  });

  it('answers the record it was given when nothing changes', () => {
    const held: ArrivalTrustRecord = { workspaceHeld: false, heldCollections: ['c1'] };
    expect(withCollectionsHeld(held, [])).toBe(held);
    expect(withCollectionsHeld(held, ['c1'])).toBe(held);
    expect(withCollectionTrusted(held, 'c9')).toBe(held);
  });

  it('holds again a collection whose trust is taken back', () => {
    const held: ArrivalTrustRecord = { workspaceHeld: false, heldCollections: ['c1'] };
    expect(withCollectionsHeld(withCollectionTrusted(held, 'c1'), ['c1'])).toEqual(held);
  });
});
