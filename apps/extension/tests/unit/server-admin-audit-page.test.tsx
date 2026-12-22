// @vitest-environment jsdom
/**
 * Administration › Audit as a list of the server's audit log: a line a
 * row, newest first, read from the server a hundred at a time. The count
 * says "100+" until the log's end is read, and the list reads on as its
 * end nears; a head's funnel narrows by one value with no count beside
 * it, a value led by its column's mark, and the When head by how far
 * back — the server reads again for each; the search in the header row
 * asks the server after a pause in the typing, and stands there only
 * where the server says it narrows by one; a press opens a line on what was asked,
 * who asked and the line as the export writes it; a log with no line
 * keeps its box and says so inside it, and one a narrowing leaves empty
 * offers to let the narrowing go; Refresh reads from the newest line
 * again; Export hands over the whole narrowed log, oldest first; an
 * answer the page has moved on from is not drawn; and a log that could
 * not be read says why in place of its list.
 */

import type { AuditLine, AuditRequest } from '@openheaders/ui/workbench/components/server-admin/audit/audit-line';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App as AntApp } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pickValues } from '../helpers/column-filter';
import { makeDirectoryUser } from '../helpers/directory-user';
import '../helpers/resize-observer';
// The header row names the save shortcut, read from the settings registry: the schema is imported for its effect.
import '@openheaders/ui/workbench/settings/schema';

window.matchMedia = ((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: () => undefined,
  removeListener: () => undefined,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
  dispatchEvent: () => false,
})) as typeof window.matchMedia;

const { mockCall } = vi.hoisted(() => ({ mockCall: vi.fn() }));

vi.mock('@openheaders/core/bridge', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@openheaders/core/bridge')>();
  return {
    ...actual,
    hostBridge: { call: mockCall, subscribe: vi.fn(() => () => undefined), broadcast: vi.fn(), presence: vi.fn() },
  };
});

import ServerAdminAuditSection from '@openheaders/ui/workbench/components/server-admin/ServerAdminAuditSection';

const NOW = Date.now();
const ORG = 'org-1';
const USERS = [
  makeDirectoryUser({ userId: 'u-john', displayName: 'John Doe', isDaemonAdmin: true }),
  makeDirectoryUser({ userId: 'u-jane', displayName: 'Jane Doe', email: 'jane.doe@openheaders.io' }),
];
const WORKSPACES = [{ id: 'ws-staging', name: 'Staging' }];

/** The kinds of line the log holds, in turn from its newest. */
const KINDS: ReadonlyArray<Partial<AuditLine>> = [
  { actorUserId: 'u-john', capability: 'daemon.admission' },
  { actorUserId: 'u-jane', capability: 'daemon.admin', decision: { allow: false, reason: 'not-daemon-admin' } },
  { actorUserId: 'u-jane', capability: 'workspace.write', act: 'request:run', workspaceId: 'ws-staging' },
  { actorUserId: 'operator', capability: 'daemon.license-refresh' },
];

/** A log of `count` lines, newest first, a minute apart. */
function makeLog(count: number): AuditLine[] {
  return Array.from({ length: count }, (_, at) => {
    const seq = count - at;
    return {
      id: `${ORG}:${seq}`,
      orgId: ORG,
      seq,
      actorUserId: 'u-john',
      capability: 'daemon.admission',
      decision: { allow: true },
      occurredAt: new Date(NOW - at * 60_000).toISOString(),
      ...KINDS[at % KINDS.length],
    };
  });
}

