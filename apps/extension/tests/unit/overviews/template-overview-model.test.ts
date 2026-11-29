/**
 * The template overview's list as data: the container's own level, every
 * template inside it at any depth with its description's first line, the
 * rule types they are of, and what a search and a set of types leave.
 */

import type { RuleType, TreeNode } from '@openheaders/core/types';
import type { SearchFirstHit } from '@openheaders/ui/shared/search';
import {
  buildTemplateOverviewModel,
  contentMatches,
  matchingTemplates,
  type TemplateOverviewFacts,
} from '@openheaders/ui/workbench/components/overviews/template-overview-model';
import { describe, expect, it } from 'vitest';

const template = (uid: string, name: string, ruleType: RuleType, icon = 'ApiTwoTone'): TreeNode => ({
  type: 'template',
  uid,
  name,
  path: `templates/team/${uid}`,
  ruleType,
  icon,
});

const folder = (uid: string, name: string, children: TreeNode[]): TreeNode => ({
  type: 'folder',
  uid,
  name,
  path: `templates/team/${uid}`,
  children,
});

const TREE: TreeNode[] = [
  folder('fldmocks', 'Mock answers', [
    folder('fldpayms', 'Payments', [template('tplrefnd', 'A refund in flight', 'response')]),
    template('tplaccts', 'Accounts, two tenants', 'response'),
    template('tpllimit', 'Rate limited', 'response', 'ClockCircleTwoTone'),
  ]),
  template('tpltoken', 'Bearer token', 'header', 'RightCircleTwoTone'),
  template('tplbundl', 'App bundle from the dev server', 'redirect', 'RocketTwoTone'),
  template('tpltrace', 'Trace header', 'header', 'FlagTwoTone'),
];

const DESCRIPTIONS: Readonly<Record<string, string>> = {
  tplrefnd: '202, and the refund stays pending.',
  tplaccts: 'Two tenants, three accounts each.\nUsed by the onboarding walkthrough.',
  tpllimit: '429 with a Retry-After of thirty seconds.',
  tpltoken: '  Sends the staging token on every call.  ',
  tplbundl: '',
};

const FACTS: TemplateOverviewFacts = {
  descriptionOf: (uid) => DESCRIPTIONS[uid] ?? '',
  typeOrder: ['header', 'request-body', 'response', 'redirect'],
};

describe('buildTemplateOverviewModel', () => {
  it('lists the container’s own level in the tree’s order, a folder with the templates inside it at any depth', () => {
    const model = buildTemplateOverviewModel(TREE, FACTS);
    expect(model.level.map((row) => (row.kind === 'folder' ? row.folder.name : row.template.name))).toEqual([
      'Mock answers',
      'Bearer token',
      'App bundle from the dev server',
      'Trace header',
    ]);
    const [mocks] = model.level;
    expect(mocks).toEqual({ kind: 'folder', folder: { uid: 'fldmocks', name: 'Mock answers', templateCount: 3 } });
    expect(model.folderCount).toBe(2);
  });

  it('holds every template inside, with its type, its icon and the folders it lives in', () => {
    const model = buildTemplateOverviewModel(TREE, FACTS);
    expect(model.templates.map((each) => [each.name, each.ruleType, each.icon, each.folders])).toEqual([
      ['A refund in flight', 'response', 'ApiTwoTone', ['Mock answers', 'Payments']],
      ['Accounts, two tenants', 'response', 'ApiTwoTone', ['Mock answers']],
      ['Rate limited', 'response', 'ClockCircleTwoTone', ['Mock answers']],
      ['Bearer token', 'header', 'RightCircleTwoTone', []],
      ['App bundle from the dev server', 'redirect', 'RocketTwoTone', []],
      ['Trace header', 'header', 'FlagTwoTone', []],
    ]);
  });

  it('a description is its first line, trimmed; none where its author wrote none or the list has not caught up', () => {
    const byUid = new Map(
      buildTemplateOverviewModel(TREE, FACTS).templates.map((each) => [each.uid, each.description]),
    );
    expect(byUid.get('tplaccts')).toBe('Two tenants, three accounts each.');
    expect(byUid.get('tpltoken')).toBe('Sends the staging token on every call.');
    expect(byUid.get('tplbundl')).toBe('');
    expect(byUid.get('tpltrace')).toBe('');
  });

  it('counts the types over everything inside, in the order asked for, a type it leaves out after them', () => {
    expect(buildTemplateOverviewModel(TREE, FACTS).types).toEqual([
      { type: 'header', count: 2 },
      { type: 'response', count: 3 },
      { type: 'redirect', count: 1 },
    ]);
    expect(buildTemplateOverviewModel(TREE, { ...FACTS, typeOrder: ['response'] }).types).toEqual([
      { type: 'response', count: 3 },
      { type: 'header', count: 2 },
      { type: 'redirect', count: 1 },
    ]);
  });

  it('an empty container is an empty model, and a rule in a template tree is not a row', () => {
    expect(buildTemplateOverviewModel([], FACTS)).toEqual({ level: [], templates: [], folderCount: 0, types: [] });
    const stray: TreeNode = {
      type: 'rule',
      uid: 'rulstray',
      name: 'A rule',
      path: 'templates/team/rulstray',
      ruleType: 'header',
      enabled: true,
    };
    expect(buildTemplateOverviewModel([stray], FACTS).level).toEqual([]);
  });
});

