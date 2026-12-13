import { describe, expect, it } from 'vitest';
import {
  joinNotAccepted,
  type MutationEnvelope,
  NOT_ACCEPTED_KEPT_MS,
  type NotAcceptedEntry,
  nameInItemData,
  REQUEST_ENTITY_TYPE,
} from '../../../../src/sync';

const JOHN = '0190a000-0000-7000-8000-00000000000a';
const LOGIN = 'req-login';
const FIRST_AT = 1_800_000_000_000;
const HOUR_MS = 60 * 60 * 1000;

let hlcMs = 1_000;

/** A write John Doe made on this host, as its log held it. */
const rename = (mutationId: string, name: string): MutationEnvelope => ({
  mutationId,
  hlc: { physicalMs: hlcMs++, logical: 0, nodeId: 'node-john' },
  origin: { surfaceId: 'workbench', deviceId: 'device-john', userId: JOHN },
  workspaceId: 'ws-1',
  orgId: 'org-test',
  mutatorVersion: 1,
  body: { kind: 'setField', type: REQUEST_ENTITY_TYPE, id: LOGIN, path: 'name', value: name },
});

const entry = (over: Partial<NotAcceptedEntry> & Pick<NotAcceptedEntry, 'writes'>): NotAcceptedEntry => ({
  itemType: REQUEST_ENTITY_TYPE,
  itemId: LOGIN,
  refusedAt: FIRST_AT,
  ...over,
});

describe('joinNotAccepted', () => {
  it('is the refusal itself where the item has no entry', () => {
    const refused = entry({ name: 'Log in', writes: [rename('m-1', 'Log in')], act: 'request:update' });

    expect(joinNotAccepted(undefined, refused)).toBe(refused);
  });

  it('puts the refused writes after the held ones, with the time and the act of the latest refusal', () => {
    const first = rename('m-1', 'Log in');
    const second = rename('m-2', 'Sign in');
    const held = entry({ name: 'Log in', writes: [first], act: 'request:update' });
    const refused = entry({
      name: 'Sign in',
      writes: [second],
      refusedAt: FIRST_AT + HOUR_MS,
      act: 'request:delete',
    });

    expect(joinNotAccepted(held, refused)).toEqual({
      itemType: REQUEST_ENTITY_TYPE,
      itemId: LOGIN,
      name: 'Sign in',
      writes: [first, second],
      refusedAt: FIRST_AT + HOUR_MS,
      act: 'request:delete',
    });
  });

  it('keeps the writes in the order made where the later one was refused first', () => {
    const first = rename('m-1', 'Log in');
    const second = rename('m-2', 'Sign in');
    const held = entry({ writes: [second] });
    const refused = entry({ writes: [first], refusedAt: FIRST_AT + 200 });

    expect(joinNotAccepted(held, refused).writes).toEqual([first, second]);
  });

  it('holds a write once where it is refused again', () => {
    const first = rename('m-1', 'Log in');
    const second = rename('m-2', 'Sign in');
    const held = entry({ name: 'Sign in', writes: [first, second] });
    const refused = entry({ name: 'Sign in', writes: [first, second], refusedAt: FIRST_AT + HOUR_MS });

    expect(joinNotAccepted(held, refused).writes).toEqual([first, second]);
  });

  it('keeps the held name where the refusal read none, and names no act where the refusal names none', () => {
    const held = entry({ name: 'Log in', writes: [rename('m-1', 'Log in')], act: 'request:update' });
    const refused = entry({ writes: [rename('m-2', 'Sign in')], refusedAt: FIRST_AT + HOUR_MS });

    const joined = joinNotAccepted(held, refused);

    expect(joined.name).toBe('Log in');
    expect('act' in joined).toBe(false);
  });

  it('has no name where neither read one', () => {
    const held = entry({ writes: [rename('m-1', 'Log in')] });
    const refused = entry({ writes: [rename('m-2', 'Sign in')], refusedAt: FIRST_AT + HOUR_MS });

    expect('name' in joinNotAccepted(held, refused)).toBe(false);
  });

  it('stays a kept copy whichever side says so, and says nothing of it where neither does', () => {
    const first = rename('m-1', 'Log in');
    const second = rename('m-2', 'Sign in');
    const later = { writes: [second], refusedAt: FIRST_AT + HOUR_MS };

    expect(joinNotAccepted(entry({ writes: [first], keptAsCopy: true }), entry(later)).keptAsCopy).toBe(true);
    expect(joinNotAccepted(entry({ writes: [first] }), entry({ ...later, keptAsCopy: true })).keptAsCopy).toBe(true);
    expect('keptAsCopy' in joinNotAccepted(entry({ writes: [first] }), entry(later))).toBe(false);
  });

  it('starts the entry over where the held one is past its time', () => {
    const held = entry({ name: 'Log in', writes: [rename('m-1', 'Log in')] });
    const refused = entry({
      name: 'Sign in',
      writes: [rename('m-2', 'Sign in')],
      refusedAt: FIRST_AT + NOT_ACCEPTED_KEPT_MS,
    });

    expect(joinNotAccepted(held, refused)).toBe(refused);
  });

  it('joins an entry held one millisecond short of its time', () => {
    const first = rename('m-1', 'Log in');
    const second = rename('m-2', 'Sign in');
    const held = entry({ writes: [first] });
    const refused = entry({ writes: [second], refusedAt: FIRST_AT + NOT_ACCEPTED_KEPT_MS - 1 });

    expect(joinNotAccepted(held, refused).writes).toEqual([first, second]);
  });
});

describe('nameInItemData', () => {
  it("reads an item's name off its data", () => {
    expect(nameInItemData({ uid: 'env00001', name: 'Staging', variables: [] })).toBe('Staging');
  });

  it('reads none where the data holds no name, an empty one or one that is no text', () => {
    for (const data of [{ variables: [] }, { name: '' }, { name: 7 }, { name: null }, null, undefined, 'Staging', []]) {
      expect(nameInItemData(data)).toBeUndefined();
    }
  });
});
