/**
 * The Audit page read with no page: what a narrowing asks of the server,
 * what a line is called — an act as the Roles and permissions page names
 * it, a capability by its name, what the page has no words for as the
 * server wrote it — why a line was denied, what the search asks for, what
 * the heads' funnels offer and hand on, and the file an export writes.
 */

import { getTranslator } from '@openheaders/i18n';
import { auditJsonl } from '@openheaders/ui/workbench/components/server-admin/audit/audit-export';
import { auditHeadFilters } from '@openheaders/ui/workbench/components/server-admin/audit/audit-filters';
import {
  type AuditLine,
  askedCode,
  outcomeOf,
} from '@openheaders/ui/workbench/components/server-admin/audit/audit-line';
import {
  type AuditFilters,
  auditRequest,
  isNarrowed,
  NO_AUDIT_FILTERS,
  sameFilters,
} from '@openheaders/ui/workbench/components/server-admin/audit/audit-query';
import { type AuditNames, auditSearchOf } from '@openheaders/ui/workbench/components/server-admin/audit/audit-search';
import { eventName, reasonWords } from '@openheaders/ui/workbench/components/server-admin/audit/audit-words';
import { describe, expect, it, vi } from 'vitest';
import { makeDirectoryUser } from '../helpers/directory-user';

const NOW = 1_760_000_000_000;
const t = getTranslator('en');
const NAMES: AuditNames = {
  users: [
    makeDirectoryUser({ userId: 'u-john', displayName: 'John Doe', email: 'john.doe@openheaders.io' }),
    makeDirectoryUser({ userId: 'u-jane', displayName: 'Jane Doe', email: 'jane.roe@openheaders.io' }),
  ],
  workspaces: [
    { id: 'ws-staging', name: 'Staging' },
    { id: 'ws-billing', name: 'Billing API' },
  ],
  t,
};

function makeLine(overrides: Partial<AuditLine> = {}): AuditLine {
  return {
    id: 'org-1:7',
    orgId: 'org-1',
    seq: 7,
    actorUserId: 'u-jane',
    capability: 'workspace.write',
    decision: { allow: true },
    occurredAt: new Date(NOW).toISOString(),
    ...overrides,
  };
}

describe('what a narrowing asks of the server', () => {
  it('asks for a part of the whole log where nothing narrows it', () => {
    expect(auditRequest(NO_AUDIT_FILTERS, NAMES, 'desc', 100, NOW)).toEqual({ order: 'desc', limit: 100 });
    expect(isNarrowed(NO_AUDIT_FILTERS)).toBe(false);
  });

  it('names each part the log is narrowed by, the outcome as allowed or not, how far back as a moment', () => {
    const filters: AuditFilters = {
      userId: 'u-jane',
      capability: 'daemon.admin',
      outcome: 'deny',
      workspaceId: 'ws-staging',
      sinceMs: 3_600_000,
    };
    expect(auditRequest(filters, NAMES, 'desc', 100, NOW)).toEqual({
      order: 'desc',
      limit: 100,
      actorUserId: 'u-jane',
      capability: 'daemon.admin',
      allow: false,
      workspaceId: 'ws-staging',
      sinceIso: new Date(NOW - 3_600_000).toISOString(),
    });
    expect(auditRequest({ outcome: 'allow' }, NAMES, 'asc', 500, NOW).allow).toBe(true);
    expect(isNarrowed(filters)).toBe(true);
  });

  it('reads the next part after where the last one ended', () => {
    const after = { occurredAt: new Date(NOW).toISOString(), orgId: 'org-1', seq: 7 };
    expect(auditRequest(NO_AUDIT_FILTERS, NAMES, 'desc', 100, NOW, after).after).toEqual(after);
  });

  it('counts a part let go as no narrowing', () => {
    expect(isNarrowed({ userId: undefined, outcome: undefined })).toBe(false);
  });

  it('sends what the search holds beside every other part, and counts it as a narrowing', () => {
    expect(auditRequest({ search: 'jane', outcome: 'deny' }, NAMES, 'desc', 100, NOW)).toEqual({
      order: 'desc',
      limit: 100,
      allow: false,
      search: { text: 'jane', actorUserIds: ['u-jane'] },
    });
    expect(isNarrowed({ search: 'jane' })).toBe(true);
  });

  it('tells a narrowing that changed from one that did not', () => {
    expect(sameFilters({ search: 'jane' }, { search: 'jane', userId: undefined })).toBe(true);
    expect(sameFilters({ search: 'jane' }, { search: 'john' })).toBe(false);
    expect(sameFilters({ sinceMs: 3_600_000 }, {})).toBe(false);
  });
});