/** What the server answers a read of `log`, as its handler does: narrowed, ordered, a part after the cursor. */
function answer(
  log: readonly AuditLine[],
  request: AuditRequest,
): { entries: AuditLine[]; nextCursor: unknown; searchable?: true } {
  const sign = request.order === 'asc' ? 1 : -1;
  const { after, search } = request;
  const sought = (line: AuditLine): boolean => {
    if (search === undefined || !searches) return true;
    const text = search.text.toLowerCase();
    const own = [line.actorUserId, line.capability, line.act, line.decision.reason, line.workspaceId, line.id];
    return (
      own.some((value) => value?.toLowerCase().includes(text)) ||
      search.actorUserIds?.includes(line.actorUserId) === true ||
      (line.workspaceId !== undefined && search.workspaceIds?.includes(line.workspaceId) === true) ||
      search.capabilities?.includes(line.capability) === true ||
      (line.act !== undefined && search.acts?.includes(line.act) === true) ||
      (line.decision.reason !== undefined && search.reasons?.includes(line.decision.reason) === true) ||
      search.allows?.includes(line.decision.allow) === true
    );
  };
  const found = log
    .filter(
      (line) =>
        (request.actorUserId === undefined || line.actorUserId === request.actorUserId) &&
        (request.capability === undefined || line.capability === request.capability) &&
        (request.allow === undefined || line.decision.allow === request.allow) &&
        (request.workspaceId === undefined || line.workspaceId === request.workspaceId) &&
        (request.sinceIso === undefined || line.occurredAt >= request.sinceIso) &&
        sought(line) &&
        (after === undefined || sign * (line.seq - after.seq) > 0),
    )
    .sort((a, b) => sign * (a.seq - b.seq));
  const entries = found.slice(0, request.limit ?? 100);
  const last = entries.at(-1);
  return {
    entries,
    nextCursor:
      found.length > entries.length && last ? { occurredAt: last.occurredAt, orgId: last.orgId, seq: last.seq } : null,
    ...(searches ? { searchable: true } : {}),
  };
}

/** The log the server holds in a case. */
let log: AuditLine[];
/** Whether the server of a case narrows by a search, and says so. */
let searches: boolean;

const asked = (): AuditRequest[] =>
  mockCall.mock.calls
    .filter(([channel]) => channel === 'oh.daemon.audit.query')
    .map(([, request]) => request as AuditRequest);

beforeEach(() => {
  log = makeLog(8);
  searches = true;
  mockCall.mockReset();
  mockCall.mockImplementation(async (channel: string, request?: AuditRequest) => {
    if (channel === 'oh.daemon.users.list') return { users: USERS };
    if (channel === 'oh.daemon.workspaces.list') return { workspaces: WORKSPACES };
    if (channel === 'oh.daemon.audit.query') return answer(log, request ?? {});
    throw new Error(`no answer for ${channel}`);
  });
});

afterEach(cleanup);

function draw(): void {
  render(
    <AntApp>
      <ServerAdminAuditSection />
    </AntApp>,
  );
}

async function mount(): Promise<void> {
  draw();
  await screen.findByTestId(`server-admin-audit-row-${log[0].id}`);
  // The names are the directory's, read beside the log.
  await waitFor(() => expect(within(row(log[0])).getByText('John Doe')).toBeTruthy());
}

const row = (line: AuditLine): HTMLElement => screen.getByTestId(`server-admin-audit-row-${line.id}`);
const cells = (line: AuditLine): string[] =>
  within(row(line))
    .getAllByRole('cell')
    .map((cell) => cell.textContent ?? '');
const count = (): string | null => screen.getByTestId('administration-page-count').textContent;
const type = (text: string): void => {
  fireEvent.change(screen.getByTestId('server-admin-audit-search'), { target: { value: text } });
};
const fact = (id: string): string | null => screen.getByTestId(`server-admin-audit-fact-${id}`).textContent;
/** A scroll of the list: with no layout, any scroll stands at the list's end. */
const scrollToEnd = (): void => {
  const scroller = row(log[0]).closest<HTMLElement>('[style*="overflow-y"]');
  if (scroller === null) throw new Error('the list has no scroller');
  fireEvent.scroll(scroller);
};

