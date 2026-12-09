/**
 * A check's report as JUnit XML: one suite the file, one case a
 * problem; an error-grade problem a failure and a lower grade a case
 * that passes with its line in its own output, so the suite's failures
 * are the errors; rules that brought no answer one `<error>` case; a
 * clean file a suite with no case; every text escaped. The rules file a
 * check was made with is a suite property, and a refused one an
 * `<error>` case of its own.
 */

import { describe, expect, it } from 'vitest';
import { specLintJUnit } from '../../../src/spec-lint/junit-report';
import {
  AT_TITLE,
  BAD_TITLE,
  BANANA_KEY,
  CALLING_GIVEN,
  makeProblem,
  makeReport,
  NO_CONTACT,
  READ_RULES_FILE,
  RULES_FILE,
  refusedRulesFile,
} from './report-fixture';

const HEAD = '<?xml version="1.0" encoding="UTF-8"?>';
const WHEN = 'time="1.250" timestamp="2025-07-20T08:26:40.000Z"';

const junit = (suite: string, cases: string[]): string => [HEAD, suite, ...cases, '</testsuite>'].join('\n');

const CASE = (name: string): string => `    <testcase name="${name}" classname="notes.yaml" time="0.000">`;

const NO_CONTACT_CASE =
  `${CASE('info-contact 2:6')}<system-out>notes.yaml:2:6 warning info-contact ` +
  'Info object must have &quot;contact&quot; object.</system-out></testcase>';

describe('specLintJUnit', () => {
  it('writes a failure for an error-grade problem and a case that passes for a lower grade', () => {
    expect(specLintJUnit(makeReport({ problems: [NO_CONTACT, BAD_TITLE] }))).toBe(
      junit(`<testsuite name="notes.yaml" tests="2" failures="1" ${WHEN}>`, [
        NO_CONTACT_CASE,
        `${CASE('title-case 3:3')}<failure type="error" message="A title is written &lt;In Title Case&gt;.">` +
          'notes.yaml:3:3 error title-case A title is written &lt;In Title Case&gt;.</failure></testcase>',
      ]),
    );
  });

  it('fails no case for an information or a hint', () => {
    const xml = specLintJUnit(
      makeReport({
        problems: [
          NO_CONTACT,
          makeProblem('information', { rule: 'a-note' }, 'A note', 0),
          makeProblem('hint', { rule: 'a-hint' }, 'A hint', null),
        ],
      }),
    );
    expect(xml).toContain('tests="3" failures="0"');
    expect(xml).not.toContain('<failure');
    expect(xml).toContain(`${CASE('a-note 1:1')}<system-out>notes.yaml:1:1 information a-note A note</system-out>`);
    expect(xml).toContain(`${CASE('a-hint')}<system-out>notes.yaml hint a-hint A hint</system-out>`);
  });

  it('writes a clean file as a suite with no case', () => {
    expect(specLintJUnit(makeReport())).toBe(junit(`<testsuite name="notes.yaml" tests="0" failures="0" ${WHEN}>`, []));
  });

  it("names a case of the app's own readers by which of them found it", () => {
    const xml = specLintJUnit(
      makeReport({
        rules: { kind: 'not-asked' },
        problems: [
          makeProblem('error', 'document', 'Not a recognized OpenAPI document.', null),
          makeProblem('error', 'text', 'Missing closing "quote at line 3, column 1:\n\n  title: "Notes\n', AT_TITLE),
        ],
      }),
    );
    expect(xml).toContain('tests="2" failures="2"');
    expect(xml).toContain(
      `${CASE('document')}<failure type="error" message="Not a recognized OpenAPI document.">` +
        'notes.yaml error Not a recognized OpenAPI document.</failure></testcase>',
    );
    expect(xml).toContain(
      `${CASE('text 3:3')}<failure type="error" message="Missing closing &quot;quote at line 3, column 1:">` +
        'notes.yaml:3:3 error Missing closing &quot;quote at line 3, column 1:</failure></testcase>',
    );
  });

  it('writes rules that brought no answer as one error case, counted beside what the readers found', () => {
    expect(specLintJUnit(makeReport({ problems: [NO_CONTACT], rules: { kind: 'gave-up' } }))).toBe(
      junit(`<testsuite name="notes.yaml" tests="2" failures="0" errors="1" ${WHEN}>`, [
        NO_CONTACT_CASE,
        `${CASE('rules')}<error message="the rules did not finish on this text in 60 s"></error></testcase>`,
      ]),
    );
    const failed = specLintJUnit(makeReport({ rules: { kind: 'failed', error: "The rules' process did not start" } }));
    expect(failed).toContain('tests="1" failures="0" errors="1"');
    expect(failed).toContain(
      '<error message="the rules could not run: The rules&apos; process did not start"></error>',
    );
  });

  it('carries no errors count where the rules answered or were not asked', () => {
    expect(specLintJUnit(makeReport({ problems: [BAD_TITLE] }))).not.toContain('errors=');
    expect(specLintJUnit(makeReport({ problems: [BAD_TITLE], rules: { kind: 'not-asked' } }))).not.toContain('errors=');
  });

  it('escapes the file, a rule and a sentence', () => {
    const xml = specLintJUnit(
      makeReport({
        file: 'specs/a&b <v1>.yaml',
        problems: [makeProblem('error', { rule: 'tom&jerry' }, `It's "<bad>" & wrong`, 0)],
      }),
    );
    expect(xml).toContain('<testsuite name="specs/a&amp;b &lt;v1&gt;.yaml"');
    expect(xml).toContain('<testcase name="tom&amp;jerry 1:1" classname="specs/a&amp;b &lt;v1&gt;.yaml"');
    expect(xml).toContain('message="It&apos;s &quot;&lt;bad&gt;&quot; &amp; wrong"');
    expect(xml).not.toContain('<bad>');
    expect(xml).not.toContain('<v1>');
  });

  it("says the check's own time and when it began", () => {
    const xml = specLintJUnit(makeReport({ startedAt: Date.UTC(2026, 11, 4, 22, 0, 0), durationMs: 29_800 }));
    expect(xml).toContain('time="29.800" timestamp="2026-12-04T22:00:00.000Z"');
  });
});

