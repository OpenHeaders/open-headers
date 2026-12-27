/**
 * The rule an AsyncAPI text is read by, for every reader of one here.
 * How a text writes its parts is the format's to say by the version the
 * text declares (`@openheaders/core/asyncapi`); this asks it of a text,
 * and of a declaration a reader already holds.
 *
 * The version is read as the text's mark is (`spec-said-version`): what
 * a spec says it is and how its parts are read never part.
 *
 * A page reads a text of any version and writes into it its version's
 * way: its parts and fields (`asyncapi-insert`, `asyncapi-fields`), the
 * parts a place can name (`asyncapi-relations`), and how a part may
 * sign in (`asyncapi-security`).
 */

import { type AsyncApiRule, asyncApiRule } from '@openheaders/core/asyncapi';
import { numberedSpecVersion, readDeclaredSpecVersion } from '@openheaders/core/spec-version';

/** How a text writes its parts: its declared version's way. */
export function asyncApiRuleOf(content: string): AsyncApiRule {
  return asyncApiRule(readDeclaredSpecVersion(content, 'asyncapi'));
}

/** The same, of the declaration a reader holds as the text wrote it; null for a text that declares none. */
export function asyncApiRuleSaid(declaration: string | null): AsyncApiRule {
  return asyncApiRule(declaration === null ? null : numberedSpecVersion(declaration));
}
