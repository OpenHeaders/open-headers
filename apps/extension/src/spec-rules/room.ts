/**
 * The rules' room — the extension's `spec-rules.html` entry: the shared
 * room (`@openheaders/spec-rules`) and nothing beside it.
 *
 * The page is served by the manifest under `sandbox.pages` — a unique
 * opaque origin, no extension API, run-time code allowed (the rules
 * engine builds code as it loads and as it runs) and no load or call
 * that leaves the page. It is built apart from every other page of the
 * extension, so it loads no file they load and they load none of its.
 */

import { mountRulesRealm } from '@openheaders/spec-rules/realm/rules-realm';

mountRulesRealm();
