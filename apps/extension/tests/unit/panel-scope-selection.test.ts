import {
  ALL_SCOPES,
  includeScope,
  isScopeSelected,
  offeredScopes,
  type ScopeEntry,
  type ScopeSelection,
  selectedScopes,
  toggleAllScopes,
  toggleScope,
} from '@openheaders/ui/panel/data/scope-selection';
import { describe, expect, it } from 'vitest';

const place = (key: string, relation: ScopeEntry['relation']): ScopeEntry => ({ key, label: key, relation });
const PAGE = place('app.openheaders.io', 'page');
const API = place('api.openheaders.io', 'site');
const CDN = place('cdn.openheaders.io', 'site');
const LATER = place('sso.openheaders.io', 'site');
const ROSTER = [PAGE, API, CDN];

const only = (...keys: string[]): ScopeSelection => ({ kind: 'only', keys: new Set(keys) });
const keysOf = (selection: ScopeSelection, roster = ROSTER) =>
  selectedScopes(roster, selection).map((entry) => entry.key);

describe('scope selection', () => {
  it('"all" lists every place and keeps following a roster that grows', () => {
    expect(keysOf(ALL_SCOPES)).toEqual([PAGE.key, API.key, CDN.key]);
    expect(keysOf(ALL_SCOPES, [...ROSTER, LATER])).toContain(LATER.key);
    expect(isScopeSelected(ALL_SCOPES, 'never-seen.openheaders.io')).toBe(true);
  });

  it('an explicit set lists its places alone, in the roster’s order, and not one that appears later', () => {
    expect(keysOf(only(CDN.key, PAGE.key))).toEqual([PAGE.key, CDN.key]);
    expect(keysOf(only(PAGE.key), [...ROSTER, LATER])).toEqual([PAGE.key]);
  });

  it('unticking "All" leaves the page alone; ticking it again lists every place', () => {
    const narrowed = toggleAllScopes(ALL_SCOPES, ROSTER);
    expect(keysOf(narrowed)).toEqual([PAGE.key]);
    expect(toggleAllScopes(narrowed, ROSTER)).toBe(ALL_SCOPES);
  });

  it('unticking one place out of "all" keeps the rest', () => {
    expect(keysOf(toggleScope(ALL_SCOPES, ROSTER, API.key))).toEqual([PAGE.key, CDN.key]);
  });

  it('ticking places one by one ends at "all" once every one is ticked', () => {
    const two = toggleScope(only(PAGE.key), ROSTER, API.key);
    expect(two.kind).toBe('only');
    expect(keysOf(two)).toEqual([PAGE.key, API.key]);
    expect(toggleScope(two, ROSTER, CDN.key)).toBe(ALL_SCOPES);
  });

  it('the last place can be unticked — nothing is listed', () => {
    const none = toggleScope(only(PAGE.key), ROSTER, PAGE.key);
    expect(keysOf(none)).toEqual([]);
  });

  it('including a place adds it to an explicit set and leaves the rest and "all" as they are', () => {
    expect(includeScope(ALL_SCOPES, CDN.key)).toBe(ALL_SCOPES);
    const chosen = only(PAGE.key);
    expect(includeScope(chosen, PAGE.key)).toBe(chosen);
    expect(keysOf(includeScope(chosen, CDN.key))).toEqual([PAGE.key, CDN.key]);
  });

  it('the menu offers the page, places that hold something and places ticked by name', () => {
    const counts = new Map([
      [PAGE.key, 0],
      [API.key, 3],
      [CDN.key, 0],
    ]);
    expect(offeredScopes(ROSTER, ALL_SCOPES, counts)).toEqual([PAGE, API]);
    expect(offeredScopes(ROSTER, only(CDN.key), counts)).toEqual([PAGE, API, CDN]);
    expect(offeredScopes(ROSTER, ALL_SCOPES, new Map())).toEqual([PAGE]);
  });
});
