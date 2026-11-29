/**
 * templateDocInputs — what a template holds, as the document the
 * template Overview's content search reads. Pins:
 *   - a template's content is its description whole, the actions it
 *     carries and the conditions it carries, in its editor's order;
 *   - the actions are read as a rule's are: for every type, the form a
 *     template keeps reads as the rule that form is saved as;
 *   - only what the template carries is read (its two "Include"
 *     switches), and of a body kept as two buffers only the one in
 *     force;
 *   - a form value that is not what the form would hold says nothing;
 *   - each place has a label; the documents follow the list's order and
 *     are versioned by what they say.
 */

import { RuleSchema } from '@openheaders/core/schemas';
import type { RuleCondition, RuleType, Template } from '@openheaders/core/types';
import { formActionSections, ruleSections } from '@openheaders/ui/workbench/components/overviews/rule-search-docs';
import {
  templateDocInputs,
  templateSections,
} from '@openheaders/ui/workbench/components/overviews/template-search-docs';
import { templateFieldLabelKey } from '@openheaders/ui/workbench/components/overviews/template-search-labels';
import { buildRule } from '@openheaders/ui/workbench/components/rule-fields/build-rule';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

const CONDITIONS: RuleCondition[] = [
  { uid: 'cnd00001', type: 'request-domains', values: ['api.openheaders.io'] },
  { uid: 'cnd00002', type: 'request-methods', values: ['post'] },
];
const matchOf = (conditions: readonly RuleCondition[]): string =>
  conditions.map((condition) => condition.values.join(', ')).join(' · ');

function makeTemplate(ruleType: RuleType, overrides: Partial<Template> = {}): Template {
  return {
    schemaVersion: 5,
    uid: 'tpl00001',
    path: 'templates/team-tcl00001/tpl00001',
    name: 'Named template',
    ruleType,
    icon: 'ApiTwoTone',
    description: 'Serves a rate-limit answer.\nUsed by the onboarding walkthrough.',
    includes: { conditions: true, formValues: true },
    conditions: CONDITIONS,
    formValues: {},
    createdAt: '2026-11-29T09:00:00.000Z',
    updatedAt: '2026-11-29T09:00:00.000Z',
    ...overrides,
  };
}

/** The rule form's values, a type each, as the editor holds them — what "Save as template" stores. */
const FORMS: Readonly<Record<RuleType, Record<string, unknown>>> = {
  header: {
    requestHeaders: [
      { uid: 'hmd00001', operation: 'override', headerName: 'X-Tenant-Id', value: '{{env.tenant}}' },
      { uid: 'hmd00002', operation: 'remove', headerName: 'Cookie' },
    ],
    responseHeaders: [{ uid: 'hmd00003', operation: 'add', headerName: 'X-Frame-Options', value: 'DENY' }],
  },
  redirect: { redirectTo: 'http://localhost:3000/callback' },
  'query-param': {
    queryParams: [
      { uid: 'qpe00001', param: 'debug', operation: 'add', value: 'true' },
      { uid: 'qpe00002', param: 'utm_source', operation: 'remove', value: '' },
    ],
  },
  inject: {
    injectType: 'script',
    injectSource: 'code',
    injectCode: "document.querySelector('#banner')?.remove();",
    injectSourceUrl: '',
    injectPosition: 'body-end',
    injectBypassCSP: false,
  },
  'request-body': {
    requestBodyType: 'static',
    requestStaticBody: '{ "dryRun": true }',
    requestDynamicBody: '',
    requestResourceType: 'graphql',
    requestGraphqlKey: 'operationName',
    requestGraphqlOperator: 'Equals',
    requestGraphqlValue: 'CreateInvoice',
  },
  response: {
    responseSource: 'mock',
    responseStatusCode: 429,
    responseContentType: 'application/json',
    responseBodyType: 'static',
    responseStaticBody: '{\n  "error": "rate_limited"\n}',
    responseDynamicBody: '',
    responseResourceType: 'rest',
    responseGraphqlKey: '',
    responseGraphqlOperator: 'Equals',
    responseGraphqlValue: '',
    responseHeaderRows: [
      { name: 'retry-after', value: '30' },
      { name: 'cache-control', value: 'no-store' },
    ],
  },
  ws: {
    wsOperation: 'modify',
    wsDirection: 'receive',
    wsFilterType: 'contains',
    wsFilterValue: '"type":"heartbeat"',
    wsPayload: '{ "type": "pong" }',
    wsInjectTrigger: 'open',
  },
  sse: {
    sseOperation: 'inject',
    sseEventName: 'ledger',
    sseFilterType: 'none',
    sseFilterValue: '',
    ssePayload: '{ "entry": 7 }',
    sseInjectTrigger: 'open',
  },
  auth: { authUsername: '{{env.PROXY_USER}}', authPassword: '{{vault.STAGING_PW}}' },
  block: {},
  delay: { delayMs: 1500 },
};

const TYPES: readonly RuleType[] = [
  'header',
  'redirect',
  'query-param',
  'inject',
  'request-body',
  'response',
  'ws',
  'sse',
  'auth',
  'block',
  'delay',
];

/** The rule the editor would save that form as. */
function savedAs(ruleType: RuleType, form: Record<string, unknown>) {
  const built = buildRule({ ...form, ruleType, conditions: CONDITIONS }, 'Named rule', true);
  return v.parse(RuleSchema, { ...built, schemaVersion: 5, uid: 'rul00001', path: 'rules/col/rul00001' });
}