describe('Administration › Audit — the list', () => {
  it('lists the log newest first, a line a row: its outcome, what it was about, who asked and where', async () => {
    await mount();
    expect(asked()).toEqual([{ order: 'desc', limit: 100 }]);
    expect(screen.getAllByRole('columnheader').map((head) => head.textContent)).toEqual([
      'When',
      'Outcome',
      'Event',
      'User',
      'Workspace',
    ]);
    expect(cells(log[0]).slice(1)).toEqual(['Allowed', 'Admission (connect)daemon.admission', 'JDJohn Doe', '—']);
    expect(cells(log[1]).slice(1)).toEqual([
      'Denied',
      'Admin plane— Not a server administratordaemon.admin',
      'JDJane Doe',
      '—',
    ]);
    expect(cells(log[2]).slice(1, 3)).toEqual(['Allowed', 'Requests · sendrequest:run']);
    expect(within(row(log[2])).getByText('Staging')).toBeTruthy();
    expect(count()).toBe('8');
    expect(screen.queryByTestId('server-admin-audit-foot')).toBeNull();
  });

  it('reads an ID the directory holds no record for, and a kind it has no name for, as the server wrote them', async () => {
    await mount();
    expect(cells(log[3]).slice(2, 4)).toEqual(['daemon.license-refresh', 'operator']);
  });

  it('says a line’s moment to the second', async () => {
    await mount();
    expect(cells(log[0])[0]).toMatch(/\d{2}:\d{2}:\d{2}$/);
  });

  it('offers no head that sorts', async () => {
    await mount();
    expect(document.querySelector('.oh-admin-head-carets')).toBeNull();
  });
});

describe('Administration › Audit — a log longer than one part', () => {
  beforeEach(() => {
    log = makeLog(237);
  });

  it('says "100+" while the server holds older lines, and reads on as the list’s end nears, to the log’s end', async () => {
    await mount();
    expect(count()).toBe('100+');
    scrollToEnd();
    await waitFor(() => expect(count()).toBe('200+'));
    expect(asked()[1]).toEqual({
      order: 'desc',
      limit: 100,
      after: { occurredAt: log[99].occurredAt, orgId: ORG, seq: log[99].seq },
    });
    scrollToEnd();
    await waitFor(() => expect(count()).toBe('237'));
    expect(screen.getByTestId('server-admin-audit-foot').textContent).toBe('The end of the log');
    scrollToEnd();
    expect(asked()).toHaveLength(3);
  });

  it('asks for one part at a time, however often the end is neared while it is read', async () => {
    await mount();
    scrollToEnd();
    scrollToEnd();
    scrollToEnd();
    await waitFor(() => expect(count()).toBe('200+'));
    expect(asked()).toHaveLength(2);
  });
});

