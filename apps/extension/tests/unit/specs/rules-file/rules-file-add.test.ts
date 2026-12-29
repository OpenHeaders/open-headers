/**
 * What "Add rule" writes into the rules' text (`rules-file-add`), each
 * written text read by the real reader, run through the real engine as
 * a host's room runs it.
 *
 * Pins:
 *   - over each start's text the three choices are there, each writes its
 *     example under `rules` with the rule's name the selected stretch,
 *     and the text reads after;
 *   - a text that extends the AsyncAPI set alone, by its name or paired
 *     with a mode, takes that set's own rules, which read;
 *   - a text that extends no set, and one that says nothing yet, take a
 *     rule of the workspace's own alone;
 *   - a built-in example whose name is under `rules` already is not
 *     there; a rule of the workspace's own goes by a name no rule has;
 *   - a text with no `rules` gets one at its end, after its last line;
 *   - a text written as JSON, one whose `rules` is written in braces,
 *     and one that does not parse take none.
 */

import { lintSpecText } from '@openheaders/spec-rules/engine/lint';
import {
  planRulesFileAdds,
  RULES_FILE_ADDS,
  type RulesFileAdd,
} from '@openheaders/ui/workbench/components/specs/rules-file/rules-file-add';
import {
  RULES_FILE_STARTS,
  rulesFileStarter,
} from '@openheaders/ui/workbench/components/specs/rules-file/rules-file-starter';
import {
  ASYNCAPI_30_WEBSOCKET_SCAFFOLD,
  OPENAPI_31_SCAFFOLD,
} from '@openheaders/ui/workbench/components/specs/spec-scaffold';
import { mapAt, parseYamlRoot } from '@openheaders/ui/workbench/components/specs/yaml-insert';
import { describe, expect, it } from 'vitest';

/** A choice written into a text: the text after, and the stretch left selected. */
function written(text: string, add: RulesFileAdd): { text: string; selected: string } {
  const plan = planRulesFileAdds(text).get(add);
  if (plan === undefined) throw new Error(`${add} is not there`);
  const after = `${text.slice(0, plan.offset)}${plan.text}${text.slice(plan.offset)}`;
  return { text: after, selected: after.slice(plan.selectionStart, plan.selectionEnd) };
}

const choices = (text: string): RulesFileAdd[] => [...planRulesFileAdds(text).keys()];
/** What a text holds under `rules`, as plain data. */
function rulesOf(text: string): Record<string, unknown> {
  const root = parseYamlRoot(text);
  const rules = root === null ? null : mapAt(root, ['rules']);
  if (rules === null) throw new Error('the text holds no rules');
  return rules.toJSON();
}

const reads = async (text: string, format: 'openapi' | 'asyncapi' = 'openapi') =>
  (await lintSpecText(format === 'openapi' ? OPENAPI_31_SCAFFOLD : ASYNCAPI_30_WEBSOCKET_SCAFFOLD, format, text))
    .rulesFile;

const ASYNC_ALONE = 'extends: spectral:asyncapi\nrules:\n  asyncapi-tags: off\n';
const ASYNC_PAIRED = 'extends:\n  - [spectral:asyncapi, all]\n';
const NO_SET = 'rules:\n  house-rule:\n    given: $.info\n    then:\n      field: title\n      function: truthy\n';

