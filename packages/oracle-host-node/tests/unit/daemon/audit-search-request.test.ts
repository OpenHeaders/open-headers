/**
 * The search an audit query carries, as the server reads it off the
 * wire: a text and the values named beside it, taken as data and
 * bounded; anything else is no search.
 */

import { describe, expect, it } from 'vitest';
import {
  AUDIT_SEARCH_MAX_TEXT,
  AUDIT_SEARCH_MAX_VALUES,
  parseAuditSearch,
} from '../../../src/daemon/audit-search-request';

describe('parseAuditSearch', () => {
  it('reads the text and every kind of value named', () => {
    expect(
      parseAuditSearch({
        text: ' jane ',
        actorUserIds: ['u-jane'],
        workspaceIds: ['ws-1'],
        capabilities: ['daemon.admin'],
        acts: ['rule:update'],
        reasons: ['not-daemon-admin'],
        allows: [false],
      }),
    ).toEqual({
      text: 'jane',
      actorUserIds: ['u-jane'],
      workspaceIds: ['ws-1'],
      capabilities: ['daemon.admin'],
      acts: ['rule:update'],
      reasons: ['not-daemon-admin'],
      allows: [false],
    });
  });

  it('is no search without a text', () => {
    expect(parseAuditSearch(undefined)).toBeUndefined();
    expect(parseAuditSearch('jane')).toBeUndefined();
    expect(parseAuditSearch({ actorUserIds: ['u-jane'] })).toBeUndefined();
    expect(parseAuditSearch({ text: '   ' })).toBeUndefined();
    expect(parseAuditSearch({ text: 7 })).toBeUndefined();
  });

  it('leaves out what is not a value: a kind that is no list, an entry that is no string, an outcome said twice', () => {
    expect(
      parseAuditSearch({
        text: 'x',
        actorUserIds: 'u-jane',
        acts: [7, '', 'rule:update'],
        allows: [true, 1, true, false],
      }),
    ).toEqual({ text: 'x', acts: ['rule:update'], allows: [true, false] });
    expect(parseAuditSearch({ text: 'x', reasons: [], allows: ['false'] })).toEqual({ text: 'x' });
  });

  it('bounds the text and the values of one kind', () => {
    const long = parseAuditSearch({
      text: 'a'.repeat(AUDIT_SEARCH_MAX_TEXT + 50),
      actorUserIds: Array.from({ length: AUDIT_SEARCH_MAX_VALUES + 50 }, (_, at) => `u-${at}`),
    });
    expect(long?.text).toHaveLength(AUDIT_SEARCH_MAX_TEXT);
    expect(long?.actorUserIds).toHaveLength(AUDIT_SEARCH_MAX_VALUES);
  });
});
