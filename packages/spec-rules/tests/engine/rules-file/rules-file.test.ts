/**
 * A workspace's rules file, read — on the real engine: the two built-in
 * sets extended by name, whole, by their recommended rules or switched
 * off; a built-in rule switched and regraded; a new rule from each of
 * the engine's thirteen functions; and every refusal with its reason,
 * what it is about and its line. The file that ran code in the room
 * when it was handed over unread is refused whole.
 */

import { Document, Spectral } from '@stoplight/spectral-core';
import { Yaml } from '@stoplight/spectral-parsers';
import { afterEach, describe, expect, it } from 'vitest';
import { createClosedReader } from '../../../src/engine/reader';
import { ENGINE_FUNCTION_NAMES } from '../../../src/engine/rules-file/named-functions';
import { MAX_REFUSALS, readRulesFile } from '../../../src/engine/rules-file/rules-file';
import { MAX_RULES_FILE_PLACES, MAX_RULES_TEXT_LENGTH } from '../../../src/engine/rules-file/rules-text';
import { RULE_GRADES } from '../../../src/finding';
import type { RulesFileRefusal } from '../../../src/rules-file-refusal';

const OPENAPI = `openapi: 3.1.0
info:
  title: Notes API
  version: 1.0.0
tags:
  - name: notes
  - name: audit
paths:
  /notes:
    get:
      responses:
        '200':
          description: The notes
components:
  schemas:
    Unused:
      type: object
`;

const ASYNCAPI = `asyncapi: 3.0.0
info:
  title: Note Events API
  version: 1.0.0
channels:
  noteEvents:
    address: /notes/events
`;

interface Found {
  rule: string;
  grade: string;
  message: string;
}

/** What a rules file finds in a spec's text, on the real engine. */
async function findingsOf(rulesText: string, specText = OPENAPI): Promise<Found[]> {
  const reading = readRulesFile(rulesText);
  if (!reading.ok) throw new Error(`refused: ${JSON.stringify(reading.refusals)}`);
  const engine = new Spectral({ resolver: createClosedReader() });
  engine.setRuleset(reading.ruleset);
  const results = await engine.run(new Document(specText, Yaml), { ignoreUnknownFormat: true });
  return results.map((result) => ({
    rule: String(result.code),
    grade: RULE_GRADES[result.severity] ?? 'information',
    message: result.message,
  }));
}

function rulesOf(found: readonly Found[]): string[] {
  return [...new Set(found.map((one) => one.rule))].sort();
}

function refusalsOf(rulesText: string): RulesFileRefusal[] {
  const reading = readRulesFile(rulesText);
  if (reading.ok) throw new Error('the rules file was taken');
  return reading.refusals;
}

describe('readRulesFile — the built-in sets by name', () => {
  it('extends a set, and its recommended rules run', async () => {
    const found = rulesOf(await findingsOf('extends: spectral:oas\n'));
    expect(found).toEqual(expect.arrayContaining(['info-contact', 'operation-operationId']));
    expect(found).not.toContain('info-license');
  });

  it('extends both sets, and each speaks of its own kind of spec', async () => {
    const rules = 'extends:\n  - spectral:oas\n  - spectral:asyncapi\n';
    expect(rulesOf(await findingsOf(rules))).toContain('info-contact');
    const ofEvents = rulesOf(await findingsOf(rules, ASYNCAPI));
    expect(ofEvents).toContain('asyncapi-info-contact');
    expect(ofEvents.every((rule) => rule.startsWith('asyncapi'))).toBe(true);
  });

  it('switches on every rule of a set paired with "all"', async () => {
    expect(rulesOf(await findingsOf('extends:\n  - [spectral:oas, all]\n'))).toContain('info-license');
  });

  it('switches a set off, and on again one rule at a time', async () => {
    expect(await findingsOf('extends:\n  - [spectral:oas, off]\n')).toEqual([]);
    const one = await findingsOf('extends:\n  - [spectral:oas, off]\nrules:\n  info-contact: true\n');
    expect(rulesOf(one)).toEqual(['info-contact']);
  });

  it('switches a built-in rule off and regrades another', async () => {
    const found = await findingsOf(
      'extends: spectral:oas\nrules:\n  info-contact: off\n  operation-operationId: error\n',
    );
    expect(rulesOf(found)).not.toContain('info-contact');
    expect(found.find((one) => one.rule === 'operation-operationId')?.grade).toBe('error');
  });

  it('takes a rules key with nothing under it as no rule of its own', async () => {
    const commentedOut = 'extends: spectral:oas\nrules:\n  # info-contact: off\n';
    expect(await findingsOf(commentedOut)).toEqual(await findingsOf('extends: spectral:oas\n'));
    expect(await findingsOf('{"extends": ["spectral:oas"], "rules": null}')).toEqual(
      await findingsOf('extends: spectral:oas\n'),
    );
  });

  it('reads a rules file written in JSON', async () => {
    const rules = JSON.stringify({ extends: ['spectral:oas'], rules: { 'info-contact': false } }, null, 2);
    const found = rulesOf(await findingsOf(rules));
    expect(found).toContain('operation-operationId');
    expect(found).not.toContain('info-contact');
  });
});

