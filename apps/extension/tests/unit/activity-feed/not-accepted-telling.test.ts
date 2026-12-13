// @vitest-environment jsdom
/**
 * What a page says of a "Not accepted" record, and what this browser
 * remembers having said. Pins:
 *   - a record with no entry, and one whose entries were all said, has
 *     no telling;
 *   - a telling holds the items not yet said, each once, their marks
 *     and the latest refusal's time;
 *   - a kept copy among them makes it the telling of a workspace kept;
 *   - a telling still on the page joined with one heard after it says
 *     both as one: a workspace kept stays said so, an item refused again
 *     is one item, and every mark is held;
 *   - a mark is of a workspace, an item and a refusal's time: the same
 *     item refused later, or in another workspace, is not yet said;
 *   - the marks live in the browser's storage, read back by any page;
 *     unreadable storage reads as nothing said; the newest marks are
 *     the ones kept.
 */

import {
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  type MutationEnvelope,
  type NotAcceptedEntry,
  notAcceptedEntryKey,
  REQUEST_ENTITY_TYPE,
} from '@openheaders/core/sync';
import {
  joinNotAcceptedTellings,
  type NotAcceptedTelling,
  notAcceptedTellingOf,
} from '@openheaders/ui/workbench/components/panels/not-accepted/telling';
import {
  markNotAcceptedTold,
  notAcceptedToldMark,
  readNotAcceptedTold,
} from '@openheaders/ui/workbench/components/panels/not-accepted/told-on-this-browser';
import { beforeEach, describe, expect, it } from 'vitest';

const JOHN = '01900000-0000-7000-8000-0000000000e1';

/** A rename John Doe made in the workbench of this host. */
function rename(type: string, id: string): MutationEnvelope {
  return {
    mutationId: `m-${id}`,
    hlc: { physicalMs: 1, logical: 0, nodeId: 'workbench-john' },
    origin: { surfaceId: 'workbench', deviceId: 'device-john', userId: JOHN },
    workspaceId: 'ws-team',
    orgId: 'org-test',
    mutatorVersion: 1,
    body: { kind: 'setField', type, id, path: 'name', value: 'renamed' },
  };
}

const kept = (id: string, refusedAt: number): NotAcceptedEntry => ({
  itemType: REQUEST_ENTITY_TYPE,
  itemId: id,
  name: id,
  writes: [rename(REQUEST_ENTITY_TYPE, id)],
  refusedAt,
});

const keptCopy = (id: string, refusedAt: number): NotAcceptedEntry => ({
  itemType: EXTENSION_WORKSPACE_ENTITY_TYPE,
  itemId: id,
  name: 'Team API',
  writes: [rename(EXTENSION_WORKSPACE_ENTITY_TYPE, id)],
  refusedAt,
  keptAsCopy: true,
});

const NOTHING_SAID: ReadonlySet<string> = new Set();

beforeEach(() => {
  window.localStorage.clear();
});

describe("a page's telling of a record", () => {
  it('has none for a record with no entry, and none once every entry was said', () => {
    const entries = [kept('req-login', 2_000), kept('req-search', 1_000)];
    const said = new Set(entries.map((entry) => notAcceptedToldMark('ws-team', entry)));

    expect(notAcceptedTellingOf('ws-team', [], NOTHING_SAID)).toBeNull();
    expect(notAcceptedTellingOf('ws-team', entries, said)).toBeNull();
  });

  it('holds the items not yet said, with their marks and the latest refusal', () => {
    const login = kept('req-login', 2_000);
    const search = kept('req-search', 3_000);
    const signup = kept('req-signup', 1_000);
    const said = new Set([notAcceptedToldMark('ws-team', signup)]);

    expect(notAcceptedTellingOf('ws-team', [login, search, signup], said)).toEqual({
      kind: 'changes',
      items: [notAcceptedEntryKey(login), notAcceptedEntryKey(search)],
      marks: [notAcceptedToldMark('ws-team', login), notAcceptedToldMark('ws-team', search)],
      refusedAt: 3_000,
    });
  });

  it('is of a workspace kept where a kept copy is among the entries not yet said', () => {
    const copy = keptCopy('ws-copy', 5_000);
    const moved = kept('req-login', 2_000);

    expect(notAcceptedTellingOf('ws-copy', [copy, moved], NOTHING_SAID)).toMatchObject({
      kind: 'kept-copy',
      items: [notAcceptedEntryKey(copy), notAcceptedEntryKey(moved)],
      refusedAt: 5_000,
    });
    expect(
      notAcceptedTellingOf('ws-copy', [copy, moved], new Set([notAcceptedToldMark('ws-copy', copy)])),
    ).toMatchObject({ kind: 'changes', items: [notAcceptedEntryKey(moved)] });
  });

  it('takes an item refused later, or in another workspace, as not yet said', () => {
    const first = kept('req-login', 2_000);
    const said = new Set([notAcceptedToldMark('ws-team', first)]);

    expect(notAcceptedTellingOf('ws-team', [kept('req-login', 9_000)], said)?.items).toHaveLength(1);
    expect(notAcceptedTellingOf('ws-other', [first], said)?.items).toHaveLength(1);
  });
});

