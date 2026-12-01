/**
 * What a host keeps of a server's word on acts, message by message: a
 * whole message replaces it, a change re-points the workspaces it names,
 * and the kept form is the same however it arrived.
 */

import { describe, expect, it } from 'vitest';
import { type KeptActs, keptActsAfter } from '../../../src/identity/acts/kept';
import { SYNC_ACTS_TYPE, type SyncActsChangeMessage, type SyncActsWholeMessage } from '../../../src/protocol/acts';

const READS = ['workspace:read', 'activity:read'];
const EDITS = ['workspace:read', 'rule:update', 'request:run'];
const KNOWN = ['workspace:read', 'activity:read', 'rule:update', 'request:run', 'user:read'];

function whole(parts: Partial<Omit<SyncActsWholeMessage, 'type' | 'whole'>> = {}): SyncActsWholeMessage {
  return {
    type: SYNC_ACTS_TYPE,
    whole: true,
    known: KNOWN,
    server: [],
    lists: [READS, EDITS],
    workspaces: { 'ws-docs': 0, 'ws-api': 1, 'ws-billing': 0 },
    ...parts,
  };
}

function change(parts: Partial<Omit<SyncActsChangeMessage, 'type' | 'whole'>>): SyncActsChangeMessage {
  return { type: SYNC_ACTS_TYPE, whole: false, lists: [], workspaces: {}, ...parts };
}

function keptOf(message: SyncActsWholeMessage): KeptActs {
  const kept = keptActsAfter(null, message);
  if (kept === null) throw new Error('a whole message kept nothing');
  return kept;
}

/** A kept record read by what it says: each workspace's names. */
function namesOf(kept: KeptActs): Record<string, readonly string[]> {
  return Object.fromEntries(Object.entries(kept.workspaces).map(([id, place]) => [id, kept.lists[place]]));
}

describe('a whole message', () => {
  it('is kept in its own form when nothing was kept', () => {
    expect(keptActsAfter(null, whole({ server: ['user:read'] }))).toEqual({
      known: KNOWN,
      server: ['user:read'],
      lists: [READS, EDITS],
      workspaces: { 'ws-docs': 0, 'ws-api': 1, 'ws-billing': 0 },
    });
  });

  it('replaces what was kept — a workspace it does not name is gone', () => {
    const kept = keptOf(whole());

    const next = keptActsAfter(kept, whole({ known: ['workspace:read'], lists: [EDITS], workspaces: { 'ws-api': 0 } }));

    expect(next).toEqual({ known: ['workspace:read'], server: [], lists: [EDITS], workspaces: { 'ws-api': 0 } });
  });

  it('keeps no workspace that points at an empty list, and no list nothing points at', () => {
    const kept = keptOf(whole({ lists: [READS, [], EDITS], workspaces: { 'ws-docs': 0, 'ws-gone': 1 } }));

    expect(kept.lists).toEqual([READS]);
    expect(kept.workspaces).toEqual({ 'ws-docs': 0 });
  });

  it('keeps a list sent twice once', () => {
    const kept = keptOf(whole({ lists: [READS, [...READS]], workspaces: { 'ws-docs': 0, 'ws-billing': 1 } }));

    expect(kept.lists).toEqual([READS]);
    expect(kept.workspaces).toEqual({ 'ws-docs': 0, 'ws-billing': 0 });
  });

  it('keeps a name this build does not know as sent', () => {
    const known = [...KNOWN, 'rule:archive'];
    const kept = keptOf(
      whole({
        known,
        server: ['server:hibernate'],
        lists: [['workspace:read', 'rule:archive']],
        workspaces: { 'ws-api': 0 },
      }),
    );

    expect(kept.known).toEqual(known);
    expect(kept.server).toEqual(['server:hibernate']);
    expect(namesOf(kept)).toEqual({ 'ws-api': ['workspace:read', 'rule:archive'] });
  });
});