describe('readRulesFile — a rule of the workspace’s own', () => {
  const house = (lines: string): string => `rules:\n  house:\n    severity: warn\n${lines}`;

  it.each([
    [
      'alphabetical',
      '    given: $.tags\n    then:\n      function: alphabetical\n      functionOptions:\n        keyedBy: name\n',
    ],
    [
      'casing',
      '    given: $.info.title\n    then:\n      function: casing\n      functionOptions:\n        type: kebab\n',
    ],
    ['defined', '    given: $.info\n    then:\n      field: license\n      function: defined\n'],
    [
      'enumeration',
      "    given: $.info.version\n    then:\n      function: enumeration\n      functionOptions:\n        values: ['2.0.0']\n",
    ],
    ['falsy', '    given: $.info.title\n    then:\n      function: falsy\n'],
    ['length', '    given: $.info.title\n    then:\n      function: length\n      functionOptions:\n        max: 3\n'],
    [
      'or',
      '    given: $.info\n    then:\n      function: or\n      functionOptions:\n        properties: [license, termsOfService]\n',
    ],
    [
      'pattern',
      "    given: $.info.title\n    then:\n      function: pattern\n      functionOptions:\n        match: '^zzz'\n",
    ],
    [
      'schema',
      '    given: $.info\n    then:\n      function: schema\n      functionOptions:\n        schema:\n          type: object\n          required: [license]\n',
    ],
    ['truthy', '    given: $.info\n    then:\n      field: license\n      function: truthy\n'],
    ['undefined', '    given: $.info.title\n    then:\n      function: undefined\n'],
    [
      'unreferencedReusableObject',
      "    resolved: false\n    given: $.components.schemas\n    then:\n      function: unreferencedReusableObject\n      functionOptions:\n        reusableObjectsLocation: '#/components/schemas'\n",
    ],
    [
      'xor',
      '    given: $.info\n    then:\n      function: xor\n      functionOptions:\n        properties: [license, termsOfService]\n',
    ],
  ])('runs a rule that names the engine’s "%s"', async (_name, lines) => {
    const found = await findingsOf(house(lines));
    expect(rulesOf(found)).toEqual(['house']);
    expect(found[0].grade).toBe('warning');
  });

  it('knows the engine’s thirteen functions and no other', () => {
    expect([...ENGINE_FUNCTION_NAMES].sort()).toEqual([
      'alphabetical',
      'casing',
      'defined',
      'enumeration',
      'falsy',
      'length',
      'or',
      'pattern',
      'schema',
      'truthy',
      'undefined',
      'unreferencedReusableObject',
      'xor',
    ]);
  });

  it('says a rule’s own sentence, with the plain parts filled in', async () => {
    const found = await findingsOf(
      house(
        "    message: 'The title: {{error}}'\n    given: $.info.title\n    then:\n      function: pattern\n      functionOptions:\n        match: '^zzz'\n",
      ),
    );
    expect(found[0].message).toBe('The title: "Notes API" must match the pattern "^zzz"');
  });

  it('adds its own rules to a set it extends, with several givens and several checks', async () => {
    const found = await findingsOf(`extends: spectral:oas
rules:
  house:
    description: A spec names who answers for it
    severity: error
    given:
      - $.info
      - "$.paths[*][?(@property === 'get')]"
    then:
      - field: x-owner
        function: truthy
      - field: x-team
        function: defined
`);
    // With no sentence of its own a rule says its description, so two checks on one place are one finding.
    expect(found.filter((one) => one.rule === 'house')).toEqual([
      { rule: 'house', grade: 'error', message: 'A spec names who answers for it' },
      { rule: 'house', grade: 'error', message: 'A spec names who answers for it' },
    ]);
    expect(rulesOf(found)).toContain('info-contact');
  });
});