describe('formActionSections', () => {
  it('reads the form a template keeps as the rule that form is saved as, for every type of rule', () => {
    for (const ruleType of TYPES) {
      const form = FORMS[ruleType];
      expect(formActionSections(ruleType, form), ruleType).toEqual(ruleSections(savedAs(ruleType, form)));
    }
    expect(formActionSections('header', FORMS.header).map((section) => section.name)).toEqual([
      'requestHeaders',
      'responseHeaders',
    ]);
    expect(formActionSections('response', FORMS.response).map((section) => section.name)).toEqual([
      'contentType',
      'responseHeaders',
      'responseBody',
    ]);
    expect(formActionSections('block', FORMS.block)).toEqual([]);
    expect(formActionSections('delay', FORMS.delay)).toEqual([]);
  });

  it('of what a form keeps twice, reads the one in force — as the saved rule does', () => {
    const variants: [RuleType, Record<string, unknown>][] = [
      ['response', { ...FORMS.response, responseBodyType: 'dynamic', responseDynamicBody: 'return { ok: true };' }],
      ['request-body', { ...FORMS['request-body'], requestBodyType: 'dynamic', requestDynamicBody: 'return body;' }],
      ['request-body', { ...FORMS['request-body'], requestResourceType: 'rest' }],
      ['inject', { ...FORMS.inject, injectSource: 'url', injectSourceUrl: 'https://cdn.openheaders.io/banner.js' }],
      ['ws', { ...FORMS.ws, wsOperation: 'drop' }],
      ['ws', { ...FORMS.ws, wsOperation: 'inject', wsFilterType: 'none' }],
      ['sse', { ...FORMS.sse, sseOperation: 'modify', sseFilterType: 'regex', sseFilterValue: '^tick' }],
    ];
    for (const [ruleType, form] of variants) {
      expect(formActionSections(ruleType, form), ruleType).toEqual(ruleSections(savedAs(ruleType, form)));
    }
    const dynamic = formActionSections('response', variants[0][1]);
    expect(dynamic.find((section) => section.name === 'responseBody')?.text).toBe('return { ok: true };');
    expect(formActionSections('inject', variants[3][1]).map((section) => section.name)).toEqual(['sourceUrl']);
    expect(formActionSections('ws', variants[4][1]).map((section) => section.name)).toEqual(['filter']);
  });

  it('a value that is not what the form would hold says nothing', () => {
    expect(formActionSections('header', { requestHeaders: 'not a list', responseHeaders: [null, 7, {}] })).toEqual([]);
    expect(formActionSections('redirect', { redirectTo: 404 })).toEqual([]);
    expect(formActionSections('query-param', {})).toEqual([]);
    expect(formActionSections('a-type-of-tomorrow', FORMS.header)).toEqual([]);
  });
});

describe('templateSections', () => {
  it('writes the description whole, then the actions, then the conditions it carries', () => {
    const sections = templateSections(makeTemplate('response', { formValues: FORMS.response }), matchOf);
    expect(sections.map((section) => section.name)).toEqual([
      'description',
      'contentType',
      'responseHeaders',
      'responseBody',
      'conditions',
    ]);
    expect(sections[0].text).toBe('Serves a rate-limit answer.\nUsed by the onboarding walkthrough.');
    expect(sections[4].text).toBe('api.openheaders.io · post');
    expect(sections.map((section) => section.text).join('\n')).not.toContain('Named template');
  });

  it('reads only what the template carries', () => {
    const neither = makeTemplate('response', {
      formValues: FORMS.response,
      includes: { conditions: false, formValues: false },
    });
    expect(templateSections(neither, matchOf).map((section) => section.name)).toEqual(['description']);
    const bare = makeTemplate('block', { description: '', conditions: [] });
    expect(templateSections(bare, matchOf)).toEqual([]);
  });

  it('every place a template’s text lives in has a label', () => {
    for (const ruleType of TYPES) {
      const template = makeTemplate(ruleType, { formValues: FORMS[ruleType] });
      for (const section of templateSections(template, matchOf)) {
        expect(templateFieldLabelKey(ruleType, section.name), `${ruleType} · ${section.name}`).not.toBeNull();
      }
    }
    expect(templateFieldLabelKey('header', 'description')).toBe('workbench.save.template.descriptionLabel');
    expect(templateFieldLabelKey('header', 'responseBody')).toBeNull();
  });
});

describe('templateDocInputs', () => {
  const template = makeTemplate('redirect', { formValues: FORMS.redirect });

  it('follows the list’s order, and a template the list has not caught up with is a document of nothing', () => {
    const inputs = templateDocInputs(
      [{ uid: 'tpllate1' }, { uid: 'tpl00001' }],
      (uid) => (uid === 'tpl00001' ? template : undefined),
      matchOf,
    );
    expect(inputs.map((each) => each.docId)).toEqual(['tpllate1', 'tpl00001']);
    expect(inputs[0].build().sections).toEqual([]);
    expect(inputs[1].build().sections.map((section) => section.name)).toEqual([
      'description',
      'redirectTo',
      'conditions',
    ]);
  });

  it('is versioned by what it says: a re-made template with the same text is the same version', () => {
    const version = (each: Template): unknown => templateDocInputs([{ uid: each.uid }], () => each, matchOf)[0].version;
    expect(version(structuredClone(template))).toEqual(version(template));
    expect(version({ ...template, name: 'Renamed', icon: 'RocketTwoTone' })).toEqual(version(template));
    expect(version({ ...template, description: 'Another note.' })).not.toEqual(version(template));
    expect(version({ ...template, includes: { conditions: false, formValues: true } })).not.toEqual(version(template));
  });
});