describe('what the search asks the server for', () => {
  it('turns a user’s name or email into their ID, and keeps the text as typed', () => {
    expect(auditSearchOf('Jane', NAMES)).toEqual({ text: 'Jane', actorUserIds: ['u-jane'] });
    expect(auditSearchOf('jane.roe@', NAMES)).toEqual({ text: 'jane.roe@', actorUserIds: ['u-jane'] });
    expect(auditSearchOf('doe', NAMES).actorUserIds).toEqual(['u-john', 'u-jane']);
  });

  it('turns a workspace’s name into its ID', () => {
    expect(auditSearchOf('billing', NAMES)).toEqual({ text: 'billing', workspaceIds: ['ws-billing'] });
  });

  it('turns what an event is called into its capability or its act', () => {
    expect(auditSearchOf('admission', NAMES).capabilities).toEqual(['daemon.admission']);
    expect(auditSearchOf('requests · send', NAMES).acts).toEqual(['request:run']);
  });

  it('turns an outcome’s word and a reason’s words into what the log holds for them', () => {
    expect(auditSearchOf('denied', NAMES).allows).toEqual([false]);
    expect(auditSearchOf('allowed', NAMES).allows).toEqual([true]);
    expect(auditSearchOf('not a server administrator', NAMES).reasons).toEqual(['not-daemon-admin']);
  });

  it('names no value for a text no name holds: the server looks for it in its own IDs and codes', () => {
    expect(auditSearchOf('org-1:7', NAMES)).toEqual({ text: 'org-1:7' });
  });
});

describe('what a line is called', () => {
  it('names a decision made by act as the Roles and permissions page does: its thing and its verb', () => {
    expect(eventName(makeLine({ act: 'request:run' }), t)).toBe('Requests · send');
    expect(eventName(makeLine({ act: 'rule:update' }), t)).toBe('Rules · edit');
    expect(eventName(makeLine({ capability: 'workspace.read', act: 'workspace:read' }), t)).toMatch(/^Workspace · /);
  });

  it('tells the workspace an act is in from the workspaces a server act makes', () => {
    expect(eventName(makeLine({ capability: 'daemon.admin', act: 'workspace:create' }), t)).toMatch(/^Workspaces · /);
    expect(eventName(makeLine({ capability: 'daemon.admin', act: 'user:create' }), t)).toBe('People · add');
  });

  it('names a line with no act by its capability', () => {
    expect(eventName(makeLine({ capability: 'daemon.admission' }), t)).toBe('Admission (connect)');
    expect(eventName(makeLine({ capability: 'daemon.device-login' }), t)).toBe('Device sign-in (approved)');
  });

  it('reads a capability or an act it has no words for as the server wrote it', () => {
    expect(eventName(makeLine({ capability: 'daemon.license-refresh' }), t)).toBe('daemon.license-refresh');
    expect(eventName(makeLine({ act: 'report:schedule' }), t)).toBe('report:schedule');
  });

  it('gives the most exact code the server has: the act where one was judged', () => {
    expect(askedCode(makeLine({ act: 'request:run' }))).toBe('request:run');
    expect(askedCode(makeLine())).toBe('workspace.write');
  });

  it('says whether a line was allowed', () => {
    expect(outcomeOf(makeLine())).toBe('allow');
    expect(outcomeOf(makeLine({ decision: { allow: false, reason: 'not-daemon-admin' } }))).toBe('deny');
  });
});

describe('why a line was denied', () => {
  it('says a reason in words', () => {
    expect(reasonWords('not-daemon-admin', t)).toBe('Not a server administrator');
    expect(reasonWords('insufficient-workspace-role', t)).toBe('Their role does not allow it');
    expect(reasonWords('seat-limit-reached', t)).toBe('The server is at its seat limit');
  });

  it('reads a reason it has no words for as the server wrote it, and none as none', () => {
    expect(reasonWords('quota-exceeded', t)).toBe('quota-exceeded');
    expect(reasonWords(undefined, t)).toBeNull();
  });
});

