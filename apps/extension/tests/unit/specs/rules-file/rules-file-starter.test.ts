/**
 * The text "Start a rules file" puts in the editor, against the real
 * reader — it reads as a rules file, and changes nothing: a new OpenAPI
 * spec checked under it has no finding, as under no rules file at all.
 * Run through the real engine, as a host's room runs it.
 */

import { lintSpecText } from '@openheaders/spec-rules/engine/lint';
import { RULES_FILE_STARTER } from '@openheaders/ui/workbench/components/specs/rules-file/rules-file-starter';
import { OPENAPI_31_SCAFFOLD } from '@openheaders/ui/workbench/components/specs/spec-scaffold';
import { describe, expect, it } from 'vitest';

describe('the starter rules file', () => {
  it('reads as a rules file and leaves a new spec with no finding', async () => {
    expect(await lintSpecText(OPENAPI_31_SCAFFOLD, 'openapi', RULES_FILE_STARTER)).toEqual({
      findings: [],
      rulesFile: { kind: 'read' },
    });
  });

  it('finds what the built-in rules find in a spec with a fault', async () => {
    const faulty = OPENAPI_31_SCAFFOLD.replace(/^ {2}title:.*\n/m, '');
    expect(faulty).not.toBe(OPENAPI_31_SCAFFOLD);
    const builtIn = await lintSpecText(faulty, 'openapi', null);
    const started = await lintSpecText(faulty, 'openapi', RULES_FILE_STARTER);
    expect(builtIn.findings.length).toBeGreaterThan(0);
    expect(started.findings).toEqual(builtIn.findings);
  });
});