describe('matchingTemplates', () => {
  const { templates } = buildTemplateOverviewModel(TREE, FACTS);
  const names = (query: string, types: RuleType[] = []): string[] =>
    matchingTemplates(templates, query, new Set(types)).map((each) => each.name);

  it('a search reads names and descriptions, whatever the case, in the tree’s order', () => {
    expect(names('TOKEN')).toEqual(['Bearer token']);
    expect(names('retry-after')).toEqual(['Rate limited']);
    expect(names('  the  ')).toEqual(['A refund in flight', 'Bearer token', 'App bundle from the dev server']);
  });

  it('reads the line a row shows, not what a description says after it', () => {
    expect(names('onboarding')).toEqual([]);
  });

  it('a set of types narrows, with a search too; an empty set leaves every type', () => {
    expect(names('', ['header'])).toEqual(['Bearer token', 'Trace header']);
    expect(names('', ['header', 'redirect'])).toEqual([
      'Bearer token',
      'App bundle from the dev server',
      'Trace header',
    ]);
    expect(names('trace', ['header'])).toEqual(['Trace header']);
    expect(names('trace', ['response'])).toEqual([]);
    expect(names('')).toHaveLength(6);
  });
});

describe('contentMatches', () => {
  const { templates } = buildTemplateOverviewModel(TREE, FACTS);
  const hit = (docId: string, section: string): SearchFirstHit => ({
    docId,
    section,
    text: 'Used by the onboarding walkthrough.',
    at: 12,
    length: 10,
    cut: false,
  });
  const hits = new Map([
    ['tpltrace', hit('tpltrace', 'requestHeaders')],
    ['tplaccts', hit('tplaccts', 'description')],
    ['tplrefnd', hit('tplrefnd', 'responseBody')],
    ['tplgone1', hit('tplgone1', 'conditions')],
  ]);
  const found = (query: string, types: RuleType[] = []): string[] =>
    contentMatches(templates, query, new Set(types), hits).map((row) =>
      row.kind === 'hit' ? `${row.template.name} @ ${row.hit.section}` : row.kind,
    );

  it('lists the templates found by what they hold in the tree’s order, whatever order the hits came in', () => {
    expect(found('onboarding')).toEqual([
      'A refund in flight @ responseBody',
      'Accounts, two tenants @ description',
      'Trace header @ requestHeaders',
    ]);
  });

  it('leaves out a template its name or its first line already answers for: it keeps its description', () => {
    expect(found('tenants')).toEqual(['A refund in flight @ responseBody', 'Trace header @ requestHeaders']);
    expect(found('refund')).toEqual(['Accounts, two tenants @ description', 'Trace header @ requestHeaders']);
  });

  it('holds a type as the name hits do, and is nothing while no hit has come', () => {
    expect(found('onboarding', ['header'])).toEqual(['Trace header @ requestHeaders']);
    expect(contentMatches(templates, 'onboarding', new Set(), new Map())).toEqual([]);
  });
});
