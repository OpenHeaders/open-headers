/**
 * The rules engine over one text — the only module that holds the
 * engine. A text and its format in, the rules' findings out.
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
import { createClosedReader } from './reader';
import { builtInRuleset } from './rulesets';
import { SPEC_UNFOLDS_TOO_FAR_MESSAGE, specUnfoldsTooFar } from './spec-text-size';

/** The code the engine gives a problem of its own parser. */
const PARSER_CODE = 'parser';

const engines = new Map<RuledFormat, Spectral>();

/** One engine a format, its ruleset set once. */
function engineFor(format: RuledFormat): Spectral {
  let engine = engines.get(format);
  if (engine === undefined) {
    engine = new Spectral({ resolver: createClosedReader() });
    engine.setRuleset(builtInRuleset(format));
    engines.set(format, engine);
  }
  return engine;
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

export async function lintSpecText(text: string, format: RuledFormat): Promise<RuleFinding[]> {
  if (specUnfoldsTooFar(text)) throw new Error(SPEC_UNFOLDS_TOO_FAR_MESSAGE);
  // YAML's parser reads JSON too, with the same places.
  const results = await engineFor(format).run(new Document(text, Yaml), { ignoreUnknownFormat: true });
  const ofTheParser = results.filter((result) => result.code === PARSER_CODE);
  if (ofTheParser.some((result) => gradeOf(result) === 'error')) return [];
  return results.filter((result) => result.code !== PARSER_CODE).map(toFinding);
}
