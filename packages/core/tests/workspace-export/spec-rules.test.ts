import { describe, expect, it } from 'vitest';
import { SPEC_RULES_TEXT_MAX_LENGTH } from '../../src/schemas/index';
import type { SpecRules } from '../../src/types/index';
import {
  buildImportPlan,
  buildWorkspaceExport,
  diffWorkspaceExport,
  parseWorkspaceExport,
  serializeWorkspaceExport,
} from '../../src/workspace-export/index';

const HOUSE = `extends: spectral:oas
rules:
  # every spec names its owner
  house-owner:
    description: A spec names its owner
    given: $.info
    severity: error
    then:
      field: x-owner
      function: truthy
`;
const STRICTER = HOUSE.replace('severity: error', 'severity: warn');

function baseInput(specRules?: SpecRules): Parameters<typeof buildWorkspaceExport>[0] {
  return {
    exportedAt: '2026-12-04T10:00:00.000Z',
    exportId: 'e8a1b2c3',
    source: { app: 'extension', appVersion: '2026.11.3', platform: 'chrome' },
    scope: 'workspace',
    workspace: { uid: '01905000-0000-7000-8000-0000000000aa', name: 'Payments' },
    entities: {
      collections: [],
      folders: [],
      rules: [],
      requests: [],
      templates: [],
      environments: [],
      workspaceVars: { schemaVersion: 5, variables: [] },
      liveWorkflows: [],
      liveVariables: [],
      specs: [],
      mocks: [],
      ...(specRules ? { specRules } : {}),
    },
  };
}

const emptyTarget = () => ({
  collections: [],
  folders: [],
  rules: [],
  requests: [],
  templates: [],
  environments: [],
  liveWorkflows: [],
  liveVariables: [],
  specs: [],
  mocks: [],
});

function parsedRules(text: string): SpecRules | undefined {
  const parsed = parseWorkspaceExport(text);
  if (!parsed.ok) throw new Error(parsed.details);
  expect(parsed.drops).toEqual([]);
  return parsed.export.entities.specRules;
}

describe('the rules file rides a workspace export', () => {
  it('sits after the specs it checks and before the mocks', () => {
    const yaml = serializeWorkspaceExport(buildWorkspaceExport(baseInput({ text: HOUSE })));
    expect(yaml.indexOf('specRules:')).toBeGreaterThan(yaml.indexOf('specs:'));
    expect(yaml.indexOf('specRules:')).toBeLessThan(yaml.indexOf('mocks:'));
  });

  it.each([
    ['as a person wrote it, comment and all', HOUSE],
    ['with Windows line ends', HOUSE.replace(/\n/g, '\r\n')],
    ['with no line end at its end', HOUSE.trimEnd()],
    ['with blank lines at its end', `${HOUSE}\n\n`],
    ['with tabs and a line that ends in spaces', 'rules:\t{}   \n# kept\t \n'],
    ['with a first line that starts with spaces', '  extends: spectral:oas\n'],
    ['written in JSON', JSON.stringify({ extends: ['spectral:oas'], rules: { 'info-contact': false } }, null, 2)],
    ['with a document mark and a quote of each kind', '---\nrules: {} # "a" \'b\'\n...\n'],
    ['of one very long line', `rules: {} # ${'x'.repeat(400)}\n`],
    ['with no text', ''],
  ])('keeps a text %s through the YAML file', (_name, text) => {
    expect(parsedRules(serializeWorkspaceExport(buildWorkspaceExport(baseInput({ text }))))).toEqual({ text });
  });

  it('keeps the text through a JSON file too', () => {
    const text = HOUSE.replace(/\n/g, '\r\n');
    expect(parsedRules(JSON.stringify(buildWorkspaceExport(baseInput({ text }))))).toEqual({ text });
  });

  it('writes no key for a workspace with no rules file, and such a file reads as none', () => {
    const yaml = serializeWorkspaceExport(buildWorkspaceExport(baseInput()));
    expect(yaml).not.toContain('specRules');
    expect(parsedRules(yaml)).toBeUndefined();
  });

  it('drops a text past the longest a workspace holds, and takes the rest of the file', () => {
    const tooLong = { text: 'x'.repeat(SPEC_RULES_TEXT_MAX_LENGTH + 1) };
    const parsed = parseWorkspaceExport(JSON.stringify(buildWorkspaceExport(baseInput(tooLong))));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.drops.map((drop) => [drop.path, drop.reason])).toEqual([['entities.specRules', 'schema-invalid']]);
    expect(parsed.export.entities.specRules).toBeUndefined();
    expect(parsed.export.workspace.name).toBe('Payments');
  });

  it('drops a slot that is no text', () => {
    const yaml = serializeWorkspaceExport(buildWorkspaceExport(baseInput())).replace(
      'workspaceVars:',
      'specRules:\n    text: 5\n  workspaceVars:',
    );
    const parsed = parseWorkspaceExport(yaml);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.drops.map((drop) => drop.path)).toEqual(['entities.specRules']);
    expect(parsed.export.entities.specRules).toBeUndefined();
  });
});

describe("the rules file in an import's plan", () => {
  it('comes into a workspace that has none', () => {
    const incoming = buildWorkspaceExport(baseInput({ text: HOUSE }));
    const diff = diffWorkspaceExport(incoming, emptyTarget());
    expect(diff.specRules).toEqual({
      state: 'no-collision',
      defaultStrategy: 'replace',
      allowedStrategies: ['replace', 'skip'],
      targetHasContent: false,
    });
    expect(buildImportPlan(incoming, diff, emptyTarget()).specRules).toEqual({ action: 'replace', text: HOUSE });
  });

  it("leaves a workspace's own in place unless the person takes the incoming one", () => {
    const incoming = buildWorkspaceExport(baseInput({ text: STRICTER }));
    const target = { ...emptyTarget(), specRules: { text: HOUSE } };
    const diff = diffWorkspaceExport(incoming, target);
    expect(diff.specRules).toMatchObject({
      state: 'collision-name',
      defaultStrategy: 'skip',
      targetHasContent: true,
      target: { text: HOUSE },
    });
    expect(buildImportPlan(incoming, diff, target).specRules).toEqual({ action: 'skip' });
    expect(buildImportPlan(incoming, diff, target, { specRules: 'replace' }).specRules).toEqual({
      action: 'replace',
      text: STRICTER,
    });
  });

  it('is left out where the person says so, into a workspace with none too', () => {
    const incoming = buildWorkspaceExport(baseInput({ text: HOUSE }));
    const diff = diffWorkspaceExport(incoming, emptyTarget());
    expect(buildImportPlan(incoming, diff, emptyTarget(), { specRules: 'skip' }).specRules).toEqual({
      action: 'skip',
    });
  });

  it('is never removed by a file that carries none', () => {
    const bare = buildWorkspaceExport(baseInput());
    const target = { ...emptyTarget(), specRules: { text: HOUSE } };
    const diff = diffWorkspaceExport(bare, target);
    expect(buildImportPlan(bare, diff, target, { specRules: 'replace' }).specRules).toEqual({ action: 'skip' });
  });

  it('counts a rules file with no text as a rules file, on either side', () => {
    const incoming = buildWorkspaceExport(baseInput({ text: '' }));
    const none = diffWorkspaceExport(incoming, emptyTarget());
    expect(buildImportPlan(incoming, none, emptyTarget()).specRules).toEqual({ action: 'replace', text: '' });
    const target = { ...emptyTarget(), specRules: { text: '' } };
    expect(diffWorkspaceExport(buildWorkspaceExport(baseInput({ text: HOUSE })), target).specRules.state).toBe(
      'collision-name',
    );
  });
});