describe('Administration › Audit — narrowing', () => {
  it('narrows by a head’s funnel: one value, no count beside it, and the server reads again', async () => {
    await mount();
    fireEvent.click(screen.getByTestId('server-admin-filter-outcome'));
    expect(screen.getAllByTestId(/^server-admin-filter-outcome-value-/).map((value) => value.textContent)).toEqual([
      'Allowed',
      'Denied',
    ]);
    fireEvent.click(screen.getByTestId('server-admin-filter-outcome'));
    pickValues('outcome', 'deny');
    await waitFor(() => expect(count()).toBe('2'));
    expect(asked().at(-1)).toEqual({ order: 'desc', limit: 100, allow: false });
    pickValues('outcome', 'allow');
    await waitFor(() => expect(asked().at(-1)).toEqual({ order: 'desc', limit: 100, allow: true }));
    pickValues('outcome', 'allow');
    await waitFor(() => expect(asked().at(-1)).toEqual({ order: 'desc', limit: 100 }));
  });

  it('narrows by a user, a kind and a workspace together', async () => {
    await mount();
    pickValues('user', 'u-jane');
    pickValues('event', 'workspace.write');
    pickValues('workspace', 'ws-staging');
    await waitFor(() =>
      expect(asked().at(-1)).toEqual({
        order: 'desc',
        limit: 100,
        actorUserId: 'u-jane',
        capability: 'workspace.write',
        workspaceId: 'ws-staging',
      }),
    );
    await waitFor(() => expect(count()).toBe('2'));
  });

  it('narrows by how far back, from the When head, one span at a time', async () => {
    await mount();
    pickValues('when', '3600000');
    await waitFor(() => expect(asked()).toHaveLength(2));
    const since = Date.parse(asked()[1].sinceIso ?? '');
    expect(Math.abs(Date.now() - 3_600_000 - since)).toBeLessThan(5_000);
    expect(screen.getByTestId('server-admin-filter-when').getAttribute('aria-pressed')).toBe('true');
    pickValues('when', '3600000');
    await waitFor(() => expect(asked().at(-1)).toEqual({ order: 'desc', limit: 100 }));
  });

  it('leads a funnel’s value with the mark its column draws: a dot, a person’s initials, a workspace’s prefix', async () => {
    await mount();
    const value = (column: string, id: string): HTMLElement =>
      screen.getByTestId(`server-admin-filter-${column}-value-${id}`);
    fireEvent.click(screen.getByTestId('server-admin-filter-outcome'));
    expect(value('outcome', 'allow').querySelector('.ant-badge-status-success')).not.toBeNull();
    expect(value('outcome', 'deny').querySelector('.ant-badge-status-error')).not.toBeNull();
    fireEvent.click(screen.getByTestId('server-admin-filter-outcome'));
    fireEvent.click(screen.getByTestId('server-admin-filter-user'));
    expect(value('user', 'u-jane').querySelector('.ant-avatar')?.textContent).toBe('JD');
    fireEvent.click(screen.getByTestId('server-admin-filter-user'));
    fireEvent.click(screen.getByTestId('server-admin-filter-workspace'));
    expect(value('workspace', 'ws-staging').querySelector('[aria-hidden]')?.childElementCount).toBe(1);
    fireEvent.click(screen.getByTestId('server-admin-filter-workspace'));
    fireEvent.click(screen.getByTestId('server-admin-filter-event'));
    expect(value('event', 'daemon.admin').querySelector('[aria-hidden]')).toBeNull();
  });

  it('says so where the narrowing leaves no line, under the heads as they are, and lets it all go on a press', async () => {
    await mount();
    pickValues('user', 'u-john');
    pickValues('outcome', 'deny');
    const box = within(await screen.findByTestId('server-admin-audit-list'));
    await waitFor(() => expect(box.getByText('No audit line matches.')).toBeTruthy());
    expect(count()).toBe('0');
    expect(screen.getByTestId('server-admin-filter-user').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByTestId('server-admin-clear-filters'));
    await waitFor(() => expect(count()).toBe('8'));
    expect(asked().at(-1)).toEqual({ order: 'desc', limit: 100 });
  });
});

describe('Administration › Audit — the search', () => {
  it('asks the server for what is typed once the typing rests, the names turned into what the log holds', async () => {
    await mount();
    type('ja');
    type('jane');
    await waitFor(() => expect(count()).toBe('4'));
    expect(asked()).toEqual([
      { order: 'desc', limit: 100 },
      { order: 'desc', limit: 100, search: { text: 'jane', actorUserIds: ['u-jane'] } },
    ]);
  });

  it('searches beside what the heads narrow by, and lets go of the search when the box is emptied', async () => {
    await mount();
    type('staging');
    await waitFor(() => expect(count()).toBe('2'));
    pickValues('outcome', 'deny');
    await waitFor(() => expect(count()).toBe('0'));
    expect(asked().at(-1)).toEqual({
      order: 'desc',
      limit: 100,
      allow: false,
      search: { text: 'staging', workspaceIds: ['ws-staging'] },
    });
    type('');
    await waitFor(() => expect(asked().at(-1)).toEqual({ order: 'desc', limit: 100, allow: false }));
  });

  it('finds a line by a code or an ID the page has no name for', async () => {
    await mount();
    type('license-refresh');
    await waitFor(() => expect(count()).toBe('2'));
    expect(asked().at(-1)?.search).toEqual({ text: 'license-refresh' });
  });

  it('says so where the search finds no line, and empties the box with the narrowing on a press', async () => {
    await mount();
    type('zebra');
    const box = within(await screen.findByTestId('server-admin-audit-list'));
    await waitFor(() => expect(box.getByText('No audit line matches.')).toBeTruthy());
    fireEvent.click(screen.getByTestId('server-admin-clear-filters'));
    await waitFor(() => expect(count()).toBe('8'));
    expect(screen.getByTestId<HTMLInputElement>('server-admin-audit-search').value).toBe('');
    expect(asked().at(-1)).toEqual({ order: 'desc', limit: 100 });
  });

  it('is not offered by a page whose server does not say it narrows by a search', async () => {
    searches = false;
    await mount();
    expect(screen.queryByTestId('server-admin-audit-search')).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
  });
});

