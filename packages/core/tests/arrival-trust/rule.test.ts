/**
 * The rule of trust at arrival: a leaf is held while its workspace is,
 * or while the collection it lives in is.
 */

import { describe, expect, it } from 'vitest';
import {
  type ArrivalTrustRecord,
  isLeafHeld,
  NOTHING_HELD,
  readArrivalTrustRecord,
  withWorkspaceTrusted,
} from '../../src/arrival-trust';

describe('isLeafHeld', () => {
  it('holds nothing where nothing is held', () => {
    expect(isLeafHeld(NOTHING_HELD, 'c1')).toBe(false);
    expect(isLeafHeld(NOTHING_HELD, undefined)).toBe(false);
  });

  it('holds the leaves of a held collection and no other', () => {
    const record: ArrivalTrustRecord = { workspaceHeld: false, heldCollections: ['c1'] };
    expect(isLeafHeld(record, 'c1')).toBe(true);
    expect(isLeafHeld(record, 'c2')).toBe(false);
  });

  it('leaves a leaf in no collection alone while only collections are held', () => {
    const record: ArrivalTrustRecord = { workspaceHeld: false, heldCollections: ['c1'] };
    expect(isLeafHeld(record, undefined)).toBe(false);
  });

  it('holds every leaf of a held workspace, a scratch draft too', () => {
    const record: ArrivalTrustRecord = { workspaceHeld: true, heldCollections: [] };
    expect(isLeafHeld(record, 'c1')).toBe(true);
    expect(isLeafHeld(record, undefined)).toBe(true);
  });

  it('holds a collection held by itself after its workspace was trusted', () => {
    const record = withWorkspaceTrusted({ workspaceHeld: true, heldCollections: ['c1'] });
    expect(isLeafHeld(record, 'c1')).toBe(true);
    expect(isLeafHeld(record, 'c2')).toBe(false);
    expect(isLeafHeld(record, undefined)).toBe(false);
  });

  it('holds every leaf under a record that could not be read', () => {
    const record = readArrivalTrustRecord({ workspaceHeld: 'no' });
    expect(isLeafHeld(record, 'c1')).toBe(true);
    expect(isLeafHeld(record, undefined)).toBe(true);
  });

  it('holds nothing where a device kept no record', () => {
    const record = readArrivalTrustRecord(undefined);
    expect(isLeafHeld(record, 'c1')).toBe(false);
    expect(isLeafHeld(record, undefined)).toBe(false);
  });
});
