/**
 * The rules engine over one text — the one way into the engine. A text,
 * its format and the workspace's rules file in; the rules' findings
 * out, with how the check stood to that file.
 *
 * A workspace's rules file that reads is the set the text is checked
 * against (`./workspace-rules`); with no rules file, or one that is
 * refused, the built-in set of the text's format checks it — a refused
 * file is said and never takes the built-in rules away.
 *
 * The engine builds code as it loads and as it runs (its schema
 * compiler, its path engine), so this module is loaded only where code
 * built at run time is allowed and where nothing is within its reach:
 * a sandboxed page of a browser host, a process of a node host. It is
 * given the reader that reads nothing (`./reader`).
 *
 * A text the engine's own parser cannot read gives no finding here: the
 * parser goes on past the fault and the rules would then speak of half
 * a document. The app's readers already say where a text stops reading,
 * and one fault is said once.
 *
 * A text whose aliases unfold past what the rules take is not handed to
 * the engine at all (`./spec-text-size`): the check fails with that
 * sentence.
 */

import { Document, type ISpectralDiagnostic, Spectral } from '@stoplight/spectral-core';
import { Yaml } from '@stoplight/spectral-parsers';
import { RULE_GRADES, type RuledFormat, type RuleFinding, type RuleGrade } from '../finding';
import type { RulesFileStanding } from '../rules-file-refusal';
import { createClosedReader } from './reader';
import { builtInRuleset } from './rulesets';
import { SPEC_UNFOLDS_TOO_FAR_MESSAGE, specUnfoldsTooFar } from './spec-text-size';
import { type WorkspaceRules, workspaceRules } from './workspace-rules';

/** The code the engine gives a problem of its own parser. */
const PARSER_CODE = 'parser';

/** What a check answers: the findings, and how it stood to the workspace's rules file. */
export interface SpecLint {
  findings: RuleFinding[];
  rulesFile: RulesFileStanding;
}

const builtInEngines = new Map<RuledFormat, Spectral>();

/** One engine a format for the built-in sets, its ruleset set once. */
function builtInEngineFor(format: RuledFormat): Spectral {
  let engine = builtInEngines.get(format);
  if (engine === undefined) {
    engine = new Spectral({ resolver: createClosedReader() });
    engine.setRuleset(builtInRuleset(format));
    builtInEngines.set(format, engine);
  }
  return engine;
}

function standingOf(workspace: WorkspaceRules | null): RulesFileStanding {
  if (workspace === null) return { kind: 'none' };
  return workspace.ok ? { kind: 'read' } : { kind: 'refused', refusals: workspace.refusals };
}

function gradeOf(result: ISpectralDiagnostic): RuleGrade {
  return RULE_GRADES[result.severity] ?? 'information';
}

function toFinding(result: ISpectralDiagnostic): RuleFinding {
  return {
    rule: String(result.code),
    grade: gradeOf(result),
    message: result.message,
    // A finding of the whole document has no path, and the range the engine gives it is the text's first spot.
    span:
      result.path.length === 0
        ? null
        : {
            start: { line: result.range.start.line, character: result.range.start.character },
            end: { line: result.range.end.line, character: result.range.end.character },
          },
  };
}

async function findingsOf(engine: Spectral, text: string): Promise<RuleFinding[]> {
  // YAML's parser reads JSON too, with the same places.
  const results = await engine.run(new Document(text, Yaml), { ignoreUnknownFormat: true });
  const ofTheParser = results.filter((result) => result.code === PARSER_CODE);
  if (ofTheParser.some((result) => gradeOf(result) === 'error')) return [];
  return results.filter((result) => result.code !== PARSER_CODE).map(toFinding);
}

/**
 * @param rules the workspace's rules file as text; `null` where the workspace has none
 */
export async function lintSpecText(text: string, format: RuledFormat, rules: string | null): Promise<SpecLint> {
  if (specUnfoldsTooFar(text)) throw new Error(SPEC_UNFOLDS_TOO_FAR_MESSAGE);
  const workspace = rules === null ? null : workspaceRules(rules);
  const engine = workspace?.ok ? workspace.engine : builtInEngineFor(format);
  return { findings: await findingsOf(engine, text), rulesFile: standingOf(workspace) };
}