describe('Administration › Audit — the open line', () => {
  it('opens a line in place on what was asked, who asked, where and when, one at a time', async () => {
    await mount();
    expect(screen.queryByTestId('server-admin-audit-open')).toBeNull();
    fireEvent.click(row(log[2]));
    expect(fact('event')).toBe('Requests · send');
    expect(fact('capability')).toBe('workspace.write');
    expect(fact('act')).toBe('request:run');
    expect(fact('outcome')).toBe('Allowed');
    expect(screen.queryByTestId('server-admin-audit-fact-reason')).toBeNull();
    expect(fact('user')).toBe('Jane Doe');
    expect(fact('user-id')).toBe('u-jane');
    expect(fact('workspace')).toBe('Staging');
    expect(fact('workspace-id')).toBe('ws-staging');
    expect(screen.getByTestId('server-admin-audit-line-json').textContent).toBe(JSON.stringify(log[2]));
    fireEvent.click(row(log[1]));
    expect(screen.getAllByTestId('server-admin-audit-open')).toHaveLength(1);
    expect(fact('reason')).toBe('Not a server administrator (not-daemon-admin)');
    expect(screen.queryByTestId('server-admin-audit-fact-act')).toBeNull();
    expect(screen.queryByTestId('server-admin-audit-fact-workspace')).toBeNull();
    fireEvent.click(row(log[1]));
    expect(screen.queryByTestId('server-admin-audit-open')).toBeNull();
  });

  it('says the directory holds no such user, and keeps the ID', async () => {
    await mount();
    fireEvent.click(row(log[3]));
    expect(fact('user')).toBe('No such user in the directory');
    expect(fact('user-id')).toBe('operator');
  });
});