describe('what the heads narrow the log by', () => {
  const users = [
    makeDirectoryUser({ userId: 'u-john', displayName: 'John Doe' }),
    makeDirectoryUser({ userId: 'u-jane', displayName: 'Jane Doe' }),
  ];
  const workspaces = [{ id: 'ws-staging', name: 'Staging' }];

  it('offers each column its values, one picked at a time and none with a count', () => {
    const heads = auditHeadFilters(NO_AUDIT_FILTERS, vi.fn(), users, workspaces, t);
    expect(Object.keys(heads).sort()).toEqual(['event', 'outcome', 'user', 'when', 'workspace']);
    for (const filter of Object.values(heads)) {
      expect(filter.single).toBe(true);
      expect(filter.picked).toEqual([]);
      expect(filter.offered().every((value) => value.count === undefined)).toBe(true);
    }
    expect(heads.outcome.offered().map(({ value, label }) => `${value} ${label}`)).toEqual([
      'allow Allowed',
      'deny Denied',
    ]);
    expect(heads.user.offered().map(({ label }) => label)).toEqual(['John Doe', 'Jane Doe']);
    expect(heads.workspace.offered().map(({ value, label }) => `${value} ${label}`)).toEqual(['ws-staging Staging']);
    expect(heads.when.offered().map(({ value, label }) => `${value} ${label}`)).toEqual([
      '3600000 Last hour',
      '86400000 Last 24 hours',
      '604800000 Last 7 days',
      '2592000000 Last 30 days',
    ]);
    expect(heads.event.offered()[0]).toEqual({ value: 'daemon.admission', label: 'Admission (connect)' });
  });

  it('leads a value with a mark where its column draws one: an outcome, a user and a workspace, not a kind or a span', () => {
    const heads = auditHeadFilters(NO_AUDIT_FILTERS, vi.fn(), users, workspaces, t);
    const marked = (column: string): boolean[] => heads[column].offered().map(({ mark }) => mark !== undefined);
    expect(marked('outcome')).toEqual([true, true]);
    expect(marked('user')).toEqual([true, true]);
    expect(marked('workspace')).toEqual([true]);
    expect(marked('event').some(Boolean)).toBe(false);
    expect(marked('when').some(Boolean)).toBe(false);
  });

  it('shows what the log is narrowed by as each column’s pick', () => {
    const heads = auditHeadFilters(
      { userId: 'u-jane', capability: 'daemon.admin', outcome: 'deny', workspaceId: 'ws-staging', sinceMs: 86_400_000 },
      vi.fn(),
      users,
      workspaces,
      t,
    );
    expect(heads.user.picked).toEqual(['u-jane']);
    expect(heads.event.picked).toEqual(['daemon.admin']);
    expect(heads.outcome.picked).toEqual(['deny']);
    expect(heads.workspace.picked).toEqual(['ws-staging']);
    expect(heads.when.picked).toEqual(['86400000']);
  });

  it('hands a pick on as that part of the narrowing, and a pick let go as none', () => {
    const narrow = vi.fn();
    const heads = auditHeadFilters(NO_AUDIT_FILTERS, narrow, users, workspaces, t);
    heads.outcome.onPick(['deny']);
    expect(narrow).toHaveBeenLastCalledWith({ outcome: 'deny' });
    heads.outcome.onPick([]);
    expect(narrow).toHaveBeenLastCalledWith({ outcome: undefined });
    heads.user.onPick(['u-john']);
    expect(narrow).toHaveBeenLastCalledWith({ userId: 'u-john' });
    heads.event.onPick(['workspace.read']);
    expect(narrow).toHaveBeenLastCalledWith({ capability: 'workspace.read' });
    heads.workspace.onPick([]);
    expect(narrow).toHaveBeenLastCalledWith({ workspaceId: undefined });
    heads.when.onPick(['3600000']);
    expect(narrow).toHaveBeenLastCalledWith({ sinceMs: 3_600_000 });
    heads.when.onPick([]);
    expect(narrow).toHaveBeenLastCalledWith({ sinceMs: undefined });
  });
});

describe('the file an export writes', () => {
  it('writes a line of JSON a line of the log, as the server answered it, in the order given', () => {
    const first = makeLine({ id: 'org-1:1', seq: 1 });
    const second = makeLine({ id: 'org-1:2', seq: 2, decision: { allow: false, reason: 'not-daemon-admin' } });
    expect(auditJsonl([first, second])).toBe(`${JSON.stringify(first)}\n${JSON.stringify(second)}\n`);
  });

  it('writes an empty file for a log with no line', () => {
    expect(auditJsonl([])).toBe('');
  });
});