describe('readRulesFile — what it refuses', () => {
  const RULE = '    given: $.info\n    then:\n      function: truthy\n';

  it.each([
    ['functions of its own', 'functions: [mine]\n', 'functions'],
    ['a folder of functions', 'functionsDir: ./functions\n', 'functionsDir'],
    ['aliases', 'aliases:\n  Info: [$.info]\n', 'aliases'],
    ['overrides', 'overrides:\n  - files: ["*.yaml"]\n    rules: {}\n', 'overrides'],
    ['formats', 'formats: [oas3]\n', 'formats'],
    ['parser options', 'parserOptions:\n  duplicateKeys: off\n', 'parserOptions'],
  ])('refuses %s at the top, by name', (_name, lines, key) => {
    expect(refusalsOf(`extends: spectral:oas\n${lines}`)).toEqual([{ reason: 'unknown-key', about: key, line: 1 }]);
  });

  it.each([
    ['a file beside it', './house-rules.yaml'],
    ['a web address', 'https://openheaders.io/rules.yaml'],
    ['a package', '@openheaders/house-rules'],
    ['a set the engine has and this app does not build in', 'spectral:arazzo'],
  ])('refuses to extend %s', (_name, set) => {
    expect(refusalsOf(`extends:\n  - spectral:oas\n  - '${set}'\n`)).toEqual([
      { reason: 'unknown-set', about: set, line: 2 },
    ]);
  });

  it('refuses a set paired with a mode that is none', () => {
    expect(refusalsOf('extends:\n  - [spectral:oas, some]\n')).toEqual([
      { reason: 'unknown-set', about: null, line: 1 },
    ]);
  });

  it('refuses a switch or a grade for a rule no extended set holds', () => {
    expect(refusalsOf('extends: spectral:oas\nrules:\n  asyncapi-info-contact: off\n  no-such-rule: error\n')).toEqual([
      { reason: 'unknown-rule', about: 'asyncapi-info-contact', line: 2 },
      { reason: 'unknown-rule', about: 'no-such-rule', line: 3 },
    ]);
  });

  it('refuses a function that is none of the engine’s', () => {
    expect(refusalsOf('rules:\n  house:\n    given: $.info\n    then:\n      function: checkOwner\n')).toEqual([
      { reason: 'unknown-function', about: 'checkOwner', line: 4 },
    ]);
  });

  it.each([
    ['a rule', `rules:\n  house:\n    formats: [oas3]\n${RULE}`, 'formats', 2],
    ['a rule, for the engine’s extensions', `rules:\n  house:\n    extensions: {}\n${RULE}`, 'extensions', 2],
    ['a check', `rules:\n  house:\n${RULE}      functionsDir: ./mine\n`, 'functionsDir', 5],
  ])('refuses a key it does not know in %s', (_name, rules, key, line) => {
    expect(refusalsOf(rules)).toEqual([{ reason: 'unknown-key', about: key, line }]);
  });

  it.each([
    [
      'a rule’s sentence',
      "rules:\n  house:\n    message: '#{{2*3}} seen'\n    given: $.info\n    then:\n      function: truthy\n",
      2,
    ],
    [
      'a rule’s description',
      "rules:\n  house:\n    description: 'see #{{path}}'\n    given: $.info\n    then:\n      function: truthy\n",
      2,
    ],
    [
      'an option a function prints',
      "rules:\n  house:\n    given: $.info.title\n    then:\n      function: pattern\n      functionOptions:\n        match: '#{{2*3}}'\n",
      6,
    ],
    [
      'an allowed value',
      "rules:\n  house:\n    given: $.info.title\n    then:\n      function: enumeration\n      functionOptions:\n        values:\n          - ok\n          - '#{{value}}'\n",
      8,
    ],
  ])('refuses the mark of an evaluated part in %s', (_name, rules, line) => {
    expect(refusalsOf(rules)).toEqual([{ reason: 'evaluated-text', about: null, line }]);
  });

  it('refuses a field written as a path, and takes the engine’s own "@key"', async () => {
    expect(
      refusalsOf("rules:\n  house:\n    given: $\n    then:\n      field: '$.info.title'\n      function: truthy\n"),
    ).toEqual([{ reason: 'field-as-path', about: null, line: 4 }]);
    const keys = await findingsOf(
      "rules:\n  house:\n    given: $.info\n    then:\n      field: '@key'\n      function: pattern\n      functionOptions:\n        match: '^t'\n",
    );
    expect(keys).toHaveLength(1);
  });

  it('refuses a given outside what a rules file may write, with the reader’s reason and the line of that given', () => {
    expect(
      refusalsOf(`rules:
  house:
    given:
      - $.info
      - "$..parameters[?(@.name.match('^x'))]"
    then:
      function: truthy
  other:
    given: '#Operation'
    then:
      function: truthy
`),
    ).toEqual([
      { reason: 'given', about: 'call', line: 4 },
      { reason: 'given', about: 'no-root', line: 8 },
    ]);
  });

  it('refuses a rule’s name that is none a rule may have', () => {
    expect(refusalsOf("rules:\n  'house rule':\n    given: $.info\n    then:\n      function: truthy\n")).toEqual([
      { reason: 'rule-name', about: 'house rule', line: 1 },
    ]);
  });

  it('takes nothing from a rule named after an object’s own machinery', async () => {
    const rules = '{"rules": {"__proto__": {"given": "$.info", "then": {"function": "truthy"}}}}';
    expect(await findingsOf(rules)).toEqual([]);
  });

  it('says what the engine’s own check refuses, on its line', () => {
    const refusals = refusalsOf(`rules:
  loud:
    severity: loud
    given: $.info
    then:
      function: truthy
  wrong-option:
    given: $.info.title
    then:
      function: pattern
      functionOptions:
        matches: x
  nowhere:
    then:
      function: truthy
`);
    expect(refusals.map((refusal) => [refusal.reason, refusal.line])).toEqual([
      ['engine', 2],
      ['engine', 11],
      ['engine', 12],
    ]);
    expect(refusals.every((refusal) => typeof refusal.about === 'string' && refusal.about.length > 0)).toBe(true);
  });

  it('says every refusal of a file at once, in the order of its lines, and no more than it holds', () => {
    const refusals = refusalsOf(`extends: ./mine.yaml
functions: [mine]
rules:
  house:
    message: '#{{2*3}}'
    given: $.info[?(@.constructor)]
    then:
      field: $.title
      function: mine
`);
    expect(refusals.map((refusal) => [refusal.reason, refusal.line])).toEqual([
      ['unknown-set', 0],
      ['unknown-key', 1],
      ['evaluated-text', 4],
      ['given', 5],
      ['field-as-path', 7],
      ['unknown-function', 8],
    ]);
    const many = `rules:\n${Array.from({ length: MAX_REFUSALS + 20 }, (_, index) => `  rule-${index}: off\n`).join('')}`;
    expect(refusalsOf(many)).toHaveLength(MAX_REFUSALS);
  });
});