describe('a change', () => {
  it('re-points the workspaces it names and leaves the others', () => {
    const kept = keptOf(whole());

    const next = keptActsAfter(kept, change({ lists: [EDITS], workspaces: { 'ws-docs': 0 } }));

    expect(next && namesOf(next)).toEqual({ 'ws-docs': EDITS, 'ws-api': EDITS, 'ws-billing': READS });
  });

  it('adds a workspace the person gained', () => {
    const kept = keptOf(whole());

    const next = keptActsAfter(kept, change({ lists: [READS], workspaces: { 'ws-new': 0 } }));

    expect(next && namesOf(next)).toEqual({ 'ws-docs': READS, 'ws-api': EDITS, 'ws-billing': READS, 'ws-new': READS });
  });

  it('drops a workspace that points at an empty list', () => {
    const kept = keptOf(whole());

    const next = keptActsAfter(kept, change({ lists: [[]], workspaces: { 'ws-api': 0 } }));

    expect(next && namesOf(next)).toEqual({ 'ws-docs': READS, 'ws-billing': READS });
    expect(next?.lists).toEqual([READS]);
  });

  it('carries each distinct list once after it, in any mix of old and new', () => {
    const kept = keptOf(whole());

    const next = keptActsAfter(kept, change({ lists: [[...EDITS]], workspaces: { 'ws-docs': 0, 'ws-billing': 0 } }));

    expect(next?.lists).toEqual([EDITS]);
    expect(next?.workspaces).toEqual({ 'ws-docs': 0, 'ws-api': 0, 'ws-billing': 0 });
  });

  it("leaves the server's acts when it carries none, and replaces them when it does", () => {
    const kept = keptOf(whole({ server: ['user:read'] }));

    const silent = keptActsAfter(kept, change({ lists: [EDITS], workspaces: { 'ws-docs': 0 } }));
    expect(silent?.server).toEqual(['user:read']);

    const said = keptActsAfter(kept, change({ server: ['user:read', 'token:read'] }));
    expect(said?.server).toEqual(['user:read', 'token:read']);

    const lost = keptActsAfter(kept, change({ server: [] }));
    expect(lost?.server).toEqual([]);
  });

  it('never touches the acts the server knows', () => {
    const kept = keptOf(whole());

    const next = keptActsAfter(kept, change({ server: ['user:read'], lists: [EDITS], workspaces: { 'ws-docs': 0 } }));

    expect(next?.known).toEqual(KNOWN);
  });

  it('keeps nothing when nothing was kept', () => {
    expect(
      keptActsAfter(null, change({ server: ['user:read'], lists: [EDITS], workspaces: { 'ws-docs': 0 } })),
    ).toBeNull();
  });
});

describe('a message that changes nothing', () => {
  it('hands back the kept record itself for the same whole message', () => {
    const kept = keptOf(whole({ server: ['user:read'] }));

    expect(keptActsAfter(kept, whole({ server: ['user:read'] }))).toBe(kept);
  });

  it('hands it back whatever order the workspaces and the lists are stored in', () => {
    const kept: KeptActs = {
      known: KNOWN,
      server: [],
      lists: [EDITS, READS],
      workspaces: { 'ws-api': 0, 'ws-billing': 1, 'ws-docs': 1 },
    };

    expect(keptActsAfter(kept, whole())).toBe(kept);
  });

  it('hands it back for a change that names what is already held', () => {
    const kept = keptOf(whole({ server: ['user:read'] }));

    expect(keptActsAfter(kept, change({ server: ['user:read'], lists: [READS], workspaces: { 'ws-docs': 0 } }))).toBe(
      kept,
    );
    expect(keptActsAfter(kept, change({ lists: [[]], workspaces: { 'ws-never-held': 0 } }))).toBe(kept);
  });

  it('does not hand it back when one name differs', () => {
    const kept = keptOf(whole());

    expect(keptActsAfter(kept, whole({ lists: [READS, [...EDITS, 'rule:pause']] }))).not.toBe(kept);
    expect(keptActsAfter(kept, whole({ known: [...KNOWN, 'rule:pause'] }))).not.toBe(kept);
    expect(keptActsAfter(kept, whole({ server: ['user:read'] }))).not.toBe(kept);
    expect(keptActsAfter(kept, whole({ workspaces: { 'ws-docs': 0, 'ws-api': 1 } }))).not.toBe(kept);
  });
});
