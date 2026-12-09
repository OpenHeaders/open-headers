/**
 * A kept word read against this build's acts: a name is held as said, a
 * name this build does not know is left aside, an act the server does
 * not know goes by its fallback, and a workspace the word does not name
 * is absent. The server's own acts are read the same way.
 */

import { describe, expect, it } from 'vitest';
import { KNOWN_ACTS } from '../../../src/identity/acts/fact';
import type { KeptActs } from '../../../src/identity/acts/kept';
import { serverActsOfKeptWord, wordHolds, workspaceActsOfKeptWord } from '../../../src/identity/acts/kept-reading';
import { WORKSPACE_ACTS } from '../../../src/identity/acts/names';
import { WORKSPACE_ACTS_BY_ROLE } from '../../../src/identity/acts/table';

type ReportAct = 'report:read' | 'report:export' | 'report:schedule' | 'report:purge';

/** A later build's acts: export split from read, schedule split from export, purge with no older act. */
const REPORT_FALLBACKS: Partial<Record<ReportAct, ReportAct | null>> = {
  'report:export': 'report:read',
  'report:schedule': 'report:export',
  'report:purge': null,
};

function holds(act: ReportAct, word: { said: readonly ReportAct[]; known: readonly ReportAct[] }): boolean {
  return wordHolds(act, new Set(word.said), new Set(word.known), (asked) => REPORT_FALLBACKS[asked] ?? null);
}

describe('whether a word holds an act', () => {
  it('holds an act the word names', () => {
    expect(holds('report:read', { said: ['report:read'], known: ['report:read'] })).toBe(true);
  });

  it('does not hold an act the server knows and did not name, whatever its fallback holds', () => {
    expect(holds('report:export', { said: ['report:read'], known: ['report:read', 'report:export'] })).toBe(false);
  });

  it('goes by the fallback of an act the server does not know', () => {
    expect(holds('report:export', { said: ['report:read'], known: ['report:read'] })).toBe(true);
    expect(holds('report:export', { said: [], known: ['report:read'] })).toBe(false);
  });

  it('walks from fallback to fallback until an act the server knows', () => {
    expect(holds('report:schedule', { said: ['report:read'], known: ['report:read'] })).toBe(true);
    expect(
      holds('report:schedule', { said: ['report:read', 'report:export'], known: ['report:read', 'report:export'] }),
    ).toBe(true);
    expect(holds('report:schedule', { said: ['report:read'], known: ['report:read', 'report:export'] })).toBe(false);
  });

  it('does not hold an act with no honest fallback on a server that does not know it', () => {
    expect(holds('report:purge', { said: ['report:read'], known: ['report:read'] })).toBe(false);
  });

  it('does not hold an act with no fallback declared that the server does not list', () => {
    expect(holds('report:read', { said: [], known: [] })).toBe(false);
  });

  it('holds a named act even where the server does not list it as known', () => {
    expect(holds('report:read', { said: ['report:read'], known: [] })).toBe(true);
  });
});

const A_VIEWERS = WORKSPACE_ACTS.filter((act) => WORKSPACE_ACTS_BY_ROLE.viewer.has(act));
const AN_EDITORS = WORKSPACE_ACTS.filter((act) => WORKSPACE_ACTS_BY_ROLE.editor.has(act));

function kept(parts: Partial<KeptActs> = {}): KeptActs {
  return {
    known: KNOWN_ACTS,
    server: [],
    lists: [A_VIEWERS, AN_EDITORS],
    workspaces: { 'ws-docs': 0, 'ws-api': 1, 'ws-billing': 0 },
    ...parts,
  };
}

function heldOn(word: KeptActs, workspaceId: string): string[] | undefined {
  const held = workspaceActsOfKeptWord(word).get(workspaceId);
  return held && [...held];
}

describe('a kept word read against this build', () => {
  it('holds on each workspace the acts the server named there', () => {
    const word = kept();

    expect(heldOn(word, 'ws-docs')).toEqual(A_VIEWERS);
    expect(heldOn(word, 'ws-api')).toEqual(AN_EDITORS);
    expect(heldOn(word, 'ws-billing')).toEqual(A_VIEWERS);
  });

  it('names only the workspaces the word names', () => {
    const read = workspaceActsOfKeptWord(kept());

    expect([...read.keys()].sort()).toEqual(['ws-api', 'ws-billing', 'ws-docs']);
    expect(read.has('ws-made-here')).toBe(false);
  });

  it('reads each distinct list once — workspaces on the same footing share one set', () => {
    const read = workspaceActsOfKeptWord(kept());

    expect(read.get('ws-docs')).toBe(read.get('ws-billing'));
    expect(read.get('ws-docs')).not.toBe(read.get('ws-api'));
  });

  it('leaves aside a name this build does not know', () => {
    const word = kept({
      known: [...KNOWN_ACTS, 'rule:archive'],
      lists: [['workspace:read', 'rule:archive']],
      workspaces: { 'ws-api': 0 },
    });

    expect(heldOn(word, 'ws-api')).toEqual(['workspace:read']);
  });

  it("leaves aside one of the server's acts named on a workspace", () => {
    const word = kept({ lists: [['workspace:read', 'user:read']], workspaces: { 'ws-api': 0 } });

    expect(heldOn(word, 'ws-api')).toEqual(['workspace:read']);
  });

  it('holds nothing on a workspace named with no act this build knows — named, not absent', () => {
    const word = kept({
      known: [...KNOWN_ACTS, 'rule:archive'],
      lists: [['rule:archive']],
      workspaces: { 'ws-api': 0 },
    });

    expect(heldOn(word, 'ws-api')).toEqual([]);
  });

  it('does not hold an act of the first list that the server neither names nor lists', () => {
    const word = kept({
      known: ['workspace:read', 'workspace:update'],
      lists: [['workspace:read', 'workspace:update']],
      workspaces: { 'ws-api': 0 },
    });

    expect(heldOn(word, 'ws-api')).toEqual(['workspace:read', 'workspace:update']);
  });
});

describe("a kept word's acts of the server itself", () => {
  it('holds the acts the server named, in the order this build declares them', () => {
    const word = kept({ server: ['workspace:create', 'user:read'] });

    expect([...serverActsOfKeptWord(word)]).toEqual(['user:read', 'workspace:create']);
  });

  it('holds none where the server named none', () => {
    expect([...serverActsOfKeptWord(kept())]).toEqual([]);
  });

  it("leaves aside a name this build does not know and a workspace's act named there", () => {
    const word = kept({
      known: [...KNOWN_ACTS, 'server:restart'],
      server: ['workspace:create', 'server:restart', 'rule:update'],
    });

    expect([...serverActsOfKeptWord(word)]).toEqual(['workspace:create']);
  });

  it('does not hold an act of the first list that the server neither names nor lists', () => {
    const word = kept({ known: ['workspace:read', 'user:read'], server: ['user:read'] });

    expect([...serverActsOfKeptWord(word)]).toEqual(['user:read']);
  });
});
