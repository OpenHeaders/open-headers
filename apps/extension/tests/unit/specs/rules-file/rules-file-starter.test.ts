/**
 * The texts the start page's rows put in the editor, against the real
 * reader — each reads as a rules file, run through the real engine as a
 * host's room runs it. The first changes nothing: a spec checked under
 * it is found what it is found under no rules file at all. The second
 * turns its two examples on, the third its one rule, and each marks the
 * lines it switched on, which are the only lines the three texts differ
 * by beside the sentence that says how the text stands.
 */

import { lintSpecText } from '@openheaders/spec-rules/engine/lint';
import {
  isRulesFileStarter,
  RULES_FILE_STARTS,
  rulesFileStarter,
  rulesFileStarterLines,
} from '@openheaders/ui/workbench/components/specs/rules-file/rules-file-starter';
import { OPENAPI_31_SCAFFOLD } from '@openheaders/ui/workbench/components/specs/spec-scaffold';
import { describe, expect, it } from 'vitest';

/** A spec with two faults the built-in rules find: no title, and an operation with no description. */
const FAULTY = OPENAPI_31_SCAFFOLD.replace(/^ {2}title:.*\n/m, '').replace(/^ {6}description:.*\n/m, '');

describe('the start page’s texts', () => {
  it('each read as a rules file', async () => {
    for (const start of RULES_FILE_STARTS) {
      const read = await lintSpecText(OPENAPI_31_SCAFFOLD, 'openapi', rulesFileStarter(start));
      expect(read.rulesFile, start).toEqual({ kind: 'read' });
    }
  });

  it('the first changes nothing: a spec is found what the built-in rules find in it', async () => {
    expect(FAULTY).not.toBe(OPENAPI_31_SCAFFOLD);
    const builtIn = await lintSpecText(FAULTY, 'openapi', null);
    const started = await lintSpecText(FAULTY, 'openapi', rulesFileStarter('built-in'));
    expect(builtIn.findings.length).toBeGreaterThan(0);
    expect(started.findings).toEqual(builtIn.findings);
    expect((await lintSpecText(OPENAPI_31_SCAFFOLD, 'openapi', rulesFileStarter('built-in'))).findings).toEqual([]);
  });

  it('the second turns one built-in rule off and makes one an error', async () => {
    const builtIn = await lintSpecText(FAULTY, 'openapi', null);
    const started = await lintSpecText(FAULTY, 'openapi', rulesFileStarter('regrade'));
    const gradesOf = (rule: string, found: typeof builtIn) =>
      found.findings.filter((finding) => finding.rule === rule).map((finding) => finding.grade);
    expect(gradesOf('operation-description', builtIn)).toContain('warning');
    expect(gradesOf('operation-description', started).every((grade) => grade === 'error')).toBe(true);
    expect(gradesOf('operation-description', started).length).toBeGreaterThan(0);
    expect(gradesOf('info-contact', started)).toEqual([]);
  });

  it('the third adds one rule of the workspace’s own, which a new spec does not keep yet', async () => {
    const started = await lintSpecText(OPENAPI_31_SCAFFOLD, 'openapi', rulesFileStarter('own-rule'));
    expect(started.findings.map((finding) => [finding.rule, finding.grade])).toEqual([['api-owner', 'warning']]);
  });

  it('mark the lines a start switches on, and only those', () => {
    const on = (start: (typeof RULES_FILE_STARTS)[number]) =>
      rulesFileStarterLines(start)
        .filter((line) => line.on)
        .map((line) => line.text.trim());
    expect(on('built-in')).toEqual([]);
    expect(on('regrade')).toEqual(['info-contact: off', 'operation-description: error']);
    expect(on('own-rule')[0]).toBe('api-owner:');
    expect(on('own-rule')).toHaveLength(7);
  });

  it('are one text: a start differs from the first by its switched-on lines and by how it says it stands', () => {
    const first = rulesFileStarterLines('built-in');
    for (const start of RULES_FILE_STARTS) {
      const lines = rulesFileStarterLines(start);
      expect(lines).toHaveLength(first.length);
      lines.forEach((line, index) => {
        if (index === 1) return;
        expect(line.on ? `  # ${line.text.slice(2)}` : line.text, `${start}, line ${index + 1}`).toBe(
          first[index].text,
        );
      });
    }
  });

  it('keep every line as long as the preview’s box is wide, and are told apart from a typed text', () => {
    for (const start of RULES_FILE_STARTS) {
      for (const line of rulesFileStarterLines(start)) expect(line.text.length, line.text).toBeLessThanOrEqual(71);
      expect(isRulesFileStarter(rulesFileStarter(start))).toBe(true);
      expect(isRulesFileStarter(`${rulesFileStarter(start)}# ours\n`)).toBe(false);
    }
  });
});