describe('specLintJUnit, the rules file', () => {
  const PROPERTY = '    <properties><property name="rulesFile" value=".spectral.yaml"/></properties>';

  it('names the rules file a check was made with in a suite property, before its cases', () => {
    expect(specLintJUnit(makeReport({ problems: [NO_CONTACT], rulesFile: READ_RULES_FILE }))).toBe(
      junit(`<testsuite name="notes.yaml" tests="1" failures="0" ${WHEN}>`, [PROPERTY, NO_CONTACT_CASE]),
    );
  });

  it('carries no properties for a check made with no rules file', () => {
    expect(specLintJUnit(makeReport({ problems: [NO_CONTACT] }))).not.toContain('<properties>');
  });

  it('writes a refused rules file as one error case, its refusals one line each, after the built-in findings', () => {
    const refused = makeReport({ problems: [NO_CONTACT], rulesFile: refusedRulesFile(BANANA_KEY, CALLING_GIVEN) });
    expect(specLintJUnit(refused)).toBe(
      junit(`<testsuite name="notes.yaml" tests="2" failures="0" errors="1" ${WHEN}>`, [
        PROPERTY,
        NO_CONTACT_CASE,
        `${CASE('rules file')}<error message="the rules file .spectral.yaml was refused (2 reasons)">` +
          '.spectral.yaml:2 refused &quot;banana&quot; is not a key a rules file may hold here\n' +
          '.spectral.yaml:5 refused A filter in this given calls something, which a rules file may not' +
          '</error></testcase>',
      ]),
    );
  });

  it('writes one error case where the rules brought no answer, whatever rules file the check was made with', () => {
    const xml = specLintJUnit(
      makeReport({ rules: { kind: 'gave-up' }, rulesFile: { path: RULES_FILE, standing: 'not-asked' } }),
    );
    expect(xml).toContain('tests="1" failures="0" errors="1"');
    expect(xml).toContain(PROPERTY);
    expect(xml).not.toContain('name="rules file"');
  });

  it("escapes the rules file's name and a refusal's words", () => {
    const xml = specLintJUnit(
      makeReport({
        rulesFile: {
          path: 'rules/a&b <v1>.yaml',
          standing: 'refused',
          refusals: [{ reason: 'unknown-key', about: '<script>', line: 0 }],
        },
      }),
    );
    expect(xml).toContain('<property name="rulesFile" value="rules/a&amp;b &lt;v1&gt;.yaml"/>');
    expect(xml).toContain('rules/a&amp;b &lt;v1&gt;.yaml:1 refused &quot;&lt;script&gt;&quot; is not a key');
    expect(xml).not.toContain('<script>');
  });
});