describe('Administration › Audit — no line', () => {
  it('keeps the box of a log with no line and says so inside it, under heads that are their names alone', async () => {
    log = [];
    draw();
    const box = within(await screen.findByTestId('server-admin-audit-list'));
    expect(box.getByTestId('server-admin-empty-list').textContent).toBe('No audit lines yet');
    expect(box.getAllByRole('columnheader').map((head) => head.textContent)).toEqual([
      'When',
      'Outcome',
      'Event',
      'User',
      'Workspace',
    ]);
    expect(screen.queryAllByTestId(/^server-admin-filter-/)).toEqual([]);
    expect(count()).toBe('0');
    expect((screen.getByTestId('server-admin-audit-export') as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('Administration › Audit — Refresh and Export', () => {
  it('reads from the newest line again on Refresh, the narrowing kept', async () => {
    await mount();
    pickValues('outcome', 'deny');
    await waitFor(() => expect(count()).toBe('2'));
    log = makeLog(12);
    fireEvent.click(screen.getByTestId('server-admin-audit-refresh'));
    await waitFor(() => expect(count()).toBe('3'));
    expect(asked().at(-1)).toEqual({ order: 'desc', limit: 100, allow: false });
  });

  it('hands over the whole narrowed log as a file, oldest first, read a part after a part', async () => {
    log = makeLog(1_100);
    const made: Blob[] = [];
    URL.createObjectURL = vi.fn((blob: Blob) => {
      made.push(blob);
      return 'blob:audit';
    });
    URL.revokeObjectURL = vi.fn();
    const pressed = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function press(
      this: HTMLAnchorElement,
    ) {
      expect(this.download).toBe('daemon-audit.jsonl');
    });
    await mount();
    pickValues('user', 'u-john');
    await waitFor(() => expect(asked()).toHaveLength(2));
    fireEvent.click(screen.getByTestId('server-admin-audit-export'));
    await waitFor(() => expect(pressed).toHaveBeenCalledTimes(1));
    const exportReads = asked().filter((request) => request.order === 'asc');
    expect(exportReads.map(({ limit, actorUserId }) => `${limit} ${actorUserId}`)).toEqual(['500 u-john']);
    const johns = log.filter((line) => line.actorUserId === 'u-john').reverse();
    expect(await made[0].text()).toBe(johns.map((line) => `${JSON.stringify(line)}\n`).join(''));
    pressed.mockRestore();
  });

  it('walks the log to its end for an export longer than one part', async () => {
    log = makeLog(1_100);
    URL.createObjectURL = vi.fn(() => 'blob:audit');
    URL.revokeObjectURL = vi.fn();
    const pressed = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    await mount();
    fireEvent.click(screen.getByTestId('server-admin-audit-export'));
    await waitFor(() => expect(pressed).toHaveBeenCalledTimes(1));
    const exportReads = asked().filter((request) => request.order === 'asc');
    expect(exportReads.map(({ limit, after }) => `${limit} after ${after?.seq ?? 'none'}`)).toEqual([
      '500 after none',
      '500 after 500',
      '500 after 1000',
    ]);
    pressed.mockRestore();
  });
});

describe('Administration › Audit — reads that go wrong', () => {
  it('does not draw an answer the page has moved on from', async () => {
    await mount();
    let late: (value: unknown) => void = () => undefined;
    mockCall.mockImplementationOnce(() => new Promise((resolve) => (late = resolve)));
    pickValues('outcome', 'deny');
    await waitFor(() => expect(asked()).toHaveLength(2));
    pickValues('outcome', 'deny');
    await waitFor(() => expect(asked()).toHaveLength(3));
    await waitFor(() => expect(count()).toBe('8'));
    late(answer(log, { allow: false }));
    await Promise.resolve();
    await Promise.resolve();
    expect(count()).toBe('8');
    expect(screen.getAllByTestId(/^server-admin-audit-row-/).length).toBeGreaterThan(2);
  });

  it('says why a log could not be read in place of its list, and reads again on Refresh', async () => {
    mockCall.mockImplementation(async (channel: string) => {
      if (channel === 'oh.daemon.users.list') return { users: USERS };
      if (channel === 'oh.daemon.workspaces.list') return { workspaces: WORKSPACES };
      throw new Error('the server did not answer');
    });
    draw();
    expect((await screen.findByTestId('server-admin-audit-error')).textContent).toBe('the server did not answer');
    expect(screen.queryByTestId('server-admin-audit-list')).toBeNull();
    expect(screen.queryByTestId('administration-page-count')).toBeNull();
    mockCall.mockImplementation(async (channel: string, request?: AuditRequest) => {
      if (channel === 'oh.daemon.users.list') return { users: USERS };
      if (channel === 'oh.daemon.workspaces.list') return { workspaces: WORKSPACES };
      return answer(log, request ?? {});
    });
    fireEvent.click(screen.getByTestId('server-admin-audit-refresh'));
    await screen.findByTestId(`server-admin-audit-row-${log[0].id}`);
    expect(screen.queryByTestId('server-admin-audit-error')).toBeNull();
    expect(count()).toBe('8');
  });

  it('keeps the lines read when a later part cannot be, and says why', async () => {
    log = makeLog(237);
    await mount();
    mockCall.mockImplementationOnce(async () => {
      throw new Error('the server did not answer');
    });
    scrollToEnd();
    expect((await screen.findByTestId('server-admin-audit-error')).textContent).toBe('the server did not answer');
    expect(count()).toBe('100+');
    scrollToEnd();
    await waitFor(() => expect(count()).toBe('200+'));
    expect(screen.queryByTestId('server-admin-audit-error')).toBeNull();
  });
});