describe('a telling still on the page, joined with one heard after it', () => {
  const tellingOf = (workspaceId: string, entries: NotAcceptedEntry[]): NotAcceptedTelling => {
    const telling = notAcceptedTellingOf(workspaceId, entries, NOTHING_SAID);
    if (telling === null) throw new Error('nothing to tell');
    return telling;
  };

  it('says both as one, every mark held and the latest refusal kept', () => {
    const login = kept('req-login', 2_000);
    const search = kept('req-search', 3_000);

    expect(joinNotAcceptedTellings(tellingOf('ws-team', [search]), tellingOf('ws-team', [login]))).toEqual({
      kind: 'changes',
      items: [notAcceptedEntryKey(search), notAcceptedEntryKey(login)],
      marks: [notAcceptedToldMark('ws-team', search), notAcceptedToldMark('ws-team', login)],
      refusedAt: 3_000,
    });
  });

  it('keeps a workspace said as kept, whichever of the two said it', () => {
    const copy = tellingOf('ws-copy', [keptCopy('ws-copy', 5_000)]);
    const moved = tellingOf('ws-copy', [kept('req-login', 2_000)]);

    expect(joinNotAcceptedTellings(copy, moved).kind).toBe('kept-copy');
    expect(joinNotAcceptedTellings(moved, copy).kind).toBe('kept-copy');
  });

  it('holds an item refused again once, with the marks of both refusals', () => {
    const first = tellingOf('ws-team', [kept('req-login', 2_000)]);
    const again = tellingOf('ws-team', [kept('req-login', 9_000)]);

    const joined = joinNotAcceptedTellings(first, again);

    expect(joined.items).toHaveLength(1);
    expect(joined.marks).toHaveLength(2);
    expect(joined.refusedAt).toBe(9_000);
  });
});

describe('what this browser has said', () => {
  it('is kept in its storage and read back', () => {
    expect(readNotAcceptedTold().size).toBe(0);

    markNotAcceptedTold(['a', 'b']);
    markNotAcceptedTold(['b', 'c']);

    expect([...readNotAcceptedTold()]).toEqual(['a', 'b', 'c']);
  });

  it('reads as nothing said where the storage holds something else', () => {
    window.localStorage.setItem('oh.notAcceptedTold', '{not json');
    expect(readNotAcceptedTold().size).toBe(0);

    window.localStorage.setItem('oh.notAcceptedTold', JSON.stringify({ a: 1 }));
    expect(readNotAcceptedTold().size).toBe(0);

    window.localStorage.setItem('oh.notAcceptedTold', JSON.stringify(['a', 7, null, 'b']));
    expect([...readNotAcceptedTold()]).toEqual(['a', 'b']);
  });

  it('keeps the newest five hundred marks', () => {
    const marks = Array.from({ length: 510 }, (_, index) => `mark-${index}`);

    markNotAcceptedTold(marks);

    const held = readNotAcceptedTold();
    expect(held.size).toBe(500);
    expect(held.has('mark-9')).toBe(false);
    expect(held.has('mark-10')).toBe(true);
    expect(held.has('mark-509')).toBe(true);
  });
});
