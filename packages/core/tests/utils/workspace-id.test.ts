/**
 * Workspace identity — `generateWorkspaceId` + `isCanonicalWorkspaceId`.
 *
 * The function is a thin alias over `uuidv7`; this test pins the
 * canonical-form invariant the rest of the codebase relies on
 * (handshake's HELLO carries `workspaceId`; storage paths derive from
 * it; the YAML codec puts it in file paths).
 */
import { describe, expect, it } from 'vitest';

import {
  generateWorkspaceId,
  isCanonicalWorkspaceId,
  isWorkspaceIdShape,
} from '../../src/utils/workspace-id';
import { isUuidV7 } from '../../src/utils/uuidv7';

describe('generateWorkspaceId', () => {
  it('returns a canonical UUIDv7', () => {
    const id = generateWorkspaceId();
    expect(isUuidV7(id)).toBe(true);
    expect(isCanonicalWorkspaceId(id)).toBe(true);
  });

  it('produces unique ids across rapid calls', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 500; i++) seen.add(generateWorkspaceId());
    expect(seen.size).toBe(500);
  });
});

describe('isCanonicalWorkspaceId', () => {
  it('rejects legacy 8-char base36 ids that the older generator produced', () => {
    expect(isCanonicalWorkspaceId('x7k2abcd')).toBe(false);
  });

  it('rejects UUIDv4 strings', () => {
    expect(isCanonicalWorkspaceId('550e8400-e29b-41d4-a716-446655440000')).toBe(false);
  });

  it('rejects the global-scope sentinel', () => {
    // `__global__` is a reserved sentinel for the per-user oracle;
    // canonical workspace ids must never collide with it.
    expect(isCanonicalWorkspaceId('__global__')).toBe(false);
  });
});

describe('isWorkspaceIdShape', () => {
  it('takes every id a build has minted: a UUIDv7 and the older 8-character uid', () => {
    expect(isWorkspaceIdShape(generateWorkspaceId())).toBe(true);
    expect(isWorkspaceIdShape('x7k2abcd')).toBe(true);
  });

  it('takes one segment of letters, digits, hyphens and underscores', () => {
    expect(isWorkspaceIdShape('ws-team_2')).toBe(true);
    expect(isWorkspaceIdShape('A')).toBe(true);
    expect(isWorkspaceIdShape('a'.repeat(128))).toBe(true);
  });

  it.each([
    ['a parent folder', '..'],
    ['this folder', '.'],
    ['a path below', 'ws-team/files'],
    ['a path above', '../ws-team'],
    ['a Windows path', 'ws-team\\files'],
    ['an absolute path', '/etc'],
    ['a dotted name', 'ws.team'],
    ['a name with a space', 'ws team'],
    ['a name with a null byte', 'ws\0team'],
    ['the empty string', ''],
    ['a name past the bound', 'a'.repeat(129)],
    ["the workspace list's own scope", '__global__'],
  ])('refuses %s', (_what, id) => {
    expect(isWorkspaceIdShape(id)).toBe(false);
  });

  it('refuses what is no string', () => {
    expect(isWorkspaceIdShape(undefined)).toBe(false);
    expect(isWorkspaceIdShape(null)).toBe(false);
    expect(isWorkspaceIdShape(7)).toBe(false);
    expect(isWorkspaceIdShape({ id: 'ws-team' })).toBe(false);
  });
});
