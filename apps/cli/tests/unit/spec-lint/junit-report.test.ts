/**
 * A check's report as JUnit XML: one suite the file, one case a
 * problem; an error-grade problem a failure and a lower grade a case
 * that passes with its line in its own output, so the suite's failures
 * are the errors; rules that brought no answer one `<error>` case; a
 * clean file a suite with no case; every text escaped.
 */

import { describe, expect, it } from 'vitest';
import { specLintJUnit } from '../../../src/spec-lint/junit-report';
import { AT_TITLE, BAD_TITLE, makeProblem, makeReport, NO_CONTACT } from './report-fixture';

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
