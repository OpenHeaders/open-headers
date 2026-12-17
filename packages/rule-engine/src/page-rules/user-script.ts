/**
 * A scripted rule's code, as the script that hands its function to the page's
 * rules. The code is the person's: it cannot be data a list carries into a
 * function, so it runs as a script of its own — a page `<script>`, bound by the
 * page's policy, or a source the debugger runs before the page, which is not.
 */

import { PAGE_RULES_SLOT, type PageRule } from './types';

type ScriptedRule = PageRule & { script: string };

export function isScripted(rule: PageRule): rule is ScriptedRule {
  return 'script' in rule && rule.script !== undefined;
}

/** The function the person's code defines, by what the rule does. */
function functionName(rule: ScriptedRule): string {
  if (rule.kind === 'request-body') return 'modifyRequestBody';
  return rule.kind === 'response' && rule.source === 'mock' ? 'buildResponse' : 'modifyResponse';
}

/** Names one rule's code as it stands: an edit is another key. */
export function scriptKey(rule: ScriptedRule): string {
  return `${rule.uid}/${functionName(rule)}/${rule.script}`;
}

/** The function is called by its name each time, so code that sets it anew later is followed, as it
 *  would be on a page. The line breaks end a comment the code may close with. */
export function scriptText(rule: ScriptedRule): string {
  return `window[${JSON.stringify(PAGE_RULES_SLOT)}].learn(${JSON.stringify(scriptKey(rule))}, function () {
${rule.script}
return function (args) { return ${functionName(rule)}(args); };
});`;
}
