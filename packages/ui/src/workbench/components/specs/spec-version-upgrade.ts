/**
 * A spec's text upgraded to the version a newer text of its family
 * declares — pure, text in, text out; the tab applies the result as one
 * edit. Offered, never done by itself: a text is read by its own
 * version's rules for as long as it declares that version.
 *
 * What an upgrade writes and what it leaves out is the core's to say
 * (`@openheaders/core/openapi-upgrade`): this module reads the text,
 * asks, and writes the answer whole in the syntax the text is in, as
 * the syntax convert writes a text (`spec-syntax-convert`). The text is
 * written anew, so its comments have nowhere to go: the result says how
 * many it held.
 */

import {
  OPENAPI_UPGRADED_VERSION,
  type OpenApiUpgradeLeft,
  openApiUpgraded,
  openApiUpgradeOffered,
} from '@openheaders/core/openapi-upgrade';
import {
  numberedSpecVersion,
  readDeclaredSpecVersion,
  type SpecVersion,
  specFamilyOf,
} from '@openheaders/core/spec-version';
import type { SpecFormat } from '@openheaders/core/types';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import { Document, parseDocument } from 'yaml';
import { specFormatLabel } from './spec-format-labels';
import { countSpecComments, type SpecConvertIndent, specParseSentence, writeSpecDocument } from './spec-syntax-convert';
import type { SpecTextSyntax } from './spec-text-syntax';

export type SpecUpgrade =
  | {
      ok: true;
      text: string;
      /** What the text says that the upgraded one has no place for. */
      left: readonly OpenApiUpgradeLeft[];
      /** Comment lines the text held that the result does not. */
      commentsLost: number;
    }
  | { ok: false; message: string };

/**
 * The format a spec's text can be upgraded to, as its mark says it
 * ("OpenAPI 3.1"); null for a text no upgrade is offered for.
 */
export function specUpgradeLabel(format: SpecFormat, declared: SpecVersion | null): string | null {
  if (specFamilyOf(format) !== 'openapi' || !openApiUpgradeOffered(declared)) return null;
  return specFormatLabel(format, numberedSpecVersion(OPENAPI_UPGRADED_VERSION));
}

/**
 * A text upgraded, written whole in the syntax it is in; null for a
 * text no upgrade is offered for. One that does not parse is refused
 * with the parser's sentence.
 */
export function upgradeSpecText(text: string, syntax: SpecTextSyntax, indent: SpecConvertIndent): SpecUpgrade | null {
  const doc = parseDocument(text, { intAsBigInt: true });
  if (doc.errors.length > 0) return { ok: false, message: specParseSentence(doc.errors[0].message) };
  const upgrade = openApiUpgraded(doc.toJS(), readDeclaredSpecVersion(text, 'openapi'));
  if (upgrade === null) return null;
  const written = writeSpecDocument('', new Document(upgrade.root), syntax, indent);
  if (!written.ok) return written;
  return { ok: true, text: written.text, left: upgrade.left, commentsLost: countSpecComments(doc) };
}

/**
 * The names that lead to a thing left out, as a person reads a place: an
 * operation by its method and path, what a path item lists for all its
 * operations by the path alone.
 */
function placeOf(at: readonly string[]): string {
  const [section, path, under] = at;
  if (section === 'paths' && path !== undefined) {
    return under === undefined || under === 'parameters' ? path : `${under.toUpperCase()} ${path}`;
  }
  return at.join(' › ');
}

/** One thing an upgrade leaves out, as a line of the list that says them. */
export function specUpgradeLeftLine(left: OpenApiUpgradeLeft, t: Translate): string {
  const place = placeOf(left.at);
  switch (left.kind) {
    case 'socket-schemes':
      return t('workbench.editors.spec.upgrade.left.socketSchemes', { schemes: left.schemes.join(', ') });
    case 'list-format':
      return t('workbench.editors.spec.upgrade.left.listFormat', { format: left.format, place });
    case 'empty-value':
      return t('workbench.editors.spec.upgrade.left.emptyValue', { place });
    case 'body-name':
      return t('workbench.editors.spec.upgrade.left.bodyName', { name: left.name, place });
    case 'content-types':
      return t('workbench.editors.spec.upgrade.left.contentTypes', { keyword: left.keyword, place });
    case 'unused-body':
      return t('workbench.editors.spec.upgrade.left.unusedBody', { place });
  }
}