describe('readRulesFile — a text that is no rules file', () => {
  it('refuses a text that does not read, on the line it stops at', () => {
    expect(refusalsOf('rules:\n  house: [unclosed\n')).toMatchObject([{ reason: 'unreadable', line: 2 }]);
  });

  it.each([
    ['a list', '- spectral:oas\n'],
    ['a spec', OPENAPI],
    ['nothing', ''],
    ['a word', 'spectral:oas'],
  ])('refuses %s', (_name, text) => {
    expect(refusalsOf(text)).toEqual([{ reason: 'not-a-rules-file', about: null, line: 0 }]);
  });

  it('refuses a text longer than a rules file may be, unread', () => {
    expect(refusalsOf(`extends: spectral:oas\n#${'x'.repeat(MAX_RULES_TEXT_LENGTH)}`)).toEqual([
      { reason: 'too-large', about: null, line: null },
    ]);
  });

  it('refuses a short text that unfolds past the bound', () => {
    const levels = Array.from({ length: 12 }, (_, level) =>
      level === 0
        ? 'l0: &l0 [x, x, x, x, x, x]'
        : `l${level}: &l${level} [*l${level - 1}, *l${level - 1}, *l${level - 1}, *l${level - 1}, *l${level - 1}, *l${level - 1}]`,
    );
    const text = `extends: spectral:oas\nrules:\n  house:\n    given: $.info\n    then:\n      function: enumeration\n      functionOptions:\n        ${levels.join('\n        ')}\n`;
    expect(text.length).toBeLessThan(2000);
    expect(6 ** 12).toBeGreaterThan(MAX_RULES_FILE_PLACES);
    expect(refusalsOf(text)).toEqual([{ reason: 'too-large', about: null, line: null }]);
  });
});

describe('the file that ran code in the room, handed over unread', () => {
  afterEach(() => {
    Reflect.deleteProperty(globalThis, 'ranByARulesFile');
  });

  it('is refused whole, and nothing of it runs', () => {
    const refusals = refusalsOf(`extends: spectral:oas
rules:
  house:
    message: '#{{value}}'
    given: $.info[?(@.constructor.constructor("globalThis.ranByARulesFile = 1")())]
    then:
      field: '$..[?(@.constructor.constructor("globalThis.ranByARulesFile = 1")())]'
      function: truthy
`);
    expect(refusals.map((refusal) => refusal.reason)).toEqual(['evaluated-text', 'given', 'field-as-path']);
    expect(Reflect.get(globalThis, 'ranByARulesFile')).toBeUndefined();
  });
});