describe('what Add rule writes', () => {
  it('over each start’s text: the three choices, each its example under rules, its name selected, and the text reads', async () => {
    for (const start of RULES_FILE_STARTS) {
      // The second start holds both built-in examples already, the third the rule of its own.
      const text = rulesFileStarter(start);
      const expected: Record<RulesFileAdd, string | null> = {
        off: start === 'regrade' ? null : 'info-contact',
        grade: start === 'regrade' ? null : 'operation-description',
        'own-rule': start === 'own-rule' ? 'api-owner-2' : 'api-owner',
      };
      expect(choices(text), start).toEqual(RULES_FILE_ADDS.filter((add) => expected[add] !== null));
      for (const add of choices(text)) {
        const after = written(text, add);
        expect(after.selected, `${start}, ${add}`).toBe(expected[add]);
        expect(Object.keys(rulesOf(after.text)), `${start}, ${add}`).toContain(expected[add]);
        expect(await reads(after.text), `${start}, ${add}`).toEqual({ kind: 'read' });
      }
    }
  });

  it('writes what each choice says: a rule off, a rule an error, a rule of the workspace’s own', () => {
    const text = rulesFileStarter('built-in');
    expect(rulesOf(written(text, 'off').text)).toEqual({ 'info-contact': 'off' });
    expect(rulesOf(written(text, 'grade').text)).toEqual({ 'operation-description': 'error' });
    expect(rulesOf(written(text, 'own-rule').text)).toEqual(
      rulesOf(
        [
          'rules:',
          '  api-owner:',
          '    description: The API names its owner.',
          '    given: $.info',
          '    severity: warn',
          '    then:',
          '      field: x-owner',
          '      function: truthy',
        ].join('\n'),
      ),
    );
  });

  it('gives a text that extends the AsyncAPI set alone that set’s own rules, which read', async () => {
    for (const text of [ASYNC_ALONE, ASYNC_PAIRED]) {
      expect(choices(text)).toEqual(RULES_FILE_ADDS);
      const off = written(text, 'off');
      const grade = written(text, 'grade');
      expect(off.selected).toBe('asyncapi-info-contact');
      expect(rulesOf(off.text)['asyncapi-info-contact']).toBe('off');
      expect(grade.selected).toBe('asyncapi-operation-description');
      expect(rulesOf(grade.text)['asyncapi-operation-description']).toBe('error');
      for (const after of [off, grade, written(text, 'own-rule')]) {
        expect(await reads(after.text, 'asyncapi'), after.selected).toEqual({ kind: 'read' });
      }
    }
  });

  it('gives a text that extends no set, and one that says nothing yet, a rule of the workspace’s own alone', async () => {
    for (const text of [NO_SET, '', '# Ours.\n']) {
      expect(choices(text), text).toEqual(['own-rule']);
      const after = written(text, 'own-rule');
      expect(after.selected).toBe('api-owner');
      expect(await reads(after.text), text).toEqual({ kind: 'read' });
    }
  });

  it('leaves out a built-in example whose name is under rules already, and names an own rule as no rule is named', () => {
    const held =
      'extends: spectral:oas\nrules:\n  info-contact: warn\n  api-owner:\n    given: $\n  api-owner-2: off\n';
    expect(choices(held)).toEqual(['grade', 'own-rule']);
    expect(written(held, 'own-rule').selected).toBe('api-owner-3');
    expect(Object.keys(rulesOf(written(held, 'grade').text))).toEqual([
      'info-contact',
      'api-owner',
      'api-owner-2',
      'operation-description',
    ]);
  });

  it('makes rules at the end of a text that has none, after a last line with no line end too', async () => {
    for (const text of ['extends: spectral:oas\n', 'extends: spectral:oas']) {
      const after = written(text, 'off');
      expect(after.text).toBe('extends: spectral:oas\nrules:\n  info-contact: off\n');
      expect(await reads(after.text)).toEqual({ kind: 'read' });
    }
  });

  it('takes none where the text is JSON, its rules are written in braces, or it does not parse', () => {
    expect(choices('{ "extends": "spectral:oas", "rules": {} }')).toEqual([]);
    expect(choices('{ "extends": "spectral:oas" }')).toEqual([]);
    expect(choices('extends: spectral:oas\nrules: { info-contact: off }\n')).toEqual([]);
    expect(choices('extends: [spectral:oas\nrules:\n')).toEqual([]);
    expect(choices('- spectral:oas\n')).toEqual([]);
  });
});
